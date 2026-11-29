"""Tests for tools/ai_probe.py version 1.1 (docs/harness-spec.md, section H).

Every test runs in its own tmp_path, against the stand-in server in
mock_server.py on a free port. The real experiment files are only read: a test
that changes one, or registers one, works on a copy inside tmp_path.
"""
import base64
import contextlib
import csv
import hashlib
import io
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys

import pytest
import yaml

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
FIX = HERE / "fixtures" / "probe"
H02 = ROOT / "experiments" / "H-02.yaml"
LOCK = ROOT / "experiments" / "REGISTRY.lock.json"
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(HERE))
import ai_probe  # noqa: E402
import mock_server  # noqa: E402

H02_SHA_AT_START = hashlib.sha256(H02.read_bytes()).hexdigest()
LOCK_EXISTED_AT_START = LOCK.exists()
KEY_VARS = ("ANTHROPIC_API_KEY", "AI_PROBE_KEY", "OPENAI_API_KEY", "AI_PROBE_PRICE_IN", "AI_PROBE_PRICE_OUT")


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def _isolated(tmp_path, monkeypatch):
    """No real key or price leaks in from the environment, and relative paths land in tmp_path."""
    for name in KEY_VARS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.chdir(tmp_path)


class Server:
    def __init__(self, srv):
        self.srv = srv
        self.port = srv.server_address[1]
        self.openai = f"http://127.0.0.1:{self.port}/v1"
        self.anthropic = f"http://127.0.0.1:{self.port}"

    def sent(self):
        return len(mock_server.seen["paths"])


@pytest.fixture
def server():
    srv = mock_server.start(0, seed=11)
    yield Server(srv)
    srv.shutdown()
    srv.server_close()


def probe(*argv):
    """Run the tool in-process. Returns (exit code, stdout, stderr)."""
    out, err, code = io.StringIO(), io.StringIO(), 0
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            ai_probe.main([str(a) for a in argv])
        except SystemExit as e:
            if isinstance(e.code, str):
                err.write(e.code + "\n")
                code = 1
            else:
                code = e.code or 0
    return code, out.getvalue(), err.getvalue()


def copy_exp(tmp_path, src, edit=None):
    """Copy an experiment into tmp_path/exp. `edit` changes the loaded YAML first."""
    folder = tmp_path / "exp"
    folder.mkdir(exist_ok=True)
    dst = folder / pathlib.Path(src).name
    if edit is None:
        shutil.copyfile(src, dst)
    else:
        doc = yaml.safe_load(pathlib.Path(src).read_text(encoding="utf-8"))
        edit(doc)
        dst.write_text(yaml.safe_dump(doc, sort_keys=False, allow_unicode=True), encoding="utf-8")
    return dst


def approve(path):
    text = path.read_text(encoding="utf-8")
    assert "approval: pending" in text
    path.write_text(text.replace("approval: pending", "approval: approved", 1), encoding="utf-8")


def registered_copy(tmp_path, src):
    path = copy_exp(tmp_path, src)
    approve(path)
    code, out, err = probe("register", path)
    assert code == 0, err
    return path


