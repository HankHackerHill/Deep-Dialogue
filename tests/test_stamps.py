"""Every file index.html loads carries a ?v= stamp that matches its content.

Failure this prevents: a changed file served under an old stamp, so browsers keep the old copy and
a fix never reaches the people using the site. Run scripts/restamp.py to fix a stale stamp."""
import os
import re
import shutil
import subprocess
import sys
import tempfile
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

    def test_check_mode_reports_a_stale_stamp_and_changes_nothing_then_restamp_fixes_it(self):
        work = tempfile.mkdtemp(prefix="restamp-")
        try:
            shutil.copytree(os.path.join(ROOT, "app"), os.path.join(work, "app"))
            os.makedirs(os.path.join(work, "scripts"))
            shutil.copy(os.path.join(ROOT, "scripts", "restamp.py"), os.path.join(work, "scripts", "restamp.py"))
            with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as handle:
                html = handle.read()
            stale_html = re.sub(r"(app/community\.js\?v=)[0-9a-f]{10}", r"\g<1>0000000000", html, count=1)
            self.assertNotEqual(stale_html, html)
            index = os.path.join(work, "index.html")
            with open(index, "w", encoding="utf-8") as handle:
                handle.write(stale_html)
            script = os.path.join(work, "scripts", "restamp.py")
            checked = subprocess.run([sys.executable, script, "--check"], capture_output=True, text=True)
            self.assertEqual(checked.returncode, 1)
            self.assertIn("app/community.js has 0000000000", checked.stderr)
            with open(index, encoding="utf-8") as handle:
                self.assertEqual(handle.read(), stale_html, "--check changed nothing")
            self.assertEqual(subprocess.run([sys.executable, script], capture_output=True).returncode, 0)
            with open(index, encoding="utf-8") as handle:
                self.assertEqual(handle.read(), html, "restamping restores the right stamp")
            self.assertEqual(subprocess.run([sys.executable, script, "--check"], capture_output=True).returncode, 0)
        finally:
            shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
