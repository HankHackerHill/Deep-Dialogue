// S-06: values that cannot be used and are quietly replaced, converted or dropped (rule 3).
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
const P = [{ id: "p", tiers: { long: "L" } }];
const tryIt = (f) => { try { return f(); } catch (x) { return "THROWS " + x.message.split(":")[0]; } };
const long = "this reply says the very same thing about rivers and mountains and valleys every single time";
function repeats(cfg) {
  const e = new E.DialecticEngine(Object.assign({ protocols: P }, cfg));
  e.selectProtocol("p"); e.beginSession();
  ["tell me about one", "now something about two", "and what about three", "finally four please"].forEach((q) => {
    if (e.getState().phase !== "READY_FOR_INPUT") return;
    const r = e.prepareOutboundPayload({ model: "m", userText: q }); e.ingestAssistantReply(r.requestToken, long);
  });
  return e.getState().phase;
}
console.log("haltOnRepeats: true    -> phase after 4 identical replies:", tryIt(() => repeats({ haltOnRepeats: true })));
console.log("haltOnRepeats: 'true'  -> phase after 4 identical replies:", tryIt(() => repeats({ haltOnRepeats: "true" })));
console.log("haltOnRepeats: 1       -> phase after 4 identical replies:", tryIt(() => repeats({ haltOnRepeats: 1 })));
function wireCount(cfg) {
  const e = new E.DialecticEngine(Object.assign({ protocols: P }, cfg));
  e.selectProtocol("p"); e.beginSession();
  let r;
  for (let i = 0; i < 6; i++) { r = e.prepareOutboundPayload({ model: "m", userText: "q" + i + " " + Math.random() }); e.ingestAssistantReply(r.requestToken, "a" + i + " " + Math.random()); }
  r = e.prepareOutboundPayload({ model: "m", userText: "last" });
  return r.payload.messages.length;
}
console.log("maxWireMessages 5, systemCountsInWindow: true  -> messages in request incl. system:", tryIt(() => wireCount({ maxWireMessages: 5, systemCountsInWindow: true })));
console.log("maxWireMessages 5, systemCountsInWindow: 1     -> messages in request incl. system:", tryIt(() => wireCount({ maxWireMessages: 5, systemCountsInWindow: 1 })));
console.log("maxWireMessages 5, systemCountsInWindow: 'yes' -> messages in request incl. system:", tryIt(() => wireCount({ maxWireMessages: 5, systemCountsInWindow: "yes" })));
// two protocols with one id
console.log("two protocols, same id ->", tryIt(() => {
  const e = new E.DialecticEngine({ protocols: [{ id: "p", tiers: { long: "FIRST TEXT" } }, { id: "p", tiers: { long: "SECOND TEXT" } }] });
  e.selectProtocol("p"); e.beginSession();
  return e.prepareOutboundPayload({ model: "m", userText: "x" }).payload.messages[0].content.match(/(FIRST|SECOND) TEXT/)[0] + " used, no error";
}));
// a tier whose text is not text is dropped at construction; a misspelt tier is ignored
console.log("tiers {long:'L', short: 42, brief:'B'} ->", tryIt(() => { new E.DialecticEngine({ protocols: [{ id: "p", tiers: { long: "L", short: 42, brief: "B" } }] }); return "constructed, no error"; }));
// confidence is rounded; the guess is rewritten
function guess(text, pct) {
  const e = new E.DialecticEngine({ protocols: [{ id: "g", tiers: { long: "L" }, requiresCommitmentGate: true }] });
  e.selectProtocol("g"); e.beginSession(); e.submitCommitment(text, pct);
  return JSON.stringify(e.getState().userCommitment);
}
console.log("submitCommitment('x', 49.5)   ->", tryIt(() => guess("x", 49.5)));
console.log("submitCommitment('x', '0.4')  ->", tryIt(() => guess("x", "0.4")));
const heart = cp(0x2764, 0xfe0f), nbsp = cp(0xa0), shy = cp(0xad);
const typed = "line one\n  line two" + nbsp + nbsp + "co" + shy + "op " + heart;
const stored = JSON.parse(tryIt(() => guess(typed, 50))).text;
console.log("guess typed  (%d units): %s", typed.length, JSON.stringify(typed).replace(/[^\x20-\x7e]/g, (c) => "{U+" + c.codePointAt(0).toString(16).toUpperCase() + "}"));
console.log("guess stored (%d units): %s", stored.length, JSON.stringify(stored).replace(/[^\x20-\x7e]/g, (c) => "{U+" + c.codePointAt(0).toString(16).toUpperCase() + "}"));
// optional numbers that no server can use
const e = new E.DialecticEngine({ protocols: P }); e.selectProtocol("p"); e.beginSession();
console.log("maxTokens: -5, temperature: 1e9, model: ' ' ->", tryIt(() => { const r = e.prepareOutboundPayload({ model: " ", userText: "x", maxTokens: -5, temperature: 1e9 }); return JSON.stringify({ model: r.payload.model, max_tokens: r.payload.max_tokens, temperature: r.payload.temperature }); }));
// evidence: a caller-supplied dropped count, and a visible mark the source did not earn
const pl = (pk) => { const p = E.compileWirePayload({ model: "m", pendingUserMessage: "x", pendingEvidence: [pk] }); return p.messages[1].content.split("\n").filter((l) => l.startsWith("[cut")).join("") || "(no cut line)"; };
console.log("packet {excerpt:'short', dropped: 1e21}  ->", tryIt(() => pl({ excerpt: "short", dropped: 1e21 })));
console.log("packet {excerpt:'short', dropped: '900'} ->", tryIt(() => pl({ excerpt: "short", dropped: "900" })));
console.log("packet {excerpt:'short', dropped: -3}    ->", tryIt(() => pl({ excerpt: "short", dropped: -3 })));
// evidence text converted with no mark
const q = (t) => E.compileWirePayload({ model: "m", pendingUserMessage: "x", pendingEvidence: [{ excerpt: t }] }).messages[1].content.split("\n").filter((l) => l.startsWith("| ")).join(" / ");
console.log("excerpt '>>> print(1 >>> 2)'        ->", q(">>> print(1 >>> 2)"));
console.log("excerpt '<<<<<<< HEAD'              ->", q("<<<<<<< HEAD"));
const ayah = cp(0x6dd), ans = cp(0x600);
console.log("excerpt with U+06DD and U+0600 (both visible signs): kept =", q("a" + ayah + "b" + ans + "c").includes(ayah), q("a" + ayah + "b" + ans + "c").includes(ans));