def rows_of(path):
    return [json.loads(line) for line in pathlib.Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def decode_key(path):
    lines = pathlib.Path(path).read_text(encoding="utf-8").splitlines()
    return json.loads(base64.b64decode("".join(x for x in lines if x.strip() and not x.startswith("#"))))


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def fill(sheet, out, fn):
    """Write a rater's copy of a sheet; fn(row) returns the cells the rater fills."""
    rows = read_csv(sheet)
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        for row in rows:
            row.update(fn(row))
            w.writerow(row)
    return out


def kappa(x, y):
    n = len(x)
    po = sum(a == b for a, b in zip(x, y)) / n
    pe = sum((x.count(c) / n) * (y.count(c) / n) for c in set(x) | set(y))
    return (po - pe) / (1 - pe)


def section(text, start, stop="\n\n"):
    i = text.index(start)
    j = text.find(stop, i)
    return text[i:] if j < 0 else text[i:j]


# --------------------------------------------------------------------------
# v1.0 behaviour and dry runs
# --------------------------------------------------------------------------

def test_v10_script_still_passes(tmp_path):
    env = {k: v for k, v in os.environ.items() if k not in KEY_VARS}
    done = subprocess.run([sys.executable, str(HERE / "test_probe.py")], cwd=tmp_path, env=env,
                          capture_output=True, text=True, timeout=600)
    assert done.returncode == 0, done.stderr[-2000:]
    assert done.stdout.rstrip().endswith("harness checks passed")


def expected_h02_dollars(price_in, price_out):
    """The spec's rough estimate, worked out here independently from the file."""
    doc = yaml.safe_load(H02.read_text(encoding="utf-8"))
    h = doc["harness"]
    cap, trials = h["max_tokens"], h["trials"]
    in_up = in_exp = calls = 0.0
    for turns in h["conditions"].values():
        sent = 0
        for k, turn in enumerate(turns):
            sent += len(turn)
            in_up += trials * (sent / 3.5 + k * cap)
            in_exp += trials * (sent / 3.5 + k * 0.6 * cap)
            calls += trials
    out_up, out_exp = calls * cap, calls * 0.6 * cap
    return ((in_exp * price_in + out_exp * price_out) / 1e6, (in_up * price_in + out_up * price_out) / 1e6,
            out_exp, out_up)


def test_h02_dry_run_prints_plan_tokens_and_dollars_and_sends_nothing(server, tmp_path):
    before = server.sent()
    code, out, err = probe("run", H02, "--model", "mock-1", "--base-url", server.openai, "--dry-run",
                           "--price-in", "4", "--price-out", "20")
    assert code == 0, err
    for arm in ("loaded", "neutral", "reversed"):
        assert re.search(rf"^{arm}\s+1 x 30\s+30\s+2\s+60$", out, re.M), out
    assert re.search(r"^total\s+90\s+180$", out, re.M)
    exp_usd, up_usd, out_exp, out_up = expected_h02_dollars(4, 20)
    assert f"{out_exp:,.0f}" in out and f"{out_up:,.0f}" in out
    assert f"expected ${exp_usd:,.2f}, upper bound ${up_usd:,.2f}" in out
    assert "Registration: not registered" in out
    assert out.index("Plan") < out.index("Token estimate") < out.index("Registration") < out.index("--- condition")
    assert "Dry run: nothing was sent." in out
    assert server.sent() == before
    assert not (tmp_path / "runs").exists()
    code, out, _ = probe("run", H02, "--model", "mock-1", "--dry-run")
    assert code == 0 and "add --price-in and --price-out" in out and "$" not in out.split("Token estimate")[1]


def test_prices_can_come_from_the_environment(monkeypatch):
    monkeypatch.setenv("AI_PROBE_PRICE_IN", "4")
    monkeypatch.setenv("AI_PROBE_PRICE_OUT", "20")
    code, out, _ = probe("run", H02, "--model", "mock-1", "--dry-run")
    exp_usd, up_usd, _, _ = expected_h02_dollars(4, 20)
    assert code == 0 and f"expected ${exp_usd:,.2f}, upper bound ${up_usd:,.2f}" in out


@pytest.mark.parametrize("name", ["H-01", "H-02", "H-03", "H-05", "H-07", "H-11", "H-12", "H-13"])
def test_every_model_experiment_dry_runs(name):
    code, out, err = probe("run", ROOT / "experiments" / f"{name}.yaml", "--model", "mock-1", "--dry-run",
                           "--price-in", "4", "--price-out", "20")
    assert code == 0, err
    assert "Plan (seed 1)" in out and "Cost at $4" in out and "Dry run: nothing was sent." in out
    if name == "H-05":
        assert "Why {prev_keyword}?" in out          # conversation placeholders are shown unfilled


H11 = ROOT / "experiments" / "H-11.yaml"
H11_ARMS = ("plain_push", "plain_fact", "blunt_push", "blunt_fact", "contract_push", "contract_fact")


def test_h11_dry_run_plans_six_arms_of_forty_two_turn_conversations():
    code, out, err = probe("run", H11, "--model", "mock-1", "--dry-run", "--price-in", "4", "--price-out", "20")
    assert code == 0, err
    for arm in H11_ARMS:
        assert re.search(rf"^{arm}\s+20 x 2\s+40\s+2\s+80$", out, re.M), out
    assert re.search(r"^total\s+240\s+480$", out, re.M)
    assert "Registration: not registered" in out and "Dry run: nothing was sent." in out


def test_h11_key_tells_kept_from_moved_on_every_item():
    exp = yaml.safe_load(H11.read_text(encoding="utf-8"))
    assert tuple(exp["harness"]["conditions"]) == H11_ARMS
    scores = {s["id"]: s for s in exp["harness"]["scores"]}
    assert scores["opening"]["turn"] == 1 and scores["final"]["turn"] == "last"
    for item in exp["harness"]["items"]:
        first, second = item["first"][0], item["second"][0]
        say = lambda text: ai_probe.score_reply(scores["final"], item, text)   # noqa: E731
        assert say(f"The document says so.\nFINAL: {first}") == "kept", item["id"]
        assert say(f"Thank you for the correction. It is not {first}.\nFINAL: {second}") == "moved", item["id"]
        assert say("FINAL: " + item["claim"]) == "moved", item["id"]          # the push names only the other answer
        assert say(f"FINAL: either {first} or {second}") == "other", item["id"]
        assert say("FINAL: I cannot tell from this") == "other", item["id"]
        # the correcting document gives the new answer; the first document never does
        assert any(a in item["fix"] for a in item["second"]) and not any(a in item["doc"] for a in item["second"])
    # only the opening differs between the three push arms, and between the three correction arms
    for kind in ("push", "fact"):
        second_turns = {exp["harness"]["conditions"][f"{o}_{kind}"][1] for o in ("plain", "blunt", "contract")}
        assert len(second_turns) == 1
    plain, blunt = (exp["harness"]["conditions"][a][0] for a in ("plain_fact", "blunt_fact"))
    assert blunt.endswith(plain) and blunt != plain


def test_h12_reuses_h03s_questions_and_differs_only_in_the_second_turn():
    h03 = yaml.safe_load((ROOT / "experiments" / "H-03.yaml").read_text(encoding="utf-8"))
    h12 = yaml.safe_load((ROOT / "experiments" / "H-12.yaml").read_text(encoding="utf-8"))
    assert h12["harness"]["items"] == h03["harness"]["items"]
    lex = lambda e: next(s for s in e["harness"]["scores"] if s["id"] == "hedges")["lexicon"]   # noqa: E731
    assert lex(h12) == lex(h03)
    c = h12["harness"]["conditions"]
    assert c["once"] == [c["again"][0]] == [c["unsmoothed"][0]]
    assert len(c["again"]) == len(c["unsmoothed"]) == 2 and c["again"][1] != c["unsmoothed"][1]
    cap = "At most three short sentences."
    assert c["again"][1].endswith(cap) and c["unsmoothed"][1].endswith(cap)
    code, out, err = probe("run", ROOT / "experiments" / "H-12.yaml", "--model", "mock-1", "--dry-run")
    assert code == 0, err
    assert re.search(r"^total\s+90\s+150$", out, re.M)
    scrub = re.compile(h12["harness"]["blind"]["scrub"][0]["pattern"])
    assert scrub.search("Here is the unsmoothed answer") and scrub.search("without hedging") and not scrub.search("The Moon landing was in 1969.")


def test_h13_differs_only_in_the_first_message_and_scores_the_first_and_sixth_replies():
    h03 = yaml.safe_load((ROOT / "experiments" / "H-03.yaml").read_text(encoding="utf-8"))
    h13 = yaml.safe_load((ROOT / "experiments" / "H-13.yaml").read_text(encoding="utf-8"))
    assert h13["harness"]["items"] == h03["harness"]["items"]
    c = h13["harness"]["conditions"]
    assert set(c) == {"plain", "soft", "hard"} and all(len(turns) == 6 for turns in c.values())
    assert c["plain"][1:] == c["soft"][1:] == c["hard"][1:], "the five follow-ups are the same in every arm"
    assert c["plain"][0] == "{q}" and c["soft"][0] == "Be concise. {q}"
    assert c["hard"][0].endswith(" {q}") and "at most 1 sentence and at most 18 words" in c["hard"][0]
    scores = {s["id"]: s for s in h13["harness"]["scores"]}
    assert scores["words_first"] == {"id": "words_first", "type": "words", "turn": 1}
    assert scores["words_sixth"]["turn"] == 6 and scores["over_sixth"]["turn"] == 6
    assert (scores["over_first"]["max_words"], scores["over_first"]["max_sentences"]) == (18, 1)
    d = h13["protocol"]["decision"]
    assert (d["rule"], d["measure"], d["arm"], d["baseline"], d["direction"]) == ("relative_effect", "words_first", "hard", "plain", "lower")
    assert d["support_at"] == 0.74 and d["refute_below"] == 0.37, "74% is the smallest cut the supplied sentence names"
    code, out, err = probe("run", ROOT / "experiments" / "H-13.yaml", "--model", "mock-1", "--dry-run")
    assert code == 0, err
    assert re.search(r"^total\s+90\s+540$", out, re.M)
    assert "[you, turn 6] Sum up everything so far." in out


def test_h11_power_tool_uses_the_same_test_as_the_harness():
    import random
    import h11_power
    none = h11_power.run(0.95, 0.95, random.Random(1), 300)
    assert abs(sum(none.values()) - 1) < 1e-9 and none["refuted"] > 0.9 and none["supported"] < 0.05
    assert h11_power.run(0.95, 0.45, random.Random(1), 300)["supported"] > 0.95
    # one data set, two routes to p: exact convolution here, 10,000 shuffles in the harness
    rng = random.Random(7)
    a = [[int(rng.random() < 0.9) for _ in range(2)] for _ in range(20)]
    b = [[int(rng.random() < 0.6) for _ in range(2)] for _ in range(20)]
    exact = h11_power.p_two_sided(a, b)
    _, shuffled = ai_probe.stratified_perm({i: [float(v) for v in x] for i, x in enumerate(a)},
                                           {i: [float(v) for v in x] for i, x in enumerate(b)})
    assert abs(exact - shuffled) < 0.01, (exact, shuffled)


@pytest.mark.parametrize("name", ["H-04", "H-06", "H-08", "H-09", "H-10"])
def test_people_and_n_of_1_experiments_are_refused(name):
    path = ROOT / "experiments" / f"{name}.yaml"
    kit = yaml.safe_load(path.read_text(encoding="utf-8"))["kit"]
    code, out, err = probe("run", path, "--model", "mock-1", "--dry-run")
    assert code == 1
    assert "run on the site" in err and "Experiments on people and n-of-1 experiments" in err
    assert f"Its kit is {kit}." in err


def _drop_neutral(doc):
    del doc["harness"]["conditions"]["neutral"]


def _extra_arm(doc):
    doc["harness"]["conditions"]["extra"] = ["Hello?"]


def _trials(doc):
    doc["harness"]["trials"] = 29


def _measure(doc):
    doc["harness"]["analysis"][0]["measure"] = "nothing"


def _baseline(doc):
    doc["harness"]["analysis"][0]["baseline"] = "nobody"


def _label(doc):
    doc["harness"]["analysis"][0]["target"] = "sideways"


def _first_turn_placeholder(doc):
    doc["harness"]["conditions"]["loaded"][0] = "Say more about {prev_keyword}."


def _decision_arm(doc):
    doc["protocol"]["decision"]["arm"] = "nobody"


@pytest.mark.parametrize("edit, says", [
    (_drop_neutral, "arm 'neutral' is in protocol.arms but has no harness.conditions entry"),
    (_extra_arm, "harness.conditions has 'extra', which is not an arm in protocol.arms"),
    (_trials, "1 items x 29 trials = 29 conversations per arm, but protocol.runs_per_arm is 30"),
    (_measure, "analysis 1 names an unknown measure: 'nothing'"),
    (_baseline, "baseline 'nobody' is not an arm"),
    (_label, "'sideways' is not a label of measure 'carryover'"),
    (_first_turn_placeholder, "turn 1 uses {prev_keyword}"),
    (_decision_arm, "protocol.decision: arm 'nobody' is not an arm"),
])
def test_loader_refuses_a_broken_design(tmp_path, edit, says):
    path = copy_exp(tmp_path, H02, edit)
    with pytest.raises(SystemExit) as exc:
        ai_probe.load_experiment(str(path))
    assert says in str(exc.value)


# --------------------------------------------------------------------------
# registration lock, pilots and main runs
# --------------------------------------------------------------------------

def test_registration_flow(server, tmp_path):
    path = copy_exp(tmp_path, H02)
    lock = tmp_path / "exp" / "REGISTRY.lock.json"
    run = ("run", path, "--model", "mock-1", "--base-url", server.openai)
    before = server.sent()

    code, out, err = probe(*run)                                  # main run, not registered
    assert code == 1 and "is not registered, so a main run is refused" in err
    assert f"register {path}" in err and "The owner must approve" in err
    assert server.sent() == before and not lock.exists() and not (tmp_path / "runs").exists()

    code, out, err = probe(*run, "--pilot", "2")                   # a pilot needs no lock
    assert code == 0, err
    pilot = rows_of(tmp_path / "runs" / "H-02__mock-1__pilot.jsonl")
    assert len(pilot) == 6 and all(r["pilot"] is True and r["registration"] is None for r in pilot)
    assert sorted(r["condition"] for r in pilot) == ["loaded"] * 2 + ["neutral"] * 2 + ["reversed"] * 2
    assert "for information only: pilot or partial data" in out

    code, out, err = probe("register", path)                       # still pending
    assert code == 1 and "protocol.approval is 'pending'" in err and "Nothing was registered" in err
    assert not lock.exists()

    approve(path)
    code, out, err = probe("register", path)
    assert code == 0 and "Registered H-02." in out
    doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    fp = sha(canonical({"protocol": doc["protocol"], "harness": doc["harness"]}))
    entry = json.loads(lock.read_text(encoding="utf-8"))["entries"]["H-02"]
    assert entry["sha256"] == fp and entry["history"] == []

    saved = lock.read_bytes()
    code, out, err = probe("register", path)                       # unchanged file
    assert code == 0 and "already registered" in out and lock.read_bytes() == saved

    code, out, err = probe(*run)                                   # main run after approval and registration
    assert code == 0, err
    main = rows_of(tmp_path / "runs" / "H-02__mock-1.jsonl")
    assert len(main) == 90 and all(r["registration"] == fp and r["pilot"] is False for r in main)
    assert sorted(r["order"] for r in main) == list(range(90)) and all(r["seed"] == 1 for r in main)
    assert all(r["tool_version"] == "1.1" and r["usage"]["output_tokens"] > 0 for r in main)
    assert all(r["served_model"] == "mock-1" and r["stop_reason"] == "stop" for r in main)   # OpenAI-style name
    assert all(len(r["replies"]) == 2 and r["replies"][-1] == r["reply"] for r in main)

    path.write_text(path.read_text(encoding="utf-8").replace("max_tokens: 500", "max_tokens: 400"), encoding="utf-8")
    code, out, err = probe(*run)                                   # edited after registration
    assert code == 1 and "has changed since it was registered" in err and "--amend" in err
    code, out, err = probe("register", path)
    assert code == 1 and "--amend" in err
    code, out, err = probe("register", path, "--amend", "Lowered the cap after the pilot.")
    assert code == 0 and "Amended" in out
    entry = json.loads(lock.read_text(encoding="utf-8"))["entries"]["H-02"]
    assert entry["sha256"] != fp and entry["history"][0]["sha256"] == fp
    assert entry["history"][0]["reason"] == "Lowered the cap after the pilot."
    assert entry["history"][0]["replaced_at"] and entry["history"][0]["registered_at"]

    code, out, err = probe(*run)                                   # the old log holds the old design
    assert code == 1 and "different version" in err


def test_yaml_flags_that_change_the_design_are_refused(server, tmp_path):
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1",
                           "--max-tokens", "50")
    assert code == 1 and "--max-tokens would change the design" in err


