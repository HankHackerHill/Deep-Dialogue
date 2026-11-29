"use strict";
// R-08. How long the engine's public calls block on large or hostile input.
// This source file is plain ASCII: every special character is built from its code point.
// Usage: node r08_reply_slow.cjs <engine path>      (takes about 40 seconds)
const E = require(process.argv[2]);
const cp = (n) => String.fromCodePoint(n);
const LDQ = cp(0x201C); // left double quotation mark
const LSQ = cp(0x2018); // left single quotation mark
const P = { id: "sample", title: "Sample", tiers: { short: "S", medium: "M", long: "L" }, requiresCommitmentGate: false };
function ready() { const e = new E.DialecticEngine({ protocols: [P] }); e.selectProtocol("sample"); e.beginSession(); return e; }
const ms = (fn) => { const t0 = process.hrtime.bigint(); fn(); return Number(process.hrtime.bigint() - t0) / 1e6; };

console.log("--- the suite's own speed test (tests, lines 543-553), then the same test with three more inputs of the same size ---");
{
  const suiteList = ["no ".repeat(20000), "'".repeat(20000), '"' + "a ".repeat(15000), "i feel ".repeat(8000), "you are ".repeat(8000) + "right", "<".repeat(20000),
    "<<<UNTRUSTED_".repeat(20000), "< ".repeat(60000), "[ END ".repeat(30000)];
  const extra = [LDQ.repeat(260000), " 'a".repeat(86667), (" " + LSQ).repeat(130000)];
  const run = (list) => ms(() => {
    for (const text of list) {
      E.describeUserMessage(text.slice(0, E.LIMITS.maxUserChars));
      E.inspectReply({ turnIndex: 1, userForm: "SHORT_DISAGREEMENT", assistantText: text, previousAssistantTexts: [text], stopRequested: true });
      E.neutraliseMarkers(text);
    }
  });
  console.log(`the suite's nine strings (longest ${Math.max(...suiteList.map((x) => x.length))} characters): ${run(suiteList).toFixed(0)} ms of a 2000 ms budget`);
  console.log(`the nine plus three more (each ${extra[0].length} characters or fewer): ${run([...suiteList, ...extra]).toFixed(0)} ms of a 2000 ms budget`);
}

console.log("\n--- ingestAssistantReply: one reply, no length limit ---");
for (const [name, unit] of [["left double quotation mark U+201C", LDQ], ["space + apostrophe + letter", " 'a"], ["space + left single quote U+2018", " " + LSQ], ["plain prose", "the quick brown fox jumps over the lazy dog. "]]) {
  for (const size of [20e3, 100e3, 1e6, 4e6]) {
    const reply = unit.repeat(Math.ceil(size / unit.length));
    const e = ready();
    const req = e.prepareOutboundPayload({ model: "m", userText: "hello" });
    const t = ms(() => e.ingestAssistantReply(req.requestToken, reply));
    console.log(`${name.padEnd(36)} ${String(reply.length).padStart(8)} chars  ${t.toFixed(0).padStart(6)} ms`);
  }
}

console.log("\n--- the next send after a 4,000,000-character reply: the reply is stored whole and re-sent ---");
{
  const e = ready();
  const req = e.prepareOutboundPayload({ model: "m", userText: "hello" });
  e.ingestAssistantReply(req.requestToken, "the quick brown fox jumps over the lazy dog. ".repeat(88889));
  let next;
  const t = ms(() => { next = e.prepareOutboundPayload({ model: "m", userText: "and then?" }); });
  console.log(`prepareOutboundPayload: ${t.toFixed(0)} ms; payload JSON size ${JSON.stringify(next.payload).length} characters`);
}

console.log("\n--- prepareOutboundPayload: user text at the documented limit (20,000 characters) ---");
for (const [name, unit] of [["left double quotation mark U+201C", LDQ], ["space + apostrophe + letter", " 'a"], ["no ", "no "]]) {
  const text = unit.repeat(Math.ceil(20000 / unit.length)).slice(0, 20000).trim();
  const e = ready();
  const t = ms(() => e.prepareOutboundPayload({ model: "m", userText: text }));
  console.log(`${name.padEnd(36)} ${String(text.length).padStart(8)} chars  ${t.toFixed(1).padStart(6)} ms`);
}

console.log("\n--- prepareOutboundPayload: one evidence packet; the excerpt is neutralised whole before it is cut to 2,000 ---");
for (const [name, unit] of [["'<' + 8 spaces", "<        "], ["'[ END '", "[ END "], ["zero-width space U+200B", cp(0x200B)]]) {
  for (const size of [1e6, 20e6]) {
    const excerpt = unit.repeat(Math.ceil(size / unit.length));
    const e = ready();
    const t = ms(() => e.prepareOutboundPayload({ model: "m", userText: "x", evidencePackets: [{ id: "a", excerpt }] }));
    console.log(`${name.padEnd(36)} ${String(excerpt.length).padStart(9)} chars  ${t.toFixed(0).padStart(6)} ms`);
  }
}
{
  const id = cp(0xE9).repeat(20e6);
  const e = ready();
  const t = ms(() => e.prepareOutboundPayload({ model: "m", userText: "x", evidencePackets: [{ id, excerpt: "b" }] }));
  console.log(`${"packet id of 20,000,000 chars".padEnd(36)} ${String(id.length).padStart(9)} chars  ${t.toFixed(0).padStart(6)} ms`);
}
