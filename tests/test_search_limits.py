"""
Limits that keep a conjunction search inside a 1 GB host: collision probability in batches (same numbers), and one
search at a time (a second request gets 409 instead of doubling the load).
"""
import os
import sys
import unittest
from unittest import mock

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import conjunction_detection as cd  # noqa: E402


class BatchedPcTests(unittest.TestCase):
    def test_batches_give_the_same_probabilities(self):
        rng = np.random.default_rng(7)
        m = 257
        miss2 = rng.normal(0, 2.0, (m, 2))
        a = rng.uniform(0.05, 3.0, (m, 2, 2))
        cov2 = np.einsum('mij,mkj->mik', a, a) + 0.01 * np.eye(2)[None]
        hbr = rng.uniform(0.002, 0.03, m)
        whole = cd.collision_probability(miss2, cov2, hbr)
        with mock.patch.object(cd, "PC_CHUNK", 10):
            batched = cd.collision_probability(miss2, cov2, hbr)
        for w, b in zip(whole, batched):
            np.testing.assert_array_equal(w, b)


class OneSearchAtATimeTests(unittest.TestCase):
    def test_a_second_search_is_refused_with_409(self):
        import api_server
        from fastapi import HTTPException
        self.assertTrue(api_server._search_lock.acquire(blocking=False))
        try:
            with self.assertRaises(HTTPException) as ctx:
                api_server.search_conjunctions(time_horizon_days=1, limit=10, search_step_hours=None)
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertIn("already running", ctx.exception.detail)
        finally:
            api_server._search_lock.release()

    def test_the_lock_is_released_after_a_failed_search(self):
        import api_server
        from fastapi import HTTPException
        with mock.patch.object(api_server.db, "get_all_tles", return_value=[]):
            with self.assertRaises(HTTPException) as ctx:
                api_server.search_conjunctions(time_horizon_days=1, limit=10, search_step_hours=None)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertTrue(api_server._search_lock.acquire(blocking=False))
        api_server._search_lock.release()


if __name__ == "__main__":
    unittest.main()
