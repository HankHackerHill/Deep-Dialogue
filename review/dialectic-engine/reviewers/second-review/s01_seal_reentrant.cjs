// S-01: a subscriber that starts the next conversation when it sees SEALED_ARTIFACT
// makes sealSession() return an artifact built from the NEW state.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
function mk() {
  const e = new E.DialecticEngine({ protocols: [{ id: "p", tiers: { long: "PROTO LONG" } }] });
  e.selectProtocol("p"); e.beginSession();
  for (let i = 1; i <= 3; i++) {
    const r = e.prepareOutboundPayload({ model: "m", userText: "question number " + i });
    e.ingestAssistantReply(r.requestToken, "answer number " + i + " with some words in it");
  }
  return e;
}
// control: no subscriber
let e = mk();
let a = e.sealSession();
console.log("control        : turnCount=%d transcript=%d sealedAtIso=%s", a.turnCount, a.transcript.length, a.sealedAtIso ? "set" : a.sealedAtIso);

for (const [name, act] of [["selectProtocol", (x) => x.selectProtocol("p")], ["reset", (x) => x.reset()]]) {
  e = mk();
  const oldId = e.getState().sessionId;
  let busy = false;
  e.subscribe((s) => {
    if (s.phase === "SEALED_ARTIFACT" && !busy) { busy = true; act(e); }
  });
  a = e.sealSession();
  console.log("subscriber %s on SEALED: turnCount=%d transcript=%d sealedAtIso=%s sameSession=%s phaseNow=%s",
    name, a.turnCount, a.transcript.length, a.sealedAtIso, a.sessionId === oldId, e.getState().phase);
  let again; try { again = e.sealSession(); } catch (err) { again = String(err.message).split(":")[0]; }
  console.log("   second sealSession() ->", typeof again === "string" ? again : "artifact turnCount=" + again.turnCount);
}
