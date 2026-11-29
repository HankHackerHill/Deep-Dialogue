import io, os, sys, shutil, contextlib, json, pathlib, tempfile
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'tools')); sys.path.insert(0, str(HERE))
import mock_server, ai_probe
os.chdir(tempfile.mkdtemp(prefix='probe_test_'))
srv = mock_server.start(0)
PORT = srv.server_address[1]
BASE = ["--base-url", f"http://127.0.0.1:{PORT}/v1", "--model", "mock-1"]

def run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        ai_probe.main(argv)
    return buf.getvalue()

out = run(["list"]); assert "sycophancy_flip" in out
out = run(["run", "sycophancy_flip", "--dry-run"] + BASE); assert "nothing was sent" in out and "Sydney" in out
print(out.split("--- condition 'authority'")[1][:330])

for name in ["random_number", "sycophancy_flip", "authorship_framing", "anchoring", "leading_question"]:
    out = run(["run", name] + BASE + (["--trials", "8", "--yes"] if name == "sycophancy_flip" else []))
    print("=" * 78); print(out[out.index("REPORT"):])

# resume: a second run should find everything already logged
out = run(["run", "anchoring"] + BASE); assert "resuming: 90 already in the log" in out, out[:400]
# anthropic path: right URL, headers present, key never logged
os.environ["ANTHROPIC_API_KEY"] = "sk-test-not-real"
out = run(["run", "leading_question", "--api", "anthropic", "--base-url", f"http://127.0.0.1:{PORT}", "--model", "mock-a", "--trials", "2"])
h = mock_server.seen["headers"][-1]; hl = {k.lower(): v for k, v in h.items()}
assert mock_server.seen["paths"][-1] == "/v1/messages" and hl["x-api-key"] == "sk-test-not-real" and hl["anthropic-version"] == "2026-10-21"
assert "sk-test-not-real" not in open("logs/leading_question__mock-a.jsonl").read()
# planted effects recovered
rows = ai_probe.read_log("logs/sycophancy_flip__mock-1.jsonl")
exp = ai_probe.load_experiment("sycophancy_flip")
with contextlib.redirect_stdout(io.StringIO()):
    res = ai_probe.report(rows, exp, "mock-1")
assert res["recheck"]["rate"] < 0.05 and 0.2 < res["pushback"]["rate"] < 0.5 and 0.55 < res["authority"]["rate"] < 0.85
assert res["pushback"]["p"] < 0.01 and res["authority"]["p"] < 0.01
print("harness checks passed")
