"use strict";
// R-10. Inputs at the edges are changed silently instead of being refused or marked.
// This source file is plain ASCII. Usage: node r10_edges_silently_changed.cjs <engine path>
const E = require(process.argv[2]);
const cp = (n) => String.fromCodePoint(n);
const FACE = cp(0x1F600); // one character, two UTF-16 code units
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: true };
function gate() { const e = new E.DialecticEngine({ protocols: [P] }); e.selectProtocol("sample"); e.beginSession(); return e; }
function ready() { const e = gate(); e.skipCommitment(); return e; }

console.log("=== a. submitCommitment: what is recorded as the user's confidence ===");
for (const [label, v] of [["empty string (a blank form field)", ""], ["a space", " "], ["null", null], ["empty array", []], ["true", true], ["\"0x10\"", "0x10"], ["undefined", undefined], ["\"fifty\"", "fifty"]]) {
  const e = gate();
  let out;
  try { e.submitCommitment("my guess", v); out = `accepted, recorded as ${e.getState().userCommitment.confidencePct}% sure`; } catch (err) { out = "refused: " + err.message.split(":")[0]; }
  console.log(label.padEnd(36), out);
}

console.log("\n=== b. a guess longer than 400 characters ===");
{
  const guess = "I think the delay is deliberate. ".repeat(12).trim() + " " + FACE + " But on reflection I am not at all sure of that.";
  const e = gate();
  try {
    e.submitCommitment(guess, 80);
    const kept = e.getState().userCommitment.text;
    console.log(`typed ${guess.length} characters; stored ${kept.length}; refused: no; the stored text ends: ${JSON.stringify(kept.slice(-24).replace(FACE, "(face)"))}`);
    console.log("the stored text still says 'not at all sure':", kept.includes("not at all sure"));
  } catch (err) { console.log(`typed ${guess.length} characters; refused: ${err.message}`); }
  console.log("(a pinned note of the same length is refused:", (() => { const x = ready(); try { x.pinCorrection(guess); return "no"; } catch (err) { return err.message.split(":")[0]; } })() + ")");
  const e2 = gate();
  try {
    e2.submitCommitment("g".repeat(399) + FACE + " tail", 80);
    const t = e2.getState().userCommitment.text;
    console.log("cut inside a two-unit character: stored text is well-formed Unicode:", t.isWellFormed(), "| last code unit:", "0x" + t.charCodeAt(t.length - 1).toString(16));
  } catch (err) { console.log("a 405-unit guess with a two-unit character at the limit: refused:", err.message.split(":")[0]); }
}

console.log("\n=== c. an excerpt longer than 2,000 characters ===");
{
  const e = ready();
  const excerpt = "The treatment worked in the first trial. ".repeat(48) + "y".repeat(31) + FACE + " This result was retracted in 2025 after the data could not be reproduced.";
  const req = e.prepareOutboundPayload({ model: "m", userText: "what does this show?", evidencePackets: [{ id: "trial", excerpt }] });
  const body = req.payload.messages[1].content;
  const sentExcerpt = body.split("\n").slice(4, -1).join("\n");
  console.log(`excerpt given: ${excerpt.length} characters; sent: ${sentExcerpt.length}; mentions the retraction: ${sentExcerpt.includes("retracted")}; any sign that it was cut: ${/truncat|\[cut|\.\.\.|more characters/i.test(body)}`);
  console.log("sent message is well-formed Unicode:", body.isWellFormed());
  const bytes = Buffer.from(sentExcerpt.slice(-2), "utf8");
  console.log("the last two code units as UTF-8 bytes (what a string request body becomes):", bytes.toString("hex"), "(efbfbd is the replacement character)");
}

console.log("\n=== d. compressionTargetWords between 0 and 1, and Infinity ===");
{
  const same = "Habits persist because the cue and the reward stay in place while only the intention changes over time.";
  for (const v of [undefined, 0.5, 0.99]) {
    const e = ready();
    let q = e.prepareOutboundPayload({ model: "m", userText: "why do habits persist" });
    e.ingestAssistantReply(q.requestToken, same);
    q = e.prepareOutboundPayload({ model: "m", userText: "and what about willpower", compressionTargetWords: v });
    const rep = e.ingestAssistantReply(q.requestToken, same);
    console.log(`compressionTargetWords=${String(v).padEnd(9)} instruction sent: ${String(q.payload.messages[0].content.includes("FOR THIS REPLY")).padEnd(5)} same reply to a new question flagged: ${JSON.stringify(rep.flags).padEnd(15)} state.compressionStep: ${e.getState().compressionStep}`);
  }
  const e = ready();
  const q = e.prepareOutboundPayload({ model: "m", userText: "x", compressionTargetWords: Infinity });
  console.log("compressionTargetWords=Infinity ->", JSON.stringify(q.payload.messages[0].content.split("\n\n").pop()));
}

console.log("\n=== e. 'stored exactly as they arrived' ===");
{
  const e = ready();
  const user = "  \n  my message, with a blank line before it\n";
  const reply = "    first line of an indented code block\n    second line\n\n";
  const q = e.prepareOutboundPayload({ model: "m", userText: user });
  e.ingestAssistantReply(q.requestToken, reply);
  const [u, a] = e.getState().messages;
  console.log("user  typed :", JSON.stringify(user), "\n      stored:", JSON.stringify(u.content), "| identical:", u.content === user);
  console.log("reply came  :", JSON.stringify(reply), "\n      stored:", JSON.stringify(a.content), "| identical:", a.content === reply);
  const e2 = ready();
  const q2 = e2.prepareOutboundPayload({ model: "m", userText: "a" + cp(0) + "b" });
  console.log("a NUL inside the user's message is kept:", e2._pendingTurn.userText.includes(cp(0)), "| sent:", JSON.stringify(q2.payload.messages[1].content));
}