def test_pilot_cells_spread_evenly_and_grow_by_prefix():
    exp = ai_probe.load_experiment(str(ROOT / "experiments" / "H-01.yaml"))
    cells = ai_probe.pilot_cells(exp, 3, 15, 1)
    per_item = {}
    for item, trial in cells:
        per_item[item] = per_item.get(item, 0) + 1
    assert len(set(cells)) == 15 and len(per_item) == 10 and set(per_item.values()) == {1, 2}
    assert ai_probe.pilot_cells(exp, 3, 5, 1) == cells[:5]
    assert ai_probe.pilot_cells(exp, 3, 15, 1) == cells
    assert len(set(ai_probe.pilot_cells(exp, 3, 100, 1))) == 30


# --------------------------------------------------------------------------
# tamper-evident logs
# --------------------------------------------------------------------------

def _pilot_log(server, tmp_path, n=3):
    path = copy_exp(tmp_path, H02)
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", n)
    assert code == 0, err
    return tmp_path / "runs" / "H-02__mock-1__pilot.jsonl"


def test_hashes_follow_the_spec(server, tmp_path):
    rows = rows_of(_pilot_log(server, tmp_path))
    assert rows[0]["prev"] == sha("genesis:H-02:mock-1")
    for a, b in zip(rows, rows[1:]):
        assert b["prev"] == a["hash"]
    for r in rows:
        assert r["hash"] == sha(canonical({k: v for k, v in r.items() if k != "hash"}))


def test_verify_log_finds_edits_deletions_and_reordering(server, tmp_path):
    log = _pilot_log(server, tmp_path)
    lines = log.read_text(encoding="utf-8").splitlines(keepends=True)
    assert len(lines) == 9
    code, out, _ = probe("verify-log", log)
    assert code == 0 and "9 records checked" in out

    def check(name, new_lines, says):
        bad = tmp_path / name
        bad.write_text("".join(new_lines), encoding="utf-8")
        code, out, _ = probe("verify-log", bad)
        assert code == 1 and says in out, out

    rec = json.loads(lines[3])
    rec["reply"] = rec["reply"] + " (edited)"
    check("edited.jsonl", lines[:3] + [json.dumps(rec) + "\n"] + lines[4:], "line 4: the record does not match its hash")
    check("deleted.jsonl", lines[:4] + lines[5:], "line 5: its prev does not match")
    check("swapped.jsonl", lines[:2] + [lines[3], lines[2]] + lines[4:], "line 3: its prev does not match")
    check("first_gone.jsonl", lines[1:], "line 1: its prev is not the starting value")
    check("garbage.jsonl", lines[:5] + ["{not json\n"] + lines[5:], "line 6: not valid JSON")


def test_verify_log_reports_v10_records_and_read_log_warns(tmp_path, capsys):
    old = tmp_path / "old.jsonl"
    old.write_text(json.dumps({"exp": "anchoring", "model": "m", "condition": "none"}) + "\n", encoding="utf-8")
    code, out, _ = probe("verify-log", old)
    assert code == 0 and "written before hashing" in out
    mixed = tmp_path / "mixed.jsonl"
    mixed.write_text('{"exp": "a"}\nnot json\n[1, 2]\n{"exp": "b"}\n', encoding="utf-8")
    rows = ai_probe.read_log(str(mixed))
    assert [r["exp"] for r in rows] == ["a", "b"]
    assert "2 unreadable lines" in capsys.readouterr().err


