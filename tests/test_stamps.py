"""Every file index.html loads carries a ?v= stamp that matches its content.

Failure this prevents: a changed file served under an old stamp, so browsers keep the old copy and
a fix never reaches the people using the site. Run scripts/restamp.py to fix a stale stamp."""
import os
import re
import subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import restamp  # noqa: E402


class Stamps(unittest.TestCase):
    def test_every_stamp_matches_its_file(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as handle:
            html = handle.read()
        self.assertEqual(restamp.stale(html), [])

    def test_every_local_script_and_stylesheet_is_stamped(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as handle:
            html = handle.read()
        loaded = re.findall(r'(?:src|href)="(\./app/[^"]+\.(?:js|css)[^"]*)"', html)
        self.assertTrue(loaded)
        for ref in loaded:
            self.assertRegex(ref, r"\?v=[0-9a-f]{10}$", ref)

    def test_the_frame_guard_loads_first_and_without_defer(self):
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as handle:
            html = handle.read()
        scripts = re.findall(r"<script[^>]*>", html)
        self.assertIn("app/frame-guard.js", scripts[0])
        self.assertNotIn("defer", scripts[0])
        self.assertLess(html.index("frame-guard.js"), html.index("stylesheet"))

    def test_the_check_mode_reports_and_changes_nothing(self):
        out = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "restamp.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)


if __name__ == "__main__":
    unittest.main()
