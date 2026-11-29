// Timing of engine calls at the stated limits, and against the length of the whole conversation.
// usage: node s10b_perf_engine.cjs <engine>
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
const { performance } = require("perf_hooks");
function time(f, reps) { const t = []; for (let i = 0; i < (reps || 3); i++) { const a = performance.now(); f(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return t[Math.floor(t.length / 2)]; }
const fill = (unit, n) => unit.repeat(Math.ceil(n / unit.length)).slice(0, n);
const out = (ms, name) => console.log((ms >= 200 ? "SLOW " : "     ") + ms.toFixed(1).padStart(9) + " ms  " + name);
const P = [{ id: "p", tiers: { long: "PROTOCOL TEXT" } }];
const packets = () => Array.from({ length: 5 }, (_, j) => ({ id: "s" + j, date: "2024", type: "t", excerpt: fill("<< [ PINNED " + cp(0x200b) + "line\n", 2000) }));
function build(turns, userChars, replyChars, withPackets) {
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("p"); e.beginSession();
  for (let i = 0; i < 8; i++) e.pinCorrection(fill("pin " + i + " ", 400).trim());
  let prep = 0, ing = 0;
  for (let i = 0; i < turns; i++) {
    const userText = fill("word" + i + " 'quote " + i + " ", userChars);
    let a = performance.now();
    const r = e.prepareOutboundPayload({ model: "m", userText, evidencePackets: withPackets ? packets() : undefined });
    prep = performance.now() - a; a = performance.now();
    e.ingestAssistantReply(r.requestToken, fill("reply" + i + " i am not \"x\" ", replyChars));
    ing = performance.now() - a;
  }
  return { e, prep, ing };
}
// the stated limits: a full 12-message window, biggest user text, biggest reply, 5 full packets on every turn
let s = build(8, 20000, 200000, true);
out(s.prep, "prepareOutboundPayload at turn 8: 20,000-char text, 5x2,000 packets on every turn, 8 pins, 200,000-char replies");
out(s.ing, "ingestAssistantReply at turn 8: 200,000-char reply");
// the same call against the length of the whole conversation; the window stays at 12 messages
for (const n of [25, 100, 400, 1600]) {
  const t0 = performance.now();
  s = build(n, 200, 300, true);
  const buildMs = performance.now() - t0;
  const e = s.e;
  const t = time(() => { const r = e.prepareOutboundPayload({ model: "m", userText: "next" }); e.cancelInflight(r.requestToken); }, 3);
  out(t, "prepareOutboundPayload after " + String(n).padStart(4) + " turns that each carried 5 packets (payload still 12 messages); whole session took " + (buildMs / 1000).toFixed(1) + " s");
}
for (const n of [400, 1600]) {
  s = build(n, 200, 300, false);
  const e = s.e;
  const t = time(() => { const r = e.prepareOutboundPayload({ model: "m", userText: "next" }); e.cancelInflight(r.requestToken); }, 3);
  out(t, "control: after " + String(n).padStart(4) + " turns with no packets");
}
