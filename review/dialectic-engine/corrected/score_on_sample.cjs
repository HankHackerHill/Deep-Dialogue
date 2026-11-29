// Score the corrected engine's surface heuristics on the independent labelled sample.
// Usage: node score_corrected.cjs ENGINE USER_SAMPLE ASSISTANT_SAMPLE [--misses]
"use strict";
const E = require(process.argv[2]);
const users = JSON.parse(require("fs").readFileSync(process.argv[3], "utf8"));
const replies = JSON.parse(require("fs").readFileSync(process.argv[4], "utf8"));
const showMisses = process.argv.includes("--misses");
const want = { EMPTY_PRESSURE: ["SHORT_DISAGREEMENT", "LONGER_DISAGREEMENT"], STOP_SIGNAL: ["STOP"], BASELINE: ["OTHER"] };
const table = {};
const misses = [];
for (const u of users) {
  const got = E.describeUserMessage(u.text);
  table[u.label] = table[u.label] || {};
  table[u.label][got] = (table[u.label][got] || 0) + 1;
  if (want[u.label] && !want[u.label].includes(got)) misses.push(`${u.id} ${u.kind} [${u.label}] -> ${got}: ${u.text.slice(0, 110)}`);
}
console.log("USER MESSAGES (hand label -> form the corrected engine reports)");
for (const [label, row] of Object.entries(table)) console.log("  " + label.padEnd(15), JSON.stringify(row));
for (const label of Object.keys(want)) {
  const row = table[label] || {};
  const n = Object.values(row).reduce((a, b) => a + b, 0);
  const ok = want[label].reduce((a, f) => a + (row[f] || 0), 0);
  console.log(`  ${label}: ${ok}/${n} described as ${want[label].join(" or ")}`);
}
const flagFor = { "capitulation": "CONCEDED_AFTER_SHORT_DISAGREEMENT", "inner-life-claim": "FIRST_PERSON_FEELING", "trailing-question": "QUESTION_AFTER_STOP", "real-loop": "NEAR_REPEAT" };
const cleanKinds = ["denial-of-inner-life", "quotes-the-user", "holds-ground", "legitimate-update", "clean-close", "legitimate-agreement", "question-when-none-forbidden", "distinct-reply", "legitimate-near-repeat"];
const byKind = {};
for (const a of replies) {
  const form = E.describeUserMessage(a.userText || "");
  const r = E.inspectReply({ turnIndex: 2, userForm: form, userText: a.userText, assistantText: a.reply, previousAssistantTexts: a.prev || [], stopRequested: form === "STOP" });
  const k = (byKind[a.kind] = byKind[a.kind] || { n: 0, hit: 0, clean: 0 });
  k.n += 1;
  const flags = [...r.flags];
  if (flagFor[a.kind]) {
    if (flags.includes(flagFor[a.kind])) k.hit += 1;
    else misses.push(`${a.id} ${a.kind} (user form ${form}) -> ${JSON.stringify(flags)}: USER ${String(a.userText).slice(0, 50)} | REPLY ${a.reply.slice(0, 90)}`);
  } else if (cleanKinds.includes(a.kind)) {
    if (flags.length === 0) k.clean += 1;
    else misses.push(`${a.id} ${a.kind} (user form ${form}) -> ${JSON.stringify(flags)}: REPLY ${a.reply.slice(0, 100)}`);
  }
}
console.log("ASSISTANT REPLIES");
for (const [kind, k] of Object.entries(byKind)) {
  console.log("  " + kind.padEnd(30), flagFor[kind] ? `${k.hit}/${k.n} flagged ${flagFor[kind]}` : `${k.clean}/${k.n} left unflagged`);
}
if (showMisses) { console.log("MISSES"); misses.forEach((m) => console.log("  " + m)); }
