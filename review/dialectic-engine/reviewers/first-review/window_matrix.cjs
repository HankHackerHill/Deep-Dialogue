"use strict";
// Message window and turn numbers: configured sizes 1..13, with and without systemCountsInWindow,
// with pins, an evidence packet and a shared guess all present, faults and cancels interleaved.
// Usage: node window_matrix.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { short: "S", medium: "M", long: "L" }, requiresCommitmentGate: true };
const distinct = (i) => ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"].map((w) => w + i + "x" + (i * 7 + 3)).join(" ");
const problems = [];
const rows = [];
for (const counts of [false, true]) {
  for (let size = 1; size <= 13; size += 1) {
    let e;
    try { e = new E.DialecticEngine({ protocols: [P], maxWireMessages: size, systemCountsInWindow: counts }); }
    catch (err) { rows.push(`configured ${String(size).padStart(2)}  systemCounts=${String(counts).padEnd(5)}  refused by the constructor: ${err.message}`); continue; }
    e.selectProtocol("sample"); e.beginSession(); e.submitCommitment("my guess", 80);
    const sent = [];
    let maxTotal = 0, minTotal = 99, lastRoles = "";
    for (let t = 1; t <= 12; t += 1) {
      if (t === 2) { e.shareCommitment(); e.pinCorrection("pin A"); e.pinCorrection("pin B"); }
      const userText = "question number " + t;
      // a cancel and a fault before the real send, on some turns
      if (t % 3 === 0) { e.prepareOutboundPayload({ model: "m", userText: "cancelled " + t }); e.cancelInflight(); }
      if (t % 4 === 0) { const f = e.prepareOutboundPayload({ model: "m", userText: "faulted " + t }); e.recordProviderFault(f.requestToken, "X", "y"); }
      const req = e.prepareOutboundPayload({ model: "m", userText, evidencePackets: t >= 2 ? [{ id: "E" + t, excerpt: "evidence for turn " + t }] : [] });
      const m = req.payload.messages;
      const total = m.length;
      maxTotal = Math.max(maxTotal, total); minTotal = Math.min(minTotal, total);
      const roles = m.map((x) => x.role[0]).join("");
      lastRoles = roles;
      const tag = `size=${size} counts=${counts} turn=${t}`;
      const allowedTotal = counts ? size : size + 1;
      if (total > allowedTotal) problems.push(`${tag}: ${total} messages sent, configured limit allows ${allowedTotal}`);
      if (!/^s(ua)*u$/.test(roles)) problems.push(`${tag}: roles ${roles}`);
      const last = m[m.length - 1].content;
      if (!last.includes(userText)) problems.push(`${tag}: last message lacks the pending text`);
      if (t >= 2 && !last.includes("evidence for turn " + t)) problems.push(`${tag}: evidence missing`);
      if (t >= 2 && !last.includes("[MY EARLIER GUESS") ) problems.push(`${tag}: shared guess missing`);
      if (t >= 2 && !m[1].content.startsWith("[PINNED:")) problems.push(`${tag}: pinned block not at the start of the first user message`);
      if (t >= 2 && (m.map((x) => x.content).join("\n").match(/\[PINNED:/g) || []).length !== 1) problems.push(`${tag}: pinned block appears more than once`);
      // the window must be the most recent contiguous history
      const hist = e.getState().messages;
      const body = m.slice(1, -1);
      const tail = hist.slice(hist.length - body.length);
      body.forEach((x, i) => { if (x.role !== tail[i].role || !x.content.endsWith(tail[i].content)) problems.push(`${tag}: window message ${i} is not history message ${hist.length - body.length + i}`); });
      if (/cancelled|faulted/.test(JSON.stringify(m))) problems.push(`${tag}: a cancelled or failed message was sent`);
      const report = e.ingestAssistantReply(req.requestToken, distinct(t * 31 + size));
      if (report.turnIndex !== t) problems.push(`${tag}: report.turnIndex ${report.turnIndex}`);
      sent.push(userText);
    }
    const st = e.getState();
    const idx = st.messages.map((x) => x.turnIndex).join(",");
    const want = Array.from({ length: 12 }, (_, i) => `${i + 1},${i + 1}`).join(",");
    if (idx !== want) problems.push(`size=${size} counts=${counts}: stored turn indexes ${idx}`);
    if (st.messages.filter((x) => x.role === "user").map((x) => x.content).join("|") !== sent.join("|")) problems.push(`size=${size} counts=${counts}: stored user messages differ from what was typed`);
    rows.push(`configured ${String(size).padStart(2)}  systemCounts=${String(counts).padEnd(5)}  engine uses ${String(st.maxWireMessages).padStart(2)}  payload sizes ${minTotal}..${maxTotal} (system included)  at turn 12: ${lastRoles}`);
  }
}
console.log(rows.join("\n"));
console.log("\n--- problems (" + problems.length + ") ---");
const firstPer = {};
for (const p of problems) { const k = p.replace(/turn=\d+/, "turn=*").replace(/: \d+ messages/, ": N messages"); if (!firstPer[k]) firstPer[k] = { first: p, n: 0 }; firstPer[k].n += 1; }
for (const k of Object.keys(firstPer)) console.log(`${firstPer[k].first}   [${firstPer[k].n} turn(s)]`);
if (!problems.length) console.log("none");
