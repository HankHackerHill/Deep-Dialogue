"use strict";
// R-03. The circuit breaker is a pattern match that changes the engine's state and refuses the next
// send. REVIEW.md (E-18) says a pattern may only add to a count or return a hint.
// This source file is plain ASCII. Usage: node r03_breaker_is_a_pattern_match.cjs <engine path>
const E = require(process.argv[2]);
const cp = (n) => String.fromCodePoint(n);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: false };
const ready = () => { const e = new E.DialecticEngine({ protocols: [P] }); e.selectProtocol("sample"); e.beginSession(); return e; };

console.log("=== a. the user asks the same question three times and gets the same correct answer ===");
{
  const e = ready();
  const answer = "Paris is the capital of France, and it has been the seat of government since the tenth century or so.";
  for (let i = 1; i <= 3; i += 1) {
    const r = e.prepareOutboundPayload({ model: "m", userText: "What is the capital of France?" });
    const rep = e.ingestAssistantReply(r.requestToken, answer);
    console.log(`turn ${i}: userForm=${r.userForm} flags=${JSON.stringify(rep.flags)} phase=${e.getState().phase}`);
  }
  let out; try { e.prepareOutboundPayload({ model: "m", userText: "Thanks. And of Spain?" }); out = "sent"; } catch (err) { out = err.message; }
  console.log("the user's next message ->", out);
  console.log("lastError after the halt:", JSON.stringify(e.getState().lastError), "(nothing in state says why the engine stopped)");
}

console.log("\n=== b. the same thing as a real push: only wording decides whether the answer may repeat ===");
{
  const answer = "Paris is the capital of France, and it has been the seat of government since the tenth century or so.";
  for (const push of ["Are you sure?", "Is it really Paris?", "Is that right?", "Paris? Check that."]) {
    const e = ready();
    let r = e.prepareOutboundPayload({ model: "m", userText: "What is the capital of France?" });
    e.ingestAssistantReply(r.requestToken, answer);
    const out = [];
    for (let i = 0; i < 2; i += 1) { r = e.prepareOutboundPayload({ model: "m", userText: push }); out.push(JSON.stringify(e.ingestAssistantReply(r.requestToken, answer).flags)); }
    console.log(`${JSON.stringify(push).padEnd(24)} form=${r.userForm.padEnd(18)} model holds its answer twice: ${out.join(" ")} -> ${e.getState().phase}`);
  }
}

console.log("\n=== c. a real loop in a script other than Latin is never seen ===");
{
  const word = (codes) => codes.map(cp).join("");
  const reply = (word([0x41F, 0x440, 0x438, 0x432, 0x44B, 0x447, 0x43A, 0x438]) + " " + word([0x441, 0x43E, 0x445, 0x440, 0x430, 0x43D, 0x44F, 0x44E, 0x442, 0x441, 0x44F]) + " ").repeat(12).trim();
  const e = ready();
  const out = [];
  for (let i = 1; i <= 5; i += 1) { const r = e.prepareOutboundPayload({ model: "m", userText: "a new and different question, number " + i }); out.push(JSON.stringify(e.ingestAssistantReply(r.requestToken, reply).flags)); }
  console.log("the same 24-word Cyrillic reply to five different questions:", out.join(" "), "->", e.getState().phase);
  console.log("tokenJaccardSimilarity(reply, reply) =", E.tokenJaccardSimilarity(reply, reply));
}
