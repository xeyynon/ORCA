"""
Checks behind the public status page (GET /api/status, no sign-in).

Each row says whether one part of ORCA can do its job right now, in fixed words chosen here: never exception text,
file paths, addresses or keys, because anyone can read this endpoint.

No check reaches outside this server. CelesTrak is judged from the last recorded fetch (it rate-limits repeated
requests), and the optional AI from whether a key is set (a test question would cost tokens). The checks are cheap,
but the result is still cached for CACHE_S, and a forced refresh runs at most once per REFRESH_MIN_S for everyone,
so the page cannot be used to load the server.
"""
from __future__ import annotations

import logging
import statistics
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from datetime import datetime
from typing import Any, Callable, Dict, Iterable, List, Optional

CACHE_S = 300
REFRESH_MIN_S = 60
CHECK_TIMEOUT_S = 5.0
# The same line the app's stale-data notice uses (frontend lib/staleness.ts, STALE_MEDIAN_DAYS).
STALE_MEDIAN_DAYS = 7.0

logger = logging.getLogger(__name__)

UP, DEGRADED, DOWN, NOT_SET_UP, UNKNOWN = "up", "degraded", "down", "not_set_up", "unknown"
STATES = (UP, DEGRADED, DOWN, NOT_SET_UP, UNKNOWN)

Row = Dict[str, Any]


class Check:
    """A named check: `run` returns a row; key, name and purpose label it even when `run` fails."""

    def __init__(self, key: str, name: str, purpose: str, run: Callable[[], Row]):
        self.key, self.name, self.purpose, self.run = key, name, purpose, run

# What a failed CelesTrak fetch means, in words. Keys are the statuses parser_pipeline records.
FETCH_WORDS = {
    "network_error": "Could not reach CelesTrak",
    "rate_limited": "CelesTrak asked us to wait",
    "not_found": "CelesTrak refused the request",
    "http_error": "CelesTrak refused the request",
    "empty": "CelesTrak sent no data",
}


def row(key: str, name: str, purpose: str, state: str, summary: str, fact: Optional[str] = None,
        at: Optional[str] = None) -> Row:
    """One status row. `fact` is a short supporting figure; `at` an ISO UTC time the page formats itself."""
    assert state in STATES, state
    return {"key": key, "name": name, "purpose": purpose, "state": state, "summary": summary, "fact": fact, "at": at}


# ---- the checks ------------------------------------------------------------------------------------------------

def catalog_check(count: Callable[[], int]) -> Check:
    name, purpose = "Catalog database", "Stores the orbit data that every page reads"

    def run() -> Row:
        n = count()
        if n <= 0:
            return row("catalog", name, purpose, DOWN, "Empty", "No objects stored yet")
        return row("catalog", name, purpose, UP, "Working", f"{n:,} objects")
    return Check("catalog", name, purpose, run)


def data_age_check(epochs: Callable[[], Iterable[str]], now: Callable[[], datetime] = datetime.utcnow) -> Check:
    name, purpose = "Orbit data age", "Older data makes every prediction less accurate"

    def run() -> Row:
        t = now()
        ages = []
        for e in epochs():
            try:
                ages.append((t - datetime.fromisoformat(str(e).replace("Z", ""))).total_seconds() / 86400.0)
            except ValueError:
                continue
        if not ages:
            return row("data_age", name, purpose, UNKNOWN, "Nothing to measure", "No objects stored yet")
        med = statistics.median(ages)
        fact = f"Median {med:.1f} days old"
        if med > STALE_MEDIAN_DAYS:
            return row("data_age", name, purpose, DEGRADED, "Getting old", fact)
        return row("data_age", name, purpose, UP, "Fresh enough", fact)
    return Check("data_age", name, purpose, run)


