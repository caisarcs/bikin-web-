#!/usr/bin/env python3
import unittest

from browser_smoke_support import is_browser_unavailable, is_policy_blocked_navigation


class BrowserSmokeSupportTests(unittest.TestCase):
    def test_managed_url_blocklist_is_environment_restriction(self):
        error = RuntimeError("Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR at http://127.0.0.1:3000/game/raft/")
        self.assertTrue(is_policy_blocked_navigation(error))
        self.assertTrue(is_browser_unavailable(error))

    def test_missing_browser_executable_is_unavailable(self):
        error = RuntimeError("Chromium executable was not found (set RAFT_CHROMIUM).")
        self.assertFalse(is_policy_blocked_navigation(error))
        self.assertTrue(is_browser_unavailable(error))

    def test_actual_javascript_exception_is_not_environment_block(self):
        error = RuntimeError("Uncaught TypeError: Cannot read properties of undefined")
        self.assertFalse(is_policy_blocked_navigation(error))
        self.assertFalse(is_browser_unavailable(error))


if __name__ == "__main__":
    unittest.main(verbosity=2)
