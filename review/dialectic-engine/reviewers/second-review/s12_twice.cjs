// "Safe to run twice": the stored packet (one pass), the first payload (two passes) and a later
// payload (a further pass over the stored packet) must show the same quoted lines.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
let seed = Number(process.argv[3] || 42);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const ALPHA = ["<", ">", cp(0xff1c), cp(0xff1e), cp(0xfe64), cp(0xfe65), " ", "\n", "\t", cp(0x200c), cp(0x200d), cp(0x200b), cp(0xfeff), cp(0x34f), cp(0xfe0f), "[", cp(0xff3b), "END", "PINNED", "pinned", "x",
  cp(0x1f600), cp(0xd83d), cp(0xde00), cp(0xad), "\r", cp(0x2028), cp(0x85), "]", "| ", cp(0xe0100)];
const body = (content) => { const l = content.split("\n"); const a = l.findIndex((x) => x.startsWith("<<<EVIDENCE ")); return a < 0 ? null : l.slice(a + 1, l.length - 1).join("\n"); };
let n = 0, bad = 0, refused = 0, neutralDiff = 0;
for (let i = 0; i < 4000; i++) {
  const len = 1 + Math.floor(rnd() * (rnd() < 0.15 ? 2600 : 40));
  let ex = ""; for (let k = 0; k < len; k++) ex += ALPHA[Math.floor(rnd() * ALPHA.length)];
  const once = E.neutraliseMarkers(ex), twice = E.neutraliseMarkers(once);
  if (once !== twice) neutralDiff += 1;
  const e = new E.DialecticEngine({ protocols: [{ id: "p", tiers: { long: "L" } }] });
  e.selectProtocol("p"); e.beginSession();
  let r1;
  try { r1 = e.prepareOutboundPayload({ model: "m", userText: "u", evidencePackets: [{ id: "a", excerpt: ex, dropped: rnd() < 0.3 ? 11 : undefined }] }); } catch (x) { if (!/^ERR_BAD_PACKET/.test(x.message)) { bad += 1; console.log("unexpected", x.message); } refused += 1; continue; }
  e.ingestAssistantReply(r1.requestToken, "ok reply");
  const stored = e.getState().messages[0].evidence[0];
  const r2 = e.prepareOutboundPayload({ model: "m", userText: "v" });
  const b1 = body(r1.payload.messages[1].content), b2 = body(r2.payload.messages[1].content);
  const expect = ["[SOURCE 1 of 1: a | undated | document]", E.quoteLines(stored.excerpt)].concat(stored.dropped > 0 ? ["[cut: " + stored.dropped + " more characters of this source are not shown]"] : []).join("\n");
  n += 1;
  if (b1 !== b2 || b1 !== expect || stored.excerpt.length > E.LIMITS.maxPacketChars) { bad += 1; if (bad < 4) console.log("DIFFERS", JSON.stringify(ex).slice(0, 120)); }
}
console.log("packets sent: %d, refused as blank: %d, neutraliseMarkers not idempotent: %d, record/first payload/later payload differ: %d", n, refused, neutralDiff, bad);
