"""Tests for scripts/scan_secrets.py and the pre-commit hook that runs it.

The fake keys are assembled at run time, so this file holds nothing a scanner would flag."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT = os.path.join(ROOT, "scripts", "scan_secrets.py")
HOOK = os.path.join(ROOT, ".githooks", "pre-commit")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import scan_secrets  # noqa: E402

FAKES = {
    "AWS access key": "AKIA" + "Q" * 16,
    "GitHub token": "gh" + "p_" + "a1" * 18,
    "Anthropic key": "sk-" + "ant-" + "x1" * 12,
    "OpenRouter key": "sk-" + "or-v1-" + "f0" * 32,
    "Google API key": "AI" + "za" + "B" * 35,
    "private key block": "-----BEGIN " + "RSA PRIVATE KEY-----",
    "password in a URL": "https://" + "bob:" + "hunter22" + "@example.com/x",
    "secret assigned in code": "api_key = \"" + "abc123" * 4 + "\"",
    "Supabase secret key": "sb_" + "secret_" + "a1" * 12,
    "Supabase access token": "sb" + "p_" + "0a" * 20,
    "JSON web token": "ey" + "JhbGciOiJIUzI1NiJ9." + "ey" + "Jyb2xlIjoic2VydmljZSJ9." + "abcdefghijklmnop",
}
# Names the generic rule used to miss: a prefix, a header, an unquoted value, a Bearer value.
PREFIXED = [
    "DDL_LLM_" + "API_KEY = \"" + "abcd1234" * 3 + "\"",
    "client_" + "secret: '" + "a1b2c3d4" * 3 + "'",
    "\"x-" + "api-key\": \"" + "a1b2c3d4" * 3 + "\"",
    "Authori" + "zation: 'Bearer " + "a1b2c3d4" * 3 + "'",
    "api_" + "key: " + "a1b2c3d4" * 3,
]
HARMLESS = [
    "pass.autocomplete=creating?'new-password':'current-password';",
    "const key='sk-or-synthetic-for-testing';",
    "token: 'short'",
    "Paste an OpenRouter key beginning with sk-or-.",
    "http://127.0.0.1:11434/v1",
    "access_token: data.access_token,",
    "const t = await token();",
    "const PUBLISHABLE = 'sb_publishable_" + "example';",
]


def git(cwd, *args, check=True):
    return subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-C", cwd, *args],
                          capture_output=True, text=True, check=check)


class Patterns(unittest.TestCase):
    def test_each_kind_of_secret_is_found(self):
        for kind, text in FAKES.items():
            with self.subTest(kind=kind):
                found = scan_secrets.scan_text("f.txt", "x = 1\n" + text + "\n", [])
                self.assertTrue(found, kind)
                self.assertEqual(found[0][1], 2, "the line number is reported")
                self.assertNotIn(text[10:], found[0][3], "the output does not repeat the whole secret")

    def test_prefixed_header_and_unquoted_names_are_found(self):
        for text in PREFIXED:
            self.assertTrue(scan_secrets.scan_text("f", text, []), text[:12])

    def test_ordinary_code_is_not_reported(self):
        for text in HARMLESS:
            with self.subTest(text=text):
                self.assertEqual(scan_secrets.scan_text("f.js", text, []), [])

    def test_an_allowed_test_value_is_not_reported(self):
        line = FAKES["password in a URL"]
        self.assertTrue(scan_secrets.scan_text("f", line, []))
        self.assertEqual(scan_secrets.scan_text("f", line, ["bob:hunter22@example.com"]), [])

    def test_files_that_should_never_be_committed_are_named(self):
        for name in (".env", "config/.env.local", "id_rsa", "deploy/server.pem", "a.key", "cert.p12"):
            self.assertTrue(scan_secrets.forbidden_name(name), name)
        for name in (".env.example", "environment.md", "keys.js", "README.md"):
            self.assertFalse(scan_secrets.forbidden_name(name), name)


class StagedAndHook(unittest.TestCase):
    def setUp(self):
        self.repo = tempfile.mkdtemp(prefix="scan-secrets-")
        os.makedirs(os.path.join(self.repo, "scripts"))
        os.makedirs(os.path.join(self.repo, ".githooks"))
        shutil.copy(SCRIPT, os.path.join(self.repo, "scripts", "scan_secrets.py"))
        shutil.copy(HOOK, os.path.join(self.repo, ".githooks", "pre-commit"))
        os.chmod(os.path.join(self.repo, ".githooks", "pre-commit"), 0o755)
        git(self.repo, "init", "-q")
        git(self.repo, "config", "core.hooksPath", ".githooks")

    def tearDown(self):
        shutil.rmtree(self.repo, ignore_errors=True)

    def write(self, name, text):
        path = os.path.join(self.repo, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)
        git(self.repo, "add", "-f", name)

    def staged(self):
        return subprocess.run([sys.executable, os.path.join(self.repo, "scripts", "scan_secrets.py")],
                              capture_output=True, text=True)

    def test_a_staged_key_or_env_file_is_refused_and_a_clean_change_passes(self):
        self.write("app.js", "const ok = 1;\n")
        self.assertEqual(self.staged().returncode, 0)
        self.write("server.py", "x = 1\nKEY = '" + FAKES["Anthropic key"] + "'\n")
        out = self.staged()
        self.assertEqual(out.returncode, 1)
        self.assertIn("server.py:2", out.stderr)
        git(self.repo, "rm", "-q", "--cached", "server.py")
        self.write(".env", "DDL_MODEL=local\n")
        self.assertEqual(self.staged().returncode, 1)
        git(self.repo, "rm", "-q", "--cached", ".env")
        self.write(".env.example", "DDL_LLM_API_KEY=\n")
        self.assertEqual(self.staged().returncode, 0)

    def test_the_hook_blocks_the_commit_and_lets_a_clean_one_through(self):
        self.write("notes.txt", "token = \"" + "abc123" * 4 + "\"\n")
        refused = git(self.repo, "commit", "-q", "-m", "add notes", check=False)
        self.assertNotEqual(refused.returncode, 0)
        self.assertIn("possible secret", refused.stderr)
        self.write("notes.txt", "nothing secret here\n")
        accepted = git(self.repo, "commit", "-q", "-m", "add notes", check=False)
        self.assertEqual(accepted.returncode, 0, accepted.stderr)

    def test_unusual_names_and_diff_settings_do_not_hide_a_key(self):
        # The staged scan reads files from the index, so none of these can slip a key past it.
        git(self.repo, "config", "diff.noprefix", "true")
        git(self.repo, "config", "diff.mnemonicPrefix", "true")
        self.write("notes-\u00e9.txt", "fine\n" + FAKES["AWS access key"] + "\n")
        out = self.staged()
        self.assertEqual(out.returncode, 1, out.stdout)
        git(self.repo, "rm", "-q", "--cached", "notes-\u00e9.txt")
        self.write("plus.txt", "++ looks like a header\n" + FAKES["AWS access key"] + "\n")
        self.assertEqual(self.staged().returncode, 1)

    def test_a_modified_clean_file_passes(self):
        self.write("a.txt", "line one\n")
        git(self.repo, "commit", "-q", "--no-verify", "-m", "start")
        self.write("a.txt", "line one\nline two\n")
        self.assertEqual(self.staged().returncode, 0)


class ThisRepository(unittest.TestCase):
    def test_every_tracked_file_is_clean(self):
        out = subprocess.run([sys.executable, SCRIPT, "--all"], capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)


if __name__ == "__main__":
    unittest.main()