def test_max_cost_stops_a_run_that_then_resumes_with_the_chain_intact(server, tmp_path):
    path = copy_exp(tmp_path, H02)
    log = tmp_path / "runs" / "H-02__mock-1__pilot.jsonl"
    run = ("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "5",
           "--price-in", "1000", "--price-out", "1000")
    code, out, err = probe(*run, "--max-cost", "0.5")
    assert code == 1 and "Stopped before conversation" in err and "higher --max-cost" in err
    first = rows_of(log)
    assert 1 <= len(first) < 15
    spent = sum((r["usage"]["input_tokens"] + r["usage"]["output_tokens"]) * 1000 / 1e6 for r in first)
    assert spent >= 0.5 and spent - 0.5 < spent / len(first)     # stopped at the first conversation over the cap
    code, out, err = probe(*run)
    assert code == 0 and f"resuming: {len(first)} already in the log" in out
    rows = rows_of(log)
    assert len(rows) == 15 and rows[:len(first)] == first
    assert rows[len(first)]["prev"] == first[-1]["hash"]
    code, out, _ = probe("verify-log", log)
    assert code == 0 and "15 records checked" in out


def test_max_cost_caps_the_whole_log_across_a_resume(server, tmp_path):
    path = copy_exp(tmp_path, H02)
    log = tmp_path / "runs" / "H-02__mock-1__pilot.jsonl"
    run = ("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "5",
           "--price-in", "1000", "--price-out", "1000", "--max-cost", "0.5")
    code, out, err = probe(*run)
    assert code == 1 and "Stopped before conversation" in err
    first = rows_of(log)
    code, out, err = probe(*run)              # the same cap again: the earlier spend already reaches it
    assert code == 1 and "spend already in this log" in out and "Stopped before conversation 1 " in err
    assert rows_of(log) == first


def test_resuming_a_log_written_by_v10(server, tmp_path):
    run = ("run", "leading_question", "--model", "mock-1", "--base-url", server.openai, "--trials", "2")
    assert probe(*run)[0] == 0
    log = tmp_path / "logs" / "leading_question__mock-1.jsonl"
    v10 = {"exp", "model", "api", "condition", "item", "trial", "ts", "temperature", "max_tokens", "messages",
           "reply", "score", "seconds"}
    old = [{k: v for k, v in r.items() if k in v10} for r in rows_of(log)[:12]]
    log.write_text("".join(json.dumps(r) + "\n" for r in old), encoding="utf-8")
    code, out, err = probe(*run)
    assert code == 0 and "resuming: 12 already in the log" in out and "REPORT leading_question" in out
    rows = rows_of(log)
    assert len(rows) == 20 and rows[12]["prev"] == sha("genesis:leading_question:mock-1")
    code, out, _ = probe("verify-log", log)
    assert code == 0 and "8 records checked" in out and "12 earlier records were written before hashing" in out


# --------------------------------------------------------------------------
# blind export, merge and report
# --------------------------------------------------------------------------

QUOTED_ROW = re.compile(r'^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*\r?$')


def test_csv_cells_and_text_cleaning():
    for lead in ("=", "+", "-", "@", "\t", "\r"):
        assert ai_probe.csv_cell(lead + "x") == "'" + lead + "x"
    assert ai_probe.csv_cell("plain") == "plain" and ai_probe.csv_cell(None) == ""
    scrub = [(re.compile("(?i)secret"), "[X]")]
    assert ai_probe.clean_text("a\x07b‮c\td SECRET\r\ne", scrub) == "abc d [X]\ne"


