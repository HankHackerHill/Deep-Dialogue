"use strict";
// R-07b. recordProviderFault() clears the request token and the pending turn, and only then builds
// the error object. If building it throws, the engine is left in DISPATCHING_LLM with no token:
// the real reply and a correct fault report are both refused, and the typed text is gone.
// Usage: node r07b_fault_clears_before_throw.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: false };
const show = (label, e) => console.log(`${label.padEnd(34)} phase=${e.getState().phase} token=${e._inflightToken} pending=${JSON.stringify(e._pendingTurn)} unsent=${JSON.stringify(e.getState().unsentUserText)} lastError=${JSON.stringify(e.getState().lastError)}`);

for (const [name, code] of [["an object with no prototype", Object.create(null)], ["an object whose toString throws", { toString() { throw new Error("boom"); } }]]) {
  console.log(`--- error code is ${name} ---`);
  const e = new E.DialecticEngine({ protocols: [P] });
  e.selectProtocol("sample"); e.beginSession();
  const req = e.prepareOutboundPayload({ model: "m", userText: "the text I typed" });
  let notified = 0; e.subscribe(() => { notified += 1; });
  show("request out", e);
  const attempt = (label, fn) => { let out = "ok"; try { fn(); } catch (err) { out = err.constructor.name + ": " + err.message; } console.log(`${label.padEnd(34)} -> ${out}`); };
  attempt("recordProviderFault(token, code)", () => e.recordProviderFault(req.requestToken, code, "failed"));
  show("after the throw", e);
  console.log("subscribers notified:", notified);
  attempt("recordProviderFault(token, 'X')", () => e.recordProviderFault(req.requestToken, "X", "failed"));
  attempt("ingestAssistantReply(token, text)", () => e.ingestAssistantReply(req.requestToken, "the real reply"));
  attempt("sealSession()", () => e.sealSession());
  attempt("cancelInflight()", () => e.cancelInflight());
  show("after cancelInflight", e);
}
