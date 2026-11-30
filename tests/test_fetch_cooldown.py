"""POST /api/update-tles must not start a second Celestrak fetch inside the cooldown."""
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import api_server  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi import BackgroundTasks  # noqa: E402
import asyncio  # noqa: E402


class CooldownTests(unittest.TestCase):
    def setUp(self):
        self.cache = {}
        self.db = mock.Mock()
        self.db.get_cache.side_effect = self.cache.get
        self.db.set_cache.side_effect = self.cache.__setitem__
        patcher = mock.patch.object(api_server, "db", self.db)
        patcher.start()
        self.addCleanup(patcher.stop)

    def call(self):
        return asyncio.run(api_server.update_tles(BackgroundTasks()))

    def test_first_request_starts_and_stamps(self):
        self.assertEqual(self.call()["status"], "update started")
        self.assertIn("tle_fetch_started", self.cache)

    def test_second_request_inside_cooldown_is_429(self):
        self.call()
        with self.assertRaises(HTTPException) as ctx:
            self.call()
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertIn("Retry-After", ctx.exception.headers)

    def test_request_after_cooldown_starts_again(self):
        old = datetime.utcnow() - timedelta(seconds=api_server.FETCH_COOLDOWN_S + 5)
        self.cache["tle_fetch_started"] = old.isoformat()
        self.assertEqual(self.call()["status"], "update started")

    def _ran(self, seconds_ago, outcome):
        import json
        self.cache["tle_fetch_started"] = (datetime.utcnow() - timedelta(seconds=seconds_ago)).isoformat()
        self.cache["tle_fetch_status"] = json.dumps(outcome)

    def test_after_a_successful_download_wait_two_hours(self):
        # CelesTrak: one download per 2-hour update; a second one inside the window earns a 403.
        self._ran(api_server.FETCH_COOLDOWN_S + 60, {"status": "ok", "http_status": 200})
        with self.assertRaises(HTTPException) as ctx:
            self.call()
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertIn("every 2 hours", ctx.exception.detail)
        self._ran(api_server.FETCH_AFTER_OK_S + 5, {"status": "ok", "http_status": 200})
        self.assertEqual(self.call()["status"], "update started")

    def test_after_a_503_wait_at_least_fifteen_minutes(self):
        self._ran(10 * 60, {"status": "http_error", "http_status": 503})
        with self.assertRaises(HTTPException):
            self.call()
        self._ran(16 * 60, {"status": "http_error", "http_status": 503})
        self.assertEqual(self.call()["status"], "update started")

    def test_cooldowns_follow_celestrak_policy(self):
        f = api_server.fetch_cooldown_s
        self.assertEqual(f({"status": "ok"}), 7200)
        self.assertEqual(f({"status": "rate_limited", "http_status": 403}), 7200)
        self.assertGreaterEqual(f({"status": "http_error", "http_status": 503}), 900)
        self.assertGreaterEqual(f({"status": "network_error", "http_status": None}), 900)
        self.assertEqual(f(None), api_server.FETCH_COOLDOWN_S)

    def test_a_corrupt_stamp_does_not_block(self):
        self.cache["tle_fetch_started"] = "not a date"
        self.assertEqual(self.call()["status"], "update started")


if __name__ == "__main__":
    unittest.main()