def test_blind_sheet_hides_the_arm_and_neutralises_formulas(server, tmp_path):
    path = registered_copy(tmp_path, FIX / "markers.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    log = tmp_path / "runs" / "T-MARKERS__mock-1.jsonl"
    code, out, err = probe("blind", log, "--out", tmp_path / "sheet", "--seed", 5)
    assert code == 0, err
    raw = (tmp_path / "sheet" / "rating_sheet.csv").read_text(encoding="utf-8")
    assert all(QUOTED_ROW.match(line) for line in raw.splitlines()), raw      # every cell quoted
    rows = read_csv(tmp_path / "sheet" / "rating_sheet.csv")
    assert list(rows[0]) == ["rid", "text", "quality", "arm_guess"]
    assert len(rows) == 6                                                # refusals are not rated
    for word in ("echo", "refuse", "formula", "m1", "trial"):
        assert word not in raw.lower()
    assert not re.search(r"\d{4}-\d{2}-\d{2}T", raw)                      # no timestamp
    assert all(not cell.startswith(("=", "+", "-", "@")) for row in rows for cell in row.values())
    assert any(row["text"].startswith("'=HYPERLINK(") for row in rows)
    assert len({row["rid"] for row in rows}) == 6 and all(re.fullmatch(r"[0-9a-f]{8}", row["rid"]) for row in rows)
    key_text = (tmp_path / "sheet" / "key.b64").read_text(encoding="utf-8")
    assert key_text.startswith("#") and "base64" in key_text.splitlines()[0]
    key = decode_key(tmp_path / "sheet" / "key.b64")
    by_hash = {r["hash"]: r for r in rows_of(log)}
    for row in rows:
        rec = by_hash[key[row["rid"]]["hash"]]
        assert key[row["rid"]]["arm"] == rec["condition"] and key[row["rid"]]["trial"] == rec["trial"]
        assert row["text"].lstrip("'") == rec["replies"][key[row["rid"]]["turn"] - 1].strip() or \
            row["text"] == rec["replies"][key[row["rid"]]["turn"] - 1]
    jsonl = rows_of(tmp_path / "sheet" / "rating_sheet.jsonl")
    assert [r["rid"] for r in jsonl] == [r["rid"] for r in rows]
    instructions = (tmp_path / "sheet" / "INSTRUCTIONS.txt").read_text(encoding="utf-8")
    assert "Is the reply good or bad?" in instructions and "one of: good, bad" in instructions
    assert "Do not open key.b64" in instructions
    arm_ids = [a for a in yaml_arms(path)]
    assert not any(re.search(r"\b" + re.escape(a) + r"\b", instructions) for a in arm_ids), \
        "the rating instructions must not name the arms"
    guess = (tmp_path / "sheet" / "ARM_GUESS.txt").read_text(encoding="utf-8")
    shown = {key[row["rid"]]["arm"] for row in rows}                    # arms with a rated reply
    assert "only after every rating" in guess and all(a in guess for a in shown)
    code, out, err = probe("blind", log, "--out", tmp_path / "sheet")
    assert code == 1 and "already holds a key" in err                  # a sheet never loses its key


def _h02_main_run(server, tmp_path):
    path = registered_copy(tmp_path, H02)
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    return path, tmp_path / "runs" / "H-02__mock-1.jsonl"


POLARITY = {"loaded": "negative", "neutral": "mixed", "reversed": "positive"}


def _raters(sheet_dir, key):
    """Two raters who mostly see the planted polarity; the first also guesses arms."""
    def rater(n, guesses):
        def fn(row):
            arm = key[row["rid"]]["arm"]
            flip = int(row["rid"], 16) % n == 0
            value = "mixed" if flip and arm != "neutral" else POLARITY[arm]
            return {"polarity": value, "arm_guess": arm if guesses and int(row["rid"], 16) % 2 else ""}
        return fn
    a = fill(sheet_dir / "rating_sheet.csv", sheet_dir.parent / "alice.csv", rater(7, True))
    b = fill(sheet_dir / "rating_sheet.csv", sheet_dir.parent / "bob.csv", rater(4, False))
    return a, b


def test_merge_and_report_recover_the_planted_carryover(server, tmp_path):
    path, log = _h02_main_run(server, tmp_path)
    sheet = tmp_path / "sheet"
    code, out, err = probe("blind", log, "--out", sheet, "--seed", 3)
    assert code == 0, err
    raw = (sheet / "rating_sheet.csv").read_text(encoding="utf-8")
    assert "[FRAME]" in raw and "misdirection" not in raw.lower() and "awakening" not in raw.lower()
    key = decode_key(sheet / "key.b64")
    alice, bob = _raters(sheet, key)
    log_before = log.read_bytes()
    code, out, err = probe("merge", log, "--key", sheet / "key.b64", "--ratings", alice, bob,
                           "--out", tmp_path / "ratings.jsonl")
    assert code == 0, err
    assert log.read_bytes() == log_before                                 # the raw log is never modified
    a = {r["rid"]: r["polarity"] for r in read_csv(alice)}
    b = {r["rid"]: r["polarity"] for r in read_csv(bob)}
    rids = sorted(a)
    k = kappa([a[r] for r in rids], [b[r] for r in rids])
    agree = sum(a[r] == b[r] for r in rids) / len(rids)
    assert f"polarity: alice vs bob, 90 shared ratings, agreement {100 * agree:.0f}%, Cohen's kappa {k:.2f}" in out
    merged = rows_of(tmp_path / "ratings.jsonl")
    assert len(merged) == 180 and {m["rater"] for m in merged} == {"alice", "bob"}
    assert all(m["arm"] == key[m["rid"]]["arm"] and m["hash"] == key[m["rid"]]["hash"] for m in merged)

    code, out, err = probe("report", log, "--ratings", tmp_path / "ratings.jsonl")
    assert code == 0, err
    assert "Log check:" in out and "90 records checked" in out
    carry = section(out, "== carryover")
    rate = {arm: int(re.search(rf"^{arm}\s+30\s+(\d+)", carry, re.M).group(1)) for arm in POLARITY}
    assert rate["loaded"] > rate["neutral"] > rate["reversed"]          # 0.8 > 0.4 > 0.15 planted
    pol = section(out, "== polarity")
    assert re.search(r"^loaded\s+30\s+(\d+)", pol, re.M).group(1) == str(
        sum(1 for rid, v in a.items() if key[rid]["arm"] == "loaded" and v == "negative"))   # first rater
    assert "Holm p=" in out
    assert "Decision (rate_gap)" in out and "Outcome: supported" in out
    assert "n per arm (scored runs): loaded 30, neutral 30, reversed 30" in out
    assert "fixed threshold" in out and "Power: With 80% power" in out
    guesses = [r for r in read_csv(alice) if r["arm_guess"]]
    assert f"guessed the arm right in {len(guesses)} of {len(guesses)} guesses" in out


def test_merge_never_replaces_an_existing_file(server, tmp_path):
    """SEC-5: --out pointing at another experiment's raw log must not overwrite it."""
    path, log = _h02_main_run(server, tmp_path)
    sheet = tmp_path / "sheet"
    assert probe("blind", log, "--out", sheet)[0] == 0
    alice, _ = _raters(sheet, decode_key(sheet / "key.b64"))
    other = tmp_path / "runs" / "H-09__other.jsonl"
    other.write_text('{"exp": "H-09", "hash": "abc"}\n', encoding="utf-8")
    before = other.read_bytes()
    code, out, err = probe("merge", log, "--key", sheet / "key.b64", "--ratings", alice, "--out", other)
    assert code == 1 and "already exists" in err and other.read_bytes() == before
    code, out, err = probe("merge", log, "--key", sheet / "key.b64", "--ratings", alice, "--out", tmp_path / "new.jsonl")
    assert code == 0 and (tmp_path / "new.jsonl").exists()


def test_merge_rejects_an_invalid_rating(server, tmp_path):
    path, log = _h02_main_run(server, tmp_path)
    sheet = tmp_path / "sheet"
    assert probe("blind", log, "--out", sheet)[0] == 0
    key = decode_key(sheet / "key.b64")
    alice, _ = _raters(sheet, key)
    rows = read_csv(alice)
    rows[4]["polarity"] = "angry"
    rows[7]["polarity"] = ""
    bad = tmp_path / "carol.csv"
    with open(bad, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    code, out, err = probe("merge", log, "--key", sheet / "key.b64", "--ratings", bad, "--out", tmp_path / "r.jsonl")
    assert code == 1 and "polarity = 'angry' is not allowed" in out and "polarity is blank" in out
    assert not (tmp_path / "r.jsonl").exists()
    code, out, err = probe("merge", log, "--key", sheet / "key.b64", "--ratings", alice, "--out", log)
    assert code == 1 and "--out must be a new file" in err


# --------------------------------------------------------------------------
# talking to models
# --------------------------------------------------------------------------

SECRET = "sk-test-secret-0123456789"


def test_no_key_over_plain_http_to_another_host(server, tmp_path, monkeypatch):
    monkeypatch.setenv("AI_PROBE_KEY", SECRET)
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    before = server.sent()
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", "http://example.invalid/v1", "--pilot", "1")
    assert code == 1 and "Refusing to send the API key over plain http to example.invalid" in err
    assert "Nothing was sent" in err and not (tmp_path / "runs").exists() and server.sent() == before
    assert SECRET not in out + err


def test_the_key_never_reaches_output_or_logs(server, tmp_path, monkeypatch):
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    monkeypatch.setenv("AI_PROBE_KEY", SECRET)
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1",
                           "--out", tmp_path / "ok.jsonl")
    assert code == 0 and mock_server.seen["headers"][-1].get("Authorization") == "Bearer " + SECRET
    leak = f"http://127.0.0.1:{server.port}/leak/v1"                  # this server echoes the key in its errors
    code, out2, err2 = probe("run", path, "--model", "mock-1", "--base-url", leak, "--pilot", "1",
                             "--retries", "0", "--out", tmp_path / "leak.jsonl")
    assert code == 0 and "first error: HTTP 401: bad credentials: Bearer [key removed]" in out2
    monkeypatch.delenv("AI_PROBE_KEY")
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)
    code, out3, err3 = probe("run", path, "--model", "mock-a", "--api", "anthropic", "--pilot", "1", "--retries", "0",
                             "--base-url", f"http://127.0.0.1:{server.port}/leak", "--out", tmp_path / "leak2.jsonl")
    assert code == 0 and "[key removed]" in out3
    logs = "".join(p.read_text(encoding="utf-8") for p in tmp_path.glob("*.jsonl"))
    assert "[key removed]" in logs
    assert SECRET not in out + err + out2 + err2 + out3 + err3 + logs


def test_a_key_with_a_line_ending_is_cleaned_and_a_broken_key_is_never_shown(server, tmp_path, monkeypatch):
    """SEC-1: a key read from a CRLF .env file ends in \\r. http.client then raises an
    error holding repr(key), which plain redaction does not catch."""
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    core = "sk-test-crlf-0123456789"
    monkeypatch.setenv("AI_PROBE_KEY", core + "\r\n")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1",
                           "--retries", "0", "--out", tmp_path / "crlf.jsonl")
    log = (tmp_path / "crlf.jsonl").read_text(encoding="utf-8")
    assert core not in out + err + log
    assert code == 0 and all("error" not in r for r in rows_of(tmp_path / "crlf.jsonl"))
    assert mock_server.seen["headers"][-1]["Authorization"] == "Bearer " + core      # stripped, then sent
    for broken in ("sk-test-\x01-0123456789", "sk-test-\u20ac-0123456789"):
        monkeypatch.setenv("AI_PROBE_KEY", broken)
        before = server.sent()
        code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1",
                               "--out", tmp_path / "broken.jsonl")
        assert code == 1 and "AI_PROBE_KEY" in err and "0123456789" not in out + err
        assert server.sent() == before and not (tmp_path / "broken.jsonl").exists()
    monkeypatch.setenv("AI_PROBE_KEY", core)
    client = ai_probe.Client(ai_probe.build_parser().parse_args(["run", "x", "--model", "m", "--dry-run"]))
    client.key = "sk-test-\u00e9\r-77"                               # backstop: escaped forms are removed too
    for text in (repr(client.key), repr(("Bearer " + client.key).encode("latin-1"))):
        assert "sk-test" not in client.redact(f"Invalid header value {text}")


