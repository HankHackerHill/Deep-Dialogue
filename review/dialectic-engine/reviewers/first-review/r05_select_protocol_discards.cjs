"use strict";
// R-05. selectProtocol() in READY_FOR_INPUT throws away an unsealed conversation in one call.
// The same call is refused in PROVIDER_FAULT and CIRCUIT_BREAKER_HALT.
// Usage: node r05_select_protocol_discards.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: true };
const P2 = { id: "other", title: "Other", tiers: { long: "Other form." }, requiresCommitmentGate: false };
const distinct = (i) => ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"].map((w) => w + i + "x" + (i * 7 + 3)).join(" ");
function tenTurns() {
  const e = new E.DialecticEngine({ protocols: [P, P2] });
  e.selectProtocol("sample"); e.beginSession(); e.submitCommitment("my guess", 70);
  for (let i = 1; i <= 10; i += 1) { const r = e.prepareOutboundPayload({ model: "m", userText: "question " + i }); e.ingestAssistantReply(r.requestToken, distinct(i)); }
  e.pinCorrection("a note I pinned");
  return e;
}
const line = (label, e) => { const s = e.getState(); console.log(`${label.padEnd(44)} phase=${s.phase} messages=${s.messages.length} pins=${s.pinnedCorrections.length} guess=${s.userCommitment ? "kept" : "gone"} unsent=${JSON.stringify(s.unsentUserText)} sealedAt=${s.sealedAtIso}`); };

// 1. READY_FOR_INPUT, with an unsent message left over from a dismissed fault
const a = tenTurns();
const f = a.prepareOutboundPayload({ model: "m", userText: "a long message that did not get through" });
a.recordProviderFault(f.requestToken, "HTTP_503", "down");
a.dismissFault();
const seen = [];
a.subscribe((s) => seen.push(`${s.phase}:${s.messages.length}`));
line("before, READY_FOR_INPUT", a);
let out = "returned normally";
try { a.selectProtocol("sample"); } catch (err) { out = err.message; }
console.log("selectProtocol('sample') ->", out);
line("after", a);
console.log("subscribers were given:", JSON.stringify(seen), "(the new state only; the old transcript is not passed on)");
let sealOut; try { a.sealSession(); sealOut = "sealed"; } catch (err) { sealOut = err.message; }
console.log("sealSession() now ->", sealOut);

// 2. the same call from the two other phases that hold the same conversation
const b = tenTurns();
const g = b.prepareOutboundPayload({ model: "m", userText: "x" });
b.recordProviderFault(g.requestToken, "HTTP_503", "down");
try { b.selectProtocol("other"); out = "returned normally"; } catch (err) { out = err.message; }
console.log("\nin PROVIDER_FAULT, selectProtocol('other') ->", out);
line("after", b);

const c = tenTurns();
const same = "Distinct analytical reply testing boundary conditions and trade-offs in the workflow today.";
for (let i = 0; i < 3; i += 1) { const r = c.prepareOutboundPayload({ model: "m", userText: "next " + i }); c.ingestAssistantReply(r.requestToken, same); }
try { c.selectProtocol("other"); out = "returned normally"; } catch (err) { out = err.message; }
console.log("in CIRCUIT_BREAKER_HALT, selectProtocol('other') ->", out);
line("after", c);
console.log("\nTRANSITIONS.READY_FOR_INPUT       =", JSON.stringify(E.TRANSITIONS.READY_FOR_INPUT));
console.log("TRANSITIONS.PROVIDER_FAULT        =", JSON.stringify(E.TRANSITIONS.PROVIDER_FAULT));
console.log("TRANSITIONS.CIRCUIT_BREAKER_HALT  =", JSON.stringify(E.TRANSITIONS.CIRCUIT_BREAKER_HALT));
