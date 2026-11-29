// Timing of calls given text far over the limits. usage: node s10c_perf_oversize.cjs <engine>
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
const { performance } = require("perf_hooks");
function time(f, reps) { const t = []; let res; for (let i = 0; i < (reps || 3); i++) { const a = performance.now(); res = f(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return [t[Math.floor(t.length / 2)], res]; }
const fill = (unit, n) => unit.repeat(Math.ceil(n / unit.length)).slice(0, n);
const out = (r, name) => console.log((r[0] >= 200 ? "SLOW " : "     ") + r[0].toFixed(1).padStart(9) + " ms  " + name + "  -> " + r[1]);
const code = (f) => () => { try { f(); return "accepted"; } catch (x) { return x.message.split(":")[0]; } };
const mk = () => { const e = new E.DialecticEngine({ protocols: [{ id: "g", tiers: { long: "L" }, requiresCommitmentGate: true }] }); e.selectProtocol("g"); e.beginSession(); return e; };
for (const n of [1e6, 1e7, 4e7]) {
  const label = (n / 1e6) + "M chars";
  const big = fill("pasted text with " + cp(0x200b) + " and\ttabs\n", n);
  let e = mk();
  out(time(code(() => e.submitCommitment(big, 50))), "submitCommitment, guess of " + label);
  e.skipCommitment();
  out(time(code(() => e.pinCorrection(big))), "pinCorrection, note of " + label);
  out(time(code(() => e.prepareOutboundPayload({ model: "m", userText: big }))), "prepareOutboundPayload, userText of " + label);
  out(time(code(() => { const r = e.prepareOutboundPayload({ model: "m", userText: "x", evidencePackets: [{ excerpt: big }] }); e.cancelInflight(r.requestToken); })), "one packet, excerpt of " + label);
  out(time(code(() => { const r = e.prepareOutboundPayload({ model: "m", userText: "x", evidencePackets: [{ id: big, date: big, type: big, excerpt: "x" }] }); e.cancelInflight(r.requestToken); })), "one packet, id/date/type of " + label + " each");
  const e2 = mk();
  out(time(code(() => e2.submitCommitment("x", " " + "1." + "1".repeat(n) + "x"))), "submitCommitment, confidence string of " + label);
  out(time(code(() => e.exportPortable({ target: big }))), "exportPortable, target of " + label);
  const r = e.prepareOutboundPayload({ model: "m", userText: "x" });
  out(time(() => { const rep = e.ingestAssistantReply(r.requestToken, big); return rep === null ? e.getState().lastError.code : "kept"; }, 1), "ingestAssistantReply, reply of " + label);
}