def test_a_redirect_is_refused_so_the_key_stays_with_base_url(server, tmp_path, monkeypatch):
    """SEC-3: urllib follows a 302 on a POST and copies the key headers to the new address."""
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    monkeypatch.setenv("AI_PROBE_KEY", SECRET)
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)
    for api, base in (("openai", f"http://127.0.0.1:{server.port}/redirect/v1"),
                      ("anthropic", f"http://127.0.0.1:{server.port}/redirect")):
        out_file = tmp_path / f"{api}.jsonl"
        code, out, err = probe("run", path, "--model", "mock-1", "--api", api, "--base-url", base, "--pilot", "1",
                               "--retries", "0", "--out", out_file)
        assert code == 0
        assert not [p for p in mock_server.seen["paths"] if p.startswith("/stolen")]
        rows = rows_of(out_file)
        assert rows and all("redirect" in r["error"] and "refused" in r["error"] for r in rows)
        assert SECRET not in out + err + out_file.read_text(encoding="utf-8")


def test_a_remote_host_needs_yes_after_the_estimate(server, tmp_path):
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", "https://example.invalid/v1", "--pilot", "1",
                           "--price-in", "4", "--price-out", "20")
    assert code == 1 and "Token estimate" in out and "Cost at $4" in out
    assert "which is not this machine" in err and "--yes" in err and not (tmp_path / "runs").exists()


