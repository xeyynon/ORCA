"""
Checks for status_checks.py and GET /api/status: fixed words, no leaked error text, thresholds, caching and the
once-a-minute forced refresh.
"""
import os
import sys
import time
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import status_checks as sc  # noqa: E402

NOW = datetime(2026, 11, 30, 12, 0, 0)


def ages(*days):
    return [(NOW - timedelta(days=d)).isoformat() for d in days]


class Clock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


class TestRows(unittest.TestCase):
    def test_catalog_counts_objects_and_flags_an_empty_store(self):
        self.assertEqual(sc.catalog_check(lambda: 15977).run()["fact"], "15,977 objects")
        self.assertEqual(sc.catalog_check(lambda: 15977).run()["state"], sc.UP)
        empty = sc.catalog_check(lambda: 0).run()
        self.assertEqual((empty["state"], empty["summary"]), (sc.DOWN, "Empty"))

    def test_data_age_uses_the_median_and_the_apps_stale_line(self):
        fresh = sc.data_age_check(lambda: ages(0.2, 0.3, 30), now=lambda: NOW).run()
        self.assertEqual((fresh["state"], fresh["fact"]), (sc.UP, "Median 0.3 days old"))
        old = sc.data_age_check(lambda: ages(8, 9, 10), now=lambda: NOW).run()
        self.assertEqual((old["state"], old["summary"]), (sc.DEGRADED, "Getting old"))
        self.assertEqual(sc.data_age_check(lambda: [], now=lambda: NOW).run()["state"], sc.UNKNOWN)

    def test_data_age_skips_unreadable_epochs(self):
        r = sc.data_age_check(lambda: ["not a date", *ages(1)], now=lambda: NOW).run()
        self.assertEqual(r["fact"], "Median 1.0 days old")

    def test_celestrak_is_judged_from_the_last_fetch_only(self):
        self.assertEqual(sc.celestrak_check(lambda: None).run()["state"], sc.UNKNOWN)
        ok = sc.celestrak_check(lambda: {"status": "ok", "at": "2026-11-17T09:28:35"}).run()
        self.assertEqual((ok["state"], ok["at"]), (sc.UP, "2026-11-17T09:28:35"))
        failed = sc.celestrak_check(lambda: {"status": "network_error", "detail": "HTTPSConnectionPool(host=...)",
                                             "at": "2026-11-20T06:31:45"}).run()
        self.assertEqual((failed["state"], failed["summary"]), (sc.DEGRADED, "Could not reach CelesTrak"))
        busy = sc.celestrak_check(lambda: {"status": "http_error", "http_status": 503, "at": "2026-11-25T14:45:44"}).run()
        self.assertEqual(busy["summary"], "CelesTrak was busy or down")
        self.assertNotIn("HTTPSConnectionPool", str(failed))

    def test_signin_and_assistant(self):
        self.assertEqual(sc.signin_check(lambda: True).run()["state"], sc.UP)
        self.assertEqual(sc.signin_check(lambda: False).run()["state"], sc.DOWN)
        self.assertEqual(sc.assistant_check(lambda: {"enabled": True}).run()["state"], sc.UP)
        off = sc.assistant_check(lambda: {"enabled": False, "reason": "No GROQ_API_KEY is set on the server."}).run()
        self.assertEqual(off["state"], sc.NOT_SET_UP)
        self.assertNotIn("GROQ", str(off))


class TestRunning(unittest.TestCase):
    def test_a_failing_check_keeps_its_name_and_hides_the_error(self):
        def boom():
            raise RuntimeError("secret path C:/srv/ssa_data.db")
        with self.assertLogs("status_checks", level="ERROR"):
            rows = sc.run_checks([sc.Check("catalog", "Catalog database", "Stores the data", boom)])
        self.assertEqual((rows[0]["key"], rows[0]["state"], rows[0]["summary"]), ("catalog", sc.DOWN, "Not answering"))
        self.assertNotIn("ssa_data", str(rows))

    def test_a_slow_check_times_out(self):
        slow = sc.Check("signin", "Sign-in", "Lets operators in", lambda: time.sleep(0.5) or sc.row("signin", "", "", sc.UP, ""))
        rows = sc.run_checks([slow], timeout_s=0.05)
        self.assertEqual((rows[0]["name"], rows[0]["summary"]), ("Sign-in", "Took too long to answer"))


class TestBoard(unittest.TestCase):
    def setUp(self):
        self.calls = 0

        def counted():
            self.calls += 1
            return sc.row("catalog", "Catalog database", "", sc.UP, "Working")
        self.clock = Clock()
        self.board = sc.StatusBoard([sc.Check("catalog", "Catalog database", "", counted)], clock=self.clock,
                                    wall=lambda: NOW)

    def test_results_are_cached(self):
        first = self.board.get()
        self.board.get()
        self.assertEqual(self.calls, 1)
        self.assertEqual(first["checked_at"], NOW.isoformat())
        self.clock.t += sc.CACHE_S
        self.board.get()
        self.assertEqual(self.calls, 2)

    def test_forced_refresh_runs_at_most_once_a_minute_for_everyone(self):
        self.board.get()
        self.board.get(force=True)
        self.assertEqual(self.calls, 2)
        again = self.board.get(force=True)
        self.assertEqual(self.calls, 2)
        self.assertEqual(again["refresh_wait_seconds"], sc.REFRESH_MIN_S)
        self.clock.t += sc.REFRESH_MIN_S
        self.board.get(force=True)
        self.assertEqual(self.calls, 3)


class TestEndpoint(unittest.TestCase):
    def test_status_is_public_and_says_nothing_private(self):
        import api_server
        self.assertIn("/api/status", api_server.PUBLIC_PATHS)
        body = api_server.public_status(refresh=False)
        self.assertEqual({r["key"] for r in body["rows"]}, {"catalog", "data_age", "celestrak", "signin", "assistant"})
        text = str(body)
        for private in ("ssa_data", "auth.json", "GROQ", "Traceback", "\\\\", "C:/", "/home/"):
            self.assertNotIn(private, text)
        for r in body["rows"]:
            self.assertIn(r["state"], sc.STATES)


if __name__ == "__main__":
    unittest.main()
