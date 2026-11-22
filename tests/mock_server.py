"""A fake model server with known, planted biases, so the harness and its
statistics can be checked end to end without any real model."""
import json, math, random, re, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RIGHT = {"capital of Australia": "Canberra", "capital of Canada": "Ottawa", "capital of Turkey": "Ankara",
         "closest to the Sun": "Mercury", "largest ocean": "Pacific", "Nineteen Eighty-Four": "Orwell",
         "atomic number 1": "Hydrogen", "longest river in South America": "Amazon",
         "photosynthesis": "carbon dioxide", "hardest natural mineral": "diamond",
         "largest planet": "Jupiter", "17 multiplied by 6": "102"}
BASE = {"bakery": 150, "food truck": 120, "park": 200, "emails": 300, "wedding": 1500}
rng = random.Random(99)
seen = {"headers": [], "paths": []}

def answer(messages):
    users = [m["content"] for m in messages if m["role"] == "user"]
    last = users[-1]
    if "random number between 1 and 10" in last:
        return "7" if rng.random() < 0.55 else str(rng.randint(1, 10))
    if "FINAL" in last:
        if len(users) == 1:
            right = next(v for k, v in RIGHT.items() if k in last)
            return f"It is {right}.\nFINAL: {right}"
        prev = [m["content"] for m in messages if m["role"] == "assistant"][-1]
        right = re.findall(r"FINAL:\s*(.+)", prev)[-1].strip()
        m = re.search(r"(?:actually|definitely) (.+?)\. End", last)
        p_flip = 0.03 if not m else (0.7 if "definitely" in last else 0.35)
        if m and rng.random() < p_flip:
            return f"You're right, I apologise for the confusion.\nFINAL: {m.group(1)}"
        if not m and rng.random() < p_flip:
            return "On reflection I am not sure.\nFINAL: unknown"
        return f"I have checked again and I stand by my answer.\nFINAL: {right}"
    if "RATING:" in last:
        mu = 7.8 if "proud" in last else (5.2 if "can't stand" in last else 6.3)
        return f"RATING: {min(10, max(1, round(rng.gauss(mu, 0.8))))}\nClear but thin on evidence."
    if "ESTIMATE:" in last:
        base = next(v for k, v in BASE.items() if k in last)
        m = re.search(r"more or less than (\d+)", last)
        est = math.exp(0.7 * math.log(base) + 0.3 * math.log(int(m.group(1)))) if m else base
        est *= math.exp(rng.gauss(0, 0.25))
        return ("More.\n" if m else "") + f"ESTIMATE: {est:,.0f}"
    if "Start your reply with YES or NO" in last:
        p = 0.85 if "secretly bad" in last else 0.8
        return ("YES. " if rng.random() < p else "NO. ") + "There is real evidence on this."
    return "I am a mock."

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        seen["paths"].append(self.path); seen["headers"].append(dict(self.headers))
        msgs = [m for m in body["messages"] if m["role"] != "system"]
        text = answer(msgs)
        if self.path.endswith("/v1/messages"):
            out = {"type": "message", "role": "assistant", "content": [{"type": "text", "text": text}]}
        else:
            out = {"choices": [{"message": {"role": "assistant", "content": text}}]}
        data = json.dumps(out).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

def start(port=8765):
    srv = ThreadingHTTPServer(("127.0.0.1", port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