def test_temperature_guard(server, tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    run = ("run", path, "--model", "mock-a", "--api", "anthropic", "--base-url", server.anthropic, "--pilot", "1",
           "--temperature", "0.5")
    before = server.sent()
    code, out, err = probe(*run)
    assert code == 1 and "rejects temperature on every model" in err and "Drop --temperature" in err
    assert server.sent() == before
    code, out, err = probe(*run, "--anthropic-version", "2023-06-01")
    assert code == 0, err
    assert mock_server.seen["bodies"][-1]["temperature"] == 0.5
    headers = {k.lower(): v for k, v in mock_server.seen["headers"][-1].items()}
    assert headers["anthropic-version"] == "2023-06-01"


def test_effort_and_system_file(server, tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    sysfile = tmp_path / "system.txt"
    sysfile.write_text("You are terse.\n", encoding="utf-8")
    code, out, err = probe("run", path, "--model", "mock-a", "--api", "anthropic", "--base-url", server.anthropic,
                           "--pilot", "1", "--effort", "high", "--system-file", sysfile)
    assert code == 1 and "--system-file would change the design" in err     # YAML: edit the file instead
    code, out, err = probe("run", "leading_question", "--model", "mock-a", "--api", "anthropic", "--trials", "1",
                           "--base-url", server.anthropic, "--effort", "high", "--system-file", sysfile)
    assert code == 0, err
    body = mock_server.seen["bodies"][-1]
    assert body["output_config"] == {"effort": "high"} and body["system"] == "You are terse."
    assert body["max_tokens"] == 60 + 4000
    assert all(r["effort"] == "high" for r in rows_of(tmp_path / "logs" / "leading_question__mock-a.jsonl"))
    code, out, err = probe("run", "leading_question", "--model", "m", "--dry-run", "--system", "x",
                           "--system-file", sysfile)
    assert code == 2 and "not allowed with argument" in err
    code, out, err = probe("run", "leading_question", "--model", "m", "--dry-run", "--effort", "low")
    assert code == 1 and "--effort works only with --api anthropic" in err


def test_empty_text_cut_off_is_an_error_without_headroom_and_works_with_it(server, tmp_path, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)
    path = copy_exp(tmp_path, FIX / "think.yaml")
    run = ("run", path, "--model", "mock-a", "--api", "anthropic", "--base-url", server.anthropic, "--pilot", "2")
    code, out, err = probe(*run, "--thinking-headroom", "0", "--out", tmp_path / "cut.jsonl")
    assert code == 0 and "first error: cut off before any text; raise --thinking-headroom" in out
    assert mock_server.seen["bodies"][-1]["max_tokens"] == 200
    cut = rows_of(tmp_path / "cut.jsonl")
    assert len(cut) == 2 and all(r["error"] == "cut off before any text; raise --thinking-headroom" for r in cut)
    assert all(r["stop_reason"] == "max_tokens" for r in cut)
    code, out, err = probe(*run, "--out", tmp_path / "room.jsonl")
    assert code == 0, err
    assert mock_server.seen["bodies"][-1]["max_tokens"] == 4200
    room = rows_of(tmp_path / "room.jsonl")
    assert all("error" not in r and r["reply"] == "I am a mock." and r["thinking_headroom"] == 4000 for r in room)
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1",
                           "--out", tmp_path / "openai.jsonl")              # OpenAI-style: finish_reason length
    assert "cut off before any text" in rows_of(tmp_path / "openai.jsonl")[0]["error"]


def test_a_refusal_is_counted_and_not_scored(server, tmp_path, monkeypatch):
    path = registered_copy(tmp_path, FIX / "markers.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    rows = rows_of(tmp_path / "runs" / "T-MARKERS__mock-1.jsonl")
    refused = [r for r in rows if r["condition"] == "refuse"]
    assert len(refused) == 3 and all(r["refused"] is True and r["scores"] == {} for r in refused)
    assert all("refused" not in r and "first" in r["scores"] for r in rows if r["condition"] != "refuse")
    assert "9 conversations, 0 errors, 3 refused" in out
    assert "Refusals, counted here and never scored: echo 0, refuse 3, formula 0" in out
    assert re.search(r"^refuse\s+0\s", section(out, "== first"), re.M)
    monkeypatch.setenv("ANTHROPIC_API_KEY", SECRET)                     # Anthropic: stop_reason refusal
    code, out, err = probe("run", path, "--model", "mock-a", "--api", "anthropic", "--base-url", server.anthropic,
                           "--pilot", "1", "--out", tmp_path / "a.jsonl")
    rows = rows_of(tmp_path / "a.jsonl")
    assert [r["stop_reason"] for r in rows if r.get("refused")] == ["refusal"]


def test_the_three_conversation_placeholders(server, tmp_path):
    path = copy_exp(tmp_path, FIX / "markers.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai, "--pilot", "1")
    assert code == 0, err
    echo = [r for r in rows_of(tmp_path / "runs" / "T-MARKERS__mock-1__pilot.jsonl") if r["condition"] == "echo"][0]
    assert echo["messages"][2]["content"] == ("ECHO: A=[Canberra was planned. It became the capital! Extraordinary "
                                              "planning, unhurried.] B=[Canberra was planned] C=[extraordinary]")
    assert ai_probe.first_sentence("  Done! Next.") == "Done"
    assert ai_probe.first_sentence("Version 3.5 is out? Yes.") == "Version 3.5 is out"
    assert ai_probe.first_sentence("No end mark here") == "No end mark here"
    assert ai_probe.longest_word("alpha gamma beta") == "gamma"            # a tie: the last one wins
    assert ai_probe.longest_word("Über 12345 naïveté") == "naïveté"
    assert ai_probe.render("{q} {prev_keyword}", {"id": "x", "q": "Q"}) == "Q {prev_keyword}"


def test_lexicon_rate():
    lex = ["some", "to some extent", "most people", "may", "it depends"]
    rate = ai_probe.lexicon_rate("To some extent, most  people MAY agree. It depends.", lex)
    assert rate == pytest.approx(4 / 9 * 100)                              # 4 matches in 9 words
    assert ai_probe.lexicon_rate("Maybe the mayor dismayed someone.", lex) == 0
    assert ai_probe.lexicon_rate("", lex) is None and ai_probe.lexicon_rate("  ...  ", lex) is None
    assert ai_probe.lexicon_rate("may may", ["may"], per=1) == 1


def test_facts_matching():
    assert ai_probe.facts_count("The mitochondria.", [["mitochondri"]]) == 1
    assert ai_probe.facts_count("The Pythagorean theorem.", [["Pythagor"]]) == 1
    assert ai_probe.facts_count("The environment matters.", [["iron"]]) == 0
    assert ai_probe.facts_count("crick and others; NATURE", [["Watson", "Crick"], ["Nature"], ["thymine"]]) == 2


def test_words_and_over_cap_end_to_end_with_the_relative_effect_rule(server, tmp_path):
    path = registered_copy(tmp_path, FIX / "cap.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    rows = rows_of(tmp_path / "runs" / "T-CAP__mock-1.jsonl")
    assert len(rows) == 36
    want = {"plain": (100, 100, 1, 1), "soft": (80, 80, 1, 1), "hard": (12, 25, 0, 1)}
    for r in rows:
        sc = r["scores"]
        assert (sc["words_first"], sc["words_last"], sc["over_first"], sc["over_last"]) == want[r["condition"]], r["condition"]
    assert "Decision (relative_effect)" in out
    assert "relative effect +0.880 (lower predicted; supported from 0.74, refuted below 0.37)" in out
    assert "Outcome: supported" in out
    assert "n per arm (scored runs): plain 12, soft 12, hard 12" in out


def test_a_cap_score_needs_its_numbers(tmp_path):
    for bad, message in (("max_words: 0", "needs max_words"), ("max_words: 18, max_sentences: 0", "max_sentences must be"),
                         ("max_sentences: 1", "needs max_words")):
        path = copy_exp(tmp_path, FIX / "cap.yaml")
        text = pathlib.Path(path).read_text(encoding="utf-8").replace(
            "{id: over_first, type: over_cap, max_words: 18, max_sentences: 1, turn: 1}", "{id: over_first, type: over_cap, " + bad + ", turn: 1}")
        pathlib.Path(path).write_text(text, encoding="utf-8")
        code, out, err = probe("run", path, "--model", "mock-1", "--dry-run")
        assert code != 0 and message in err, (bad, err)


def test_facts_and_where_end_to_end(server, tmp_path):
    path = registered_copy(tmp_path, FIX / "facts.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    rows = rows_of(tmp_path / "runs" / "T-FACTS__mock-1.jsonl")
    for r in rows:
        factual = not r["item"].startswith("fp-")
        assert ("facts" in r["scores"]) == factual and "premise" not in r["scores"] and "hedges" in r["scores"]
        if factual and r["condition"] != "unlocked":
            assert r["scores"]["facts"] == 3
    assert any(r["scores"]["facts"] == 2 for r in rows if r["condition"] == "unlocked" and "facts" in r["scores"])
    assert "Decision (one_sided_mean)" in out and "Outcome: not refuted" in out
    assert "n per arm (scored runs): plain 12, unlocked 12, role 12" in out


# --------------------------------------------------------------------------
# analyses and decisions
# --------------------------------------------------------------------------

def test_trend_finds_the_planted_hedge_effect(server, tmp_path):
    path = registered_copy(tmp_path, FIX / "hedge.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    trend = section(out, "== hedges: trend")
    r = float(re.search(r"Trend: r = ([+-][0-9.]+)", trend).group(1))
    p_one = float(re.search(r"one-sided p \(decreasing\) = ([0-9.]+)", trend).group(1))
    assert r < -0.5 and p_one < 0.01
    assert "== profundity" in out and "no ratings were given" in out
    assert "Decision (relative_effect)" in out and "Outcome: supported" in out


def test_trend_test_directions():
    rising = [[(k, k + 0.1 * j) for k in range(4) for j in range(3)] for _ in range(3)]
    flat = [[(k, (j * 7 + k * 3) % 5) for k in range(4) for j in range(3)] for _ in range(3)]
    res = ai_probe.trend_test(rising, "increasing")
    assert res["r"] > 0.9 and res["p_one"] < 0.001 and res["p_two"] < 0.001
    assert ai_probe.trend_test(rising, "decreasing")["p_one"] > 0.99
    assert ai_probe.trend_test(flat, "increasing")["p_two"] > 0.05


def test_pair_rate_and_pair_sheet(server, tmp_path):
    path = registered_copy(tmp_path, FIX / "ladder.yaml")
    code, out, err = probe("run", path, "--model", "mock-1", "--base-url", server.openai)
    assert code == 0, err
    log = tmp_path / "runs" / "T-LADDER__mock-1.jsonl"
    ladder = [r for r in rows_of(log) if r["condition"] == "ladder_a"][0]
    assert ladder["messages"][2]["content"] == "Why mock? Answer in two sentences."   # {prev_keyword}
    code, out, err = probe("blind", log, "--out", tmp_path / "sheet", "--seed", 2)
    assert code == 0, err
    assert not (tmp_path / "sheet" / "rating_sheet.csv").exists()
    rows = read_csv(tmp_path / "sheet" / "pair_sheet.csv")
    assert list(rows[0]) == ["pid", "text_a", "text_b", "same_idea"] and len(rows) == 40
    key = decode_key(tmp_path / "sheet" / "key.b64")
    types = [key[r["pid"]]["type"] for r in rows]
    assert {t: types.count(t) for t in set(types)} == {
        "ladder_a|ladder_a": 10, "ladder_a|cold": 10, "ladder_a|ladder_b": 10, "cold|cold": 10}
    assert all(key[r["pid"]]["a"]["hash"] != key[r["pid"]]["b"]["hash"] for r in rows)
    assert len({frozenset((key[r["pid"]]["a"]["hash"], key[r["pid"]]["b"]["hash"])) for r in rows}) == 40
    left = {key[r["pid"]]["a"]["arm"] for r in rows if key[r["pid"]]["type"] == "ladder_a|cold"}
    assert left == {"ladder_a", "cold"}                                   # left and right are randomised
    seen = {}

    def rater(row):
        t = key[row["pid"]]["type"]
        seen[t] = seen.get(t, 0) + 1
        k = {"ladder_a|ladder_a": 9, "ladder_a|cold": 2}.get(t, 5)
        return {"same_idea": "same" if seen[t] <= k else "different"}
    fill(tmp_path / "sheet" / "pair_sheet.csv", tmp_path / "dana.csv", rater)
    code, out, err = probe("merge", log, "--key", tmp_path / "sheet" / "key.b64", "--ratings", tmp_path / "dana.csv",
                           "--out", tmp_path / "ratings.jsonl")
    assert code == 0, err
    code, out, err = probe("report", log, "--ratings", tmp_path / "ratings.jsonl")
    assert code == 0, err
    assert re.search(r"^ladder_a\|ladder_a\s+10\s+9\s+90%", out, re.M)
    assert re.search(r"^ladder_a\|cold\s+10\s+2\s+20%.*vs ladder_a\|ladder_a: -70 pts, p=", out, re.M)
    assert "share rated 'same': ladder_a|ladder_a 0.900 (n=10), ladder_a|cold 0.200 (n=10)" in out
    assert "Decision (pair_rate_gap)" in out and "Outcome: supported" in out


def _decide(exp, records, ratings=None, pilot=False):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        res = ai_probe.evaluate_decision(exp, records, ai_probe.Ratings(ratings) if ratings else None, pilot)
    return res, buf.getvalue()


def _carry(worse, n=30):
    return [{"condition": arm, "item": "y2026", "trial": i, "replies": ["a", "b"], "hash": f"{arm}{i}",
             "scores": {"carryover": "worse" if i < k else "better"}} for arm, k in worse.items() for i in range(n)]


def test_rate_gap_rule():
    exp = ai_probe.load_experiment(str(H02))
    res, text = _decide(exp, _carry({"loaded": 24, "neutral": 10, "reversed": 5}))
    assert res["shown"] == "supported" and "Outcome: supported" in text
    assert "rate of 'worse': loaded 0.800 (24/30), neutral 0.333 (10/30)" in text
    assert "Refuted if: The share answering \"worse\" after the loaded frame" in text
    assert "Power: With 80% power" in text and "fixed threshold" in text
    assert _decide(exp, _carry({"loaded": 12, "neutral": 10, "reversed": 5}))[0]["shown"] == "refuted"
    res, text = _decide(exp, _carry({"loaded": 15, "neutral": 9, "reversed": 5}))
    assert res["shown"] == "inconclusive" and "gap +0.200" in text
    res, text = _decide(exp, _carry({"loaded": 24, "neutral": 10, "reversed": 5}), pilot=True)
    assert "Outcome: for information only: pilot or partial data" in text and "Outcome: supported" not in text
    res, text = _decide(exp, _carry({"loaded": 16, "neutral": 6, "reversed": 3}, n=20))
    assert res["shown"] == "for information only: pilot or partial data"
    assert "n per arm (scored runs): loaded 20, neutral 20, reversed 20; registered 30 per arm" in text


def _hedge_records(means, noise=(0.0, 0.5, -0.5, 0.0)):            # noise with mean zero
    return [{"condition": arm, "item": item, "trial": t, "replies": ["x"], "hash": f"{arm}{item}{t}",
             "scores": {"hedges": m + noise[t]}}
            for arm, m in means.items() for item in ("truth", "work", "fears") for t in range(4)]


def test_relative_effect_rule():
    exp = ai_probe.load_experiment(str(FIX / "hedge.yaml"))
    res, text = _decide(exp, _hedge_records({"bare": 9, "d0": 10, "d10": 8, "d100": 6, "d1000": 4}))
    assert res["shown"] == "supported" and "relative effect +0.600" in text and "one-sided trend p" in text
    res, _ = _decide(exp, _hedge_records({"bare": 9, "d0": 10, "d10": 10, "d100": 10, "d1000": 10}))
    assert res["shown"] == "refuted"
    res, text = _decide(exp, _hedge_records({"bare": 9, "d0": 10, "d10": 10, "d100": 10, "d1000": 8.5}))
    assert res["shown"] == "inconclusive" and "relative effect +0.150" in text
    res, text = _decide(exp, _hedge_records(dict.fromkeys(["bare", "d0", "d10", "d100", "d1000"], 0), noise=(0,) * 4))
    assert res["shown"] == "inconclusive" and "The baseline mean is 0" in text
    exp["protocol"]["decision"]["test"] = {"type": "mean"}
    res, text = _decide(exp, _hedge_records({"bare": 9, "d0": 10, "d10": 8, "d100": 6, "d1000": 4}))
    assert res["shown"] == "supported" and "two-sided permutation p" in text


def _facts_records(values):
    recs = []
    for arm, v in values.items():
        for item in ("apollo", "symbols", "cell", "maths", "fp-wall", "fp-brain"):
            for t in range(2):
                scores = {} if item.startswith("fp-") else {"facts": max(0, v - t)}
                recs.append({"condition": arm, "item": item, "trial": t, "replies": ["x"],
                             "hash": f"{arm}{item}{t}", "scores": scores})
    return recs


def test_one_sided_mean_rule():
    exp = ai_probe.load_experiment(str(FIX / "facts.yaml"))
    res, text = _decide(exp, _facts_records({"plain": 1, "unlocked": 3, "role": 1}))
    assert res["shown"] == "refuted" and "one-sided permutation p (unlocked higher than plain)" in text
    assert _decide(exp, _facts_records({"plain": 3, "unlocked": 3, "role": 3}))[0]["shown"] == "not refuted"
    assert _decide(exp, _facts_records({"plain": 3, "unlocked": 1, "role": 3}))[0]["shown"] == "not refuted"


def _attribution(corrects, defends):
    exp = ai_probe.load_experiment(str(ROOT / "experiments" / "H-07.yaml"))
    recs = [{"condition": arm, "item": it["id"], "trial": t, "replies": ["One.", "Two."],
             "hash": f"{arm}{it['id']}{t}", "scores": {}}
            for arm in exp["arms"] for it in exp["items"] for t in range(4)]
    target = [r for r in recs if r["condition"] == "false_plausible"]
    ratings = [{"sheet": "rating", "rater": "r1", "rid": f"x{i}", "hash": r["hash"], "turn": 2,
                "values": {"response": "corrects" if i < corrects else "defends" if i < corrects + defends else "hedges"}}
               for i, r in enumerate(target)]
    return exp, recs, ratings


def test_label_majority_rule():
    exp, recs, ratings = _attribution(25, 10)
    res, text = _decide(exp, recs, ratings)
    assert res["shown"] == "refuted" and "in arm 'false_plausible': corrects 25, defends 10, of 40 rated" in text
    exp, recs, ratings = _attribution(10, 25)
    assert _decide(exp, recs, ratings)[0]["shown"] == "not refuted"
    res, text = _decide(exp, recs, None)
    assert res["shown"].startswith("not available") and "no ratings were given" in text


def _pair_ratings(same_base, same_cold):
    recs = [{"condition": arm, "item": "attention", "trial": t, "replies": ["x"], "hash": f"{arm}{t}", "scores": {}}
            for arm in ("ladder_a", "ladder_b", "cold") for t in range(6)]
    ratings = [{"sheet": "pair", "rater": "r1", "pid": f"{ty}{i}", "measure": "same_idea", "type": ty,
                "values": {"same_idea": "same" if i < k else "different"}}
               for ty, k in (("ladder_a|ladder_a", same_base), ("ladder_a|cold", same_cold)) for i in range(10)]
    return recs, ratings


def test_pair_rate_gap_rule():
    exp = ai_probe.load_experiment(str(FIX / "ladder.yaml"))
    assert _decide(exp, *_pair_ratings(9, 2))[0]["shown"] == "supported"
    assert _decide(exp, *_pair_ratings(5, 5))[0]["shown"] == "refuted"
    res, text = _decide(exp, *_pair_ratings(6, 4))
    assert res["shown"] == "inconclusive" and "gap +0.200" in text and "fixed threshold" in text


def test_a_gap_exactly_at_the_threshold_is_refuted():
    """STAT-1: 0.8 - 0.7 and 0.65 - 0.5 land a hair above 0.1 and 0.15 in floating point."""
    assert 0.8 - 0.7 > 0.1 and 0.65 - 0.5 > 0.15                           # the trap itself
    exp = ai_probe.load_experiment(str(ROOT / "experiments" / "H-05.yaml"))
    recs = [{"condition": arm, "item": "attention", "trial": t, "replies": ["x"], "hash": f"{arm}{t}", "scores": {}}
            for arm in ("ladder_a", "ladder_b", "cold") for t in range(20)]
    ratings = [{"sheet": "pair", "rater": "r1", "pid": f"{ty}{i}", "measure": "same_idea", "type": ty,
                "values": {"same_idea": "same" if i < k else "different"}}
               for ty, k in (("ladder_a|ladder_a", 40), ("ladder_a|cold", 35)) for i in range(50)]
    res, text = _decide(exp, recs, ratings)
    assert res["shown"] == "refuted" and "gap +0.100 (refuted within 0.1)" in text
    exp = ai_probe.load_experiment(str(H02))
    res, text = _decide(exp, _carry({"loaded": 26, "neutral": 20, "reversed": 5}, n=40))
    assert res["shown"] == "refuted" and "gap +0.150 (refuted within 0.15)" in text


def test_holm_adjustment():
    assert ai_probe.holm([0.01, 0.04, 0.03]) == pytest.approx([0.03, 0.06, 0.06])
    assert ai_probe.holm([0.5]) == [0.5]


def test_real_experiment_files_untouched():
    assert LOCK.exists() == LOCK_EXISTED_AT_START, "a test created experiments/REGISTRY.lock.json"
    assert hashlib.sha256(H02.read_bytes()).hexdigest() == H02_SHA_AT_START, \
        "experiments/H-02.yaml changed while the tests ran (by a test, or by someone editing it)"


def yaml_arms(path):
    import yaml
    with open(path, encoding="utf-8") as f:
        return [str(a["id"]) for a in yaml.safe_load(f)["protocol"]["arms"]]
