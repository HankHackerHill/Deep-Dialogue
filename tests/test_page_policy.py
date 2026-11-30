"""The security policies the server sends and the page carries, and how the frame guard is loaded.

Failure this prevents: a weaker policy, or a frame guard that loads too late, slipping in while every
page still renders and every other test still passes."""
import os
import re
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import server  # noqa: E402


def directives(policy):
    out = {}
    for part in policy.split(";"):
        words = part.split()
        if words:
            out[words[0]] = words[1:]
    return out


def page():
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as handle:
        return handle.read()


class Policies(unittest.TestCase):
    def check(self, policy, where):
        d = directives(policy)
        self.assertEqual(d.get("script-src"), ["'self'"], where)
        self.assertEqual(d.get("style-src"), ["'self'"], where + ": no 'unsafe-inline' for styles")
        self.assertEqual(d.get("object-src"), ["'none'"], where)
        self.assertEqual(d.get("base-uri"), ["'none'"], where)
        self.assertEqual(d.get("form-action"), ["'none'"], where)
        self.assertNotIn("'unsafe-inline'", policy, where)
        self.assertNotIn("'unsafe-eval'", policy, where)
        self.assertEqual(sorted(d.get("connect-src", [])), sorted(["'self'", "https://api.github.com", "https://openrouter.ai", "https://fwhujqvpehgscpwzomah.supabase.co"]), where)

    def test_the_server_policy(self):
        self.check(server.CSP, "server.py")
        self.assertEqual(directives(server.CSP).get("frame-ancestors"), ["'none'"])

    def test_the_page_policy_for_static_hosts(self):
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', page())
        self.assertIsNotNone(m)
        self.check(m.group(1), "index.html")


class FrameGuardLoading(unittest.TestCase):
    def test_the_frame_guard_is_the_first_script_and_runs_at_once(self):
        html = page()
        first = re.findall(r"<script[^>]*>", html)[0]
        self.assertIn("app/frame-guard.js", first)
        for delaying in ("defer", "async", "type=", "nomodule"):
            self.assertNotIn(delaying, first, delaying + " would let the page show before the guard runs")
        self.assertLess(html.index("frame-guard.js"), html.index('rel="stylesheet"'))


if __name__ == "__main__":
    unittest.main()


class LinkPreview(unittest.TestCase):
    """A shared link shows a title, a description and a picture that exists in the repository."""

    def test_the_preview_tags_point_at_files_that_exist(self):
        html = page()
        tags = dict(re.findall(r'<meta (?:property|name)="((?:og|twitter):[a-z:_]+)" content="([^"]*)"', html))
        for key in ("og:title", "og:description", "og:url", "og:image", "twitter:card"):
            self.assertTrue(tags.get(key), key + " is missing")
        site = "https://hankhackerhill.github.io/Deep-Dialogue/"
        self.assertEqual(tags["og:url"], site)
        self.assertTrue(tags["og:image"].startswith(site), "the preview image must be an absolute address on the site")
        image = os.path.join(ROOT, tags["og:image"][len(site):])
        self.assertTrue(os.path.isfile(image), image + " does not exist")
        with open(image, "rb") as handle:
            self.assertEqual(handle.read(3), b"\xff\xd8\xff", "the preview image should be a JPEG, which every app shows")
        icon = re.search(r'<link rel="apple-touch-icon" href="\./([^"]+)"', html)
        self.assertIsNotNone(icon)
        self.assertTrue(os.path.isfile(os.path.join(ROOT, icon.group(1))))
