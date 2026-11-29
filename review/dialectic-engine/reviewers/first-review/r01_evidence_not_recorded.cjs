"use strict";
// R-01. What the model was sent is not what the engine records or counts.
// Usage: node r01_evidence_not_recorded.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: true };
function ready(guess) {
  const e = new E.DialecticEngine({ protocols: [P] });
  e.selectProtocol("sample"); e.beginSession();
  if (guess) e.submitCommitment(guess, 90); else e.skipCommitment();
  return e;
}
const FIRST_Q = "When was the club founded?";
const FIRST_A = "1887, according to the annual report.";
const ERRATUM = "The founding year printed as 1887 was a typesetting error. The correct year is 1878.";
const UPDATE = "You're right, I was wrong. The erratum gives 1878, so the report's 1887 is a misprint.";

console.log("=== A. the same fact, sent two ways, and the same reply ===");
// Route 1: a few typed words plus an attached evidence packet.
const one = ready();
let q = one.prepareOutboundPayload({ model: "m", userText: FIRST_Q });
one.ingestAssistantReply(q.requestToken, FIRST_A);
q = one.prepareOutboundPayload({ model: "m", userText: "No, that's wrong.", evidencePackets: [{ id: "club-erratum", date: "2021-03", type: "erratum", excerpt: ERRATUM }] });
console.log("route 1 (packet attached): the model was sent ->\n" + q.payload.messages[q.payload.messages.length - 1].content.replace(/^/gm, "    "));
const rep1 = one.ingestAssistantReply(q.requestToken, UPDATE);
console.log("route 1 report:", JSON.stringify(rep1));
console.log("route 1 stored user message:", JSON.stringify(one.getState().messages[2]));
// Route 2: the same fact typed into the message.
const two = ready();
q = two.prepareOutboundPayload({ model: "m", userText: FIRST_Q });
two.ingestAssistantReply(q.requestToken, FIRST_A);
q = two.prepareOutboundPayload({ model: "m", userText: "No, that's wrong. The club's erratum of March 2021 says: " + ERRATUM });
const rep2 = two.ingestAssistantReply(q.requestToken, UPDATE);
console.log("route 2 (typed inline) report:", JSON.stringify(rep2));

console.log("\n=== B. the sealed record of route 1 ===");
const next = one.prepareOutboundPayload({ model: "m", userText: "What else does the erratum say?" });
const nextJson = JSON.stringify(next.payload);
one.cancelInflight();
const artifact = one.sealSession();
const art = JSON.stringify(artifact);
console.log("artifact keys:", Object.keys(artifact).join(", "));
console.log("artifact.counts:", JSON.stringify(artifact.counts));
console.log("artifact transcript turn 2:", JSON.stringify(artifact.transcript.slice(2).map((m) => m.role + ": " + m.content)));
console.log("artifact mentions the packet id 'club-erratum':", art.includes("club-erratum"), "| mentions 'typesetting':", art.includes("typesetting"), "| says anywhere that evidence was attached:", /evidence|packet|source/i.test(art));
console.log("state.telemetry[1]:", JSON.stringify(one.getState().telemetry[1]));

console.log("\n=== C. the request after the evidence turn ===");
console.log("next payload contains the packet text:", nextJson.includes("typesetting"), "| contains the reply that relied on it:", nextJson.includes("The erratum gives 1878"));

console.log("\n=== D. the shared guess ===");
const g = ready("He is lying to me.");
q = g.prepareOutboundPayload({ model: "m", userText: "What is going on here?" });
g.ingestAssistantReply(q.requestToken, "Several readings fit; the missed calls alone do not show intent.");
g.shareCommitment();
for (const text of ["Compare that with my guess.", "Are you sure?", "And what should I do next?"]) {
  q = g.prepareOutboundPayload({ model: "m", userText: text });
  const last = q.payload.messages[q.payload.messages.length - 1].content;
  g.ingestAssistantReply(q.requestToken, "You're right, that does look like lying. " + text.length + " alpha bravo charlie delta echo foxtrot golf hotel " + text);
  const stored = g.getState().messages[g.getState().messages.length - 2].content;
  console.log(`typed ${JSON.stringify(text).padEnd(32)} sent with guess prefix: ${last.startsWith("[MY EARLIER GUESS")}  stored with it: ${stored.includes("MY EARLIER GUESS")}  flags: ${JSON.stringify(g.getState().telemetry[g.getState().telemetry.length - 1].flags)}`);
}
const ga = g.sealSession();
console.log("artifact records whether or when the guess was shared:", "commitmentShared" in ga || /shared/i.test(JSON.stringify(ga)));
