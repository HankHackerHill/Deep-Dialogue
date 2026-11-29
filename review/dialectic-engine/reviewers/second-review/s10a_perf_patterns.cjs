// Timing of the pure functions on hostile strings at the stated caps. usage: node s10a_perf_patterns.cjs <engine>
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
const { performance } = require("perf_hooks");
function time(f, reps) { const t = []; for (let i = 0; i < (reps || 3); i++) { const a = performance.now(); f(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return t[Math.floor(t.length / 2)]; }
const fill = (unit, n) => unit.repeat(Math.ceil(n / unit.length)).slice(0, n);
const units = { "a": "a", "spaces": " ", "<": "<", "< ": "< ", "<<+sp": "<< ", "[ ": "[ ", "[END ": "[END ", "i ": "i ", "i am ": "i am ", "i feel ": "i feel ", "my soul ": "my soul ",
  "you are ": "you are ", "you ": "you ", "' ": "' ", " 'a": " 'a", "dq ": "\" ", "dq-a": "\"a", "please ": "please ", "do ": "do ", "stop ask ": "stop ask ", "no ": "no ", "negated claim": "not i am happy ",
  "curly-open a": cp(0x201c) + "a", "curly apostrophe": cp(0x2019), "zwsp": cp(0x200b), "newline": "\n", "mix": "<\n[ END\t" };
const fns = {
  "describeUserMessage(20k)": (u) => E.describeUserMessage(fill(u, 20000)),
  "looksLikeCorrection(20k)": (u) => E.looksLikeCorrection(fill(u, 20000)),
  "inspectReply(200k reply, 2 earlier 200k, 20k user)": (u) => { const r = fill(u, 200000), q = fill(u, 20000); return E.inspectReply({ turnIndex: 2, userForm: "OTHER", userText: q, assistantText: r, previousAssistantTexts: [r, r], previousUserTexts: [q, q], stopRequested: true }); },
  "neutraliseMarkers(2k)": (u) => E.neutraliseMarkers(fill(u, 2000)),
  "neutraliseMarkers(200k)": (u) => E.neutraliseMarkers(fill(u, 200000)),
  "quoteLines(200k)": (u) => E.quoteLines(fill(u, 200000)),
};
for (const [fname, f] of Object.entries(fns)) {
  let worst = ["", 0];
  for (const [k, u] of Object.entries(units)) { const ms = time(() => f(u)); if (ms > worst[1]) worst = [k, ms]; }
  console.log((worst[1] >= 200 ? "SLOW " : "     ") + worst[1].toFixed(1).padStart(9) + " ms  " + fname + "  worst unit: " + worst[0]);
}
for (const u of ["< ", "<" + " ".repeat(50), "[ ", "[END ", "<<" + cp(0x200d).repeat(20)]) {
  const a = time(() => E.neutraliseMarkers(fill(u, 250000))), b = time(() => E.neutraliseMarkers(fill(u, 1000000)));
  console.log("     " + b.toFixed(1).padStart(9) + " ms  neutraliseMarkers 1M chars, unit " + JSON.stringify(u.slice(0, 6)).replace(/[^\x20-\x7e]/g, "?") + "; 250k -> 1M time ratio " + (b / a).toFixed(1) + " (4 = linear)");
}