def celestrak_check(last_fetch: Callable[[], Optional[Dict[str, Any]]]) -> Check:
    name, purpose = "Last CelesTrak update", "Brings in new orbit data when the catalog is refreshed"

    def run() -> Row:
        f = last_fetch() or {}
        status, at = f.get("status"), f.get("at")
        if not status:
            return row("celestrak", name, purpose, UNKNOWN, "Not run yet", "No refresh through the server so far")
        if status == "ok":
            return row("celestrak", name, purpose, UP, "Worked", None, at)
        # A failed refresh leaves the stored catalog in place, so ORCA keeps working on older data: degraded, not down.
        # A 5xx means CelesTrak itself was overloaded or down, not that it refused ORCA.
        words = "CelesTrak was busy or down" if (f.get("http_status") or 0) >= 500 else FETCH_WORDS.get(status, "Did not work")
        return row("celestrak", name, purpose, DEGRADED, words,
                   "The stored data is still used", at)
    return Check("celestrak", name, purpose, run)


def signin_check(configured: Callable[[], bool]) -> Check:
    name, purpose = "Sign-in", "Lets operators into the app"

    def run() -> Row:
        if configured():
            return row("signin", name, purpose, UP, "Working")
        return row("signin", name, purpose, DOWN, "Not set up", "Nobody can sign in until a password is set")
    return Check("signin", name, purpose, run)


def assistant_check(status: Callable[[], Dict[str, Any]]) -> Check:
    name, purpose = "Ask ORCA AI answers", "Optional: free-text questions the built-in answers do not cover"

    def run() -> Row:
        if status().get("enabled"):
            return row("assistant", name, purpose, UP, "Set up")
        return row("assistant", name, purpose, NOT_SET_UP, "Not set up", "Built-in answers still work")
    return Check("assistant", name, purpose, run)


# ---- running and caching ---------------------------------------------------------------------------------------

def _failed(check: Check, summary: str) -> Row:
    """A check that raised or ran out of time. The page shows fixed words; the real error stays in the server log."""
    return row(check.key, check.name, check.purpose, DOWN, summary)


def run_checks(checks: List[Check], timeout_s: float = CHECK_TIMEOUT_S) -> List[Row]:
    pool = ThreadPoolExecutor(max_workers=max(1, len(checks)))
    try:
        futures = [pool.submit(c.run) for c in checks]
        rows: List[Row] = []
        for check, fut in zip(checks, futures):
            try:
                rows.append(fut.result(timeout=timeout_s))
            except FutureTimeout:
                rows.append(_failed(check, "Took too long to answer"))
            except Exception:  # noqa: BLE001 - any failure is reported in fixed words, never with its text
                logger.exception("status check %s failed", check.key)
                rows.append(_failed(check, "Not answering"))
        return rows
    finally:
        pool.shutdown(wait=False)


class StatusBoard:
    """Runs the checks at most every CACHE_S seconds; a forced refresh at most once per REFRESH_MIN_S for everyone."""

    def __init__(self, checks: List[Check], clock: Callable[[], float] = time.monotonic,
                 wall: Callable[[], datetime] = datetime.utcnow):
        self._checks, self._clock, self._wall = checks, clock, wall
        self._lock = threading.Lock()
        self._rows: Optional[List[Row]] = None
        self._ran_at = 0.0
        self._checked_at = ""
        self._forced_at: Optional[float] = None

    def get(self, force: bool = False) -> Dict[str, Any]:
        with self._lock:
            now = self._clock()
            stale = self._rows is None or now - self._ran_at >= CACHE_S
            may_force = self._forced_at is None or now - self._forced_at >= REFRESH_MIN_S
            if stale or (force and may_force):
                if force and may_force:
                    self._forced_at = now
                self._rows = run_checks(self._checks)
                self._ran_at = now
                self._checked_at = self._wall().isoformat()
            wait = 0 if self._forced_at is None else max(0, int(REFRESH_MIN_S - (now - self._forced_at) + 0.999))
            return {
                "checked_at": self._checked_at,
                "recheck_seconds": CACHE_S,
                "refresh_wait_seconds": wait,
                "rows": list(self._rows or []),
            }


def default_board(db: Any, auth_mod: Any, assistant_mod: Any, last_fetch: Callable[[], Optional[Dict[str, Any]]]) -> StatusBoard:
    return StatusBoard([
        catalog_check(db.count_tles),
        data_age_check(db.get_epochs),
        celestrak_check(last_fetch),
        signin_check(auth_mod.is_configured),
        assistant_check(assistant_mod.status),
    ])
