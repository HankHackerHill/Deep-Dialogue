"use strict";
// Times every regular-expression literal found in the engine source on generated hostile input,
// at three sizes, and reports the growth ratio (2 = linear, 4 = quadratic) and the cost per character.
// Reads the engine file as text only; nothing is edited. This source file is plain ASCII.
// Usage: node rx_timing.cjs <engine path> [size]
const fs = require("fs");
const src = fs.readFileSync(process.argv[2], "utf8");
const N = Number(process.argv[3]) || 20000;

// --- extract regex literals with their line numbers ---
function extract(source) {
  const out = [];
  let i = 0, line = 1, prevSig = "";
  const canStart = (c) => c === "" || "(,=:[!&|?{};\n".includes(c);
  while (i < source.length) {
    const c = source[i];
    if (c === "\n") { line += 1; i += 1; continue; }
    if (c === "/" && source[i + 1] === "/") { while (i < source.length && source[i] !== "\n") i += 1; continue; }
    if (c === "/" && source[i + 1] === "*") { const end = source.indexOf("*/", i + 2); line += source.slice(i, end).split("\n").length - 1; i = end + 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < source.length && source[j] !== c) { if (source[j] === "\\") j += 1; if (source[j] === "\n") line += 1; j += 1; }
      i = j + 1; prevSig = c; continue;
    }
    if (c === "/" && canStart(prevSig)) {
      let j = i + 1, inClass = false;
      while (j < source.length) {
        const d = source[j];
        if (d === "\\") { j += 2; continue; }
        if (d === "[") inClass = true; else if (d === "]") inClass = false; else if (d === "/" && !inClass) break;
        j += 1;
      }
      const body = source.slice(i + 1, j);
      let k = j + 1; let flags = "";
      while (/[a-z]/.test(source[k] || "")) { flags += source[k]; k += 1; }
      out.push({ line, body, flags });
      i = k; prevSig = "x"; continue;
    }
    if (!/\s/.test(c)) prevSig = c;
    i += 1;
  }
  return out;
}
const literals = extract(src);

// --- hostile input generators ---
const cp = (n) => String.fromCodePoint(n);
const RSQ = cp(0x2019), LSQ = cp(0x2018), LDQ = cp(0x201C), RDQ = cp(0x201D), ZWSP = cp(0x200B), NUL = cp(0);
const CH = [" ", "\n", "\t", "a", "0", "'", RSQ, LSQ, LDQ, RDQ, '"', "<", ">", "[", "(", "?", ".", "%", ZWSP, NUL];
const UNITS = [" '", " " + LSQ, "(" + LSQ, "('", "< ", "<<", "< <", "<        ", "[ ", "[        ", "[ END ", "[ END        ", "' ", " 'a", "a'", "a" + RSQ + "b ", " 'a'b", "\" ", "a \"", LDQ + "a", "> ", ">        ", "'a ", " '", "\n'", "\n" + LSQ + "a"];
function wordsOf(body) {
  const cleaned = body.replace(/\\u[0-9a-fA-F]{4}/g, " ").replace(/\\./g, " ").replace(/\(\?[:=!]/g, " ");
  const set = new Set((cleaned.match(/[A-Za-z]{1,}/g) || []).map((w) => w.toLowerCase()));
  return [...set].slice(0, 14);
}
function inputs(body, n) {
  const list = [];
  for (const c of CH) list.push(c.repeat(n));
  for (const u of UNITS) list.push(u.repeat(Math.ceil(n / u.length)));
  const ws = wordsOf(body);
  const extra = ["don't", "you're", "i'm", "that's", "i" + RSQ + "m", "you" + RSQ + "re"];
  for (const w of [...ws, ...extra]) {
    list.push((w + " ").repeat(Math.ceil(n / (w.length + 1))));
    list.push(w + " ".repeat(n) + "x");
    list.push((w + "\n").repeat(Math.ceil(n / (w.length + 1))));
    list.push(" ".repeat(n) + w);
    list.push((w + " ".repeat(40)).repeat(Math.ceil(n / (w.length + 40))) + "x");
  }
  for (const a of ws) for (const b of ws) {
    if (a === b) continue;
    const u = a + " " + b + " ";
    list.push(u.repeat(Math.ceil(n / u.length)));
    list.push(a + " " + b + " ".repeat(n) + "x");
    list.push((a + " ").repeat(Math.ceil(n / (a.length + 1))) + b);
  }
  return list;
}
function timeOne(body, flags, s) {
  const rx = new RegExp(body, flags);
  const t0 = process.hrtime.bigint();
  if (flags.includes("g")) s.replace(rx, ""); else rx.test(s);
  return Number(process.hrtime.bigint() - t0) / 1e6;
}

console.log(`regex literals found: ${literals.length}; base size ${N} characters (also run at x2 and x4)`);
console.log("line  worst ms at x4   ns/char   growth x2->x4   (pattern head)");
let worstOverall = null;
for (const lit of literals) {
  let worst = { ms: 0 };
  const a = inputs(lit.body, N), b = inputs(lit.body, N * 2), c = inputs(lit.body, N * 4);
  for (let idx = 0; idx < a.length; idx += 1) {
    const t4 = timeOne(lit.body, lit.flags, c[idx]);
    if (t4 > worst.ms) {
      const t2 = timeOne(lit.body, lit.flags, b[idx]);
      const t4b = timeOne(lit.body, lit.flags, c[idx]);
      worst = { ms: Math.min(t4, t4b), ratio: Math.min(t4, t4b) / Math.max(t2, 0.0005), len: c[idx].length, sample: JSON.stringify(c[idx].slice(0, 24)) };
    }
  }
  const flag = worst.ratio > 3 && worst.ms > 5 ? "  <-- superlinear?" : "";
  console.log(`${String(lit.line).padStart(4)}  ${worst.ms.toFixed(2).padStart(9)}  ${(worst.ms * 1e6 / worst.len).toFixed(1).padStart(9)}  ${worst.ratio.toFixed(2).padStart(8)}   /${lit.body.slice(0, 46)}/${lit.flags}  on ${worst.sample}${flag}`);
  if (!worstOverall || worst.ms > worstOverall.ms) worstOverall = Object.assign({ line: lit.line }, worst);
}
console.log(`\nslowest literal: line ${worstOverall.line}, ${worstOverall.ms.toFixed(1)} ms on ${worstOverall.len} characters of ${worstOverall.sample}, growth ${worstOverall.ratio.toFixed(2)}`);
