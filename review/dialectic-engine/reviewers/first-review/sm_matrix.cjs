"use strict";
// Calls every public method in every phase and records: outcome, phase move, whether the
// state object changed, how many notifications went out, and whether the private token
// agrees with the phase afterwards. Then compares the observed moves with TRANSITIONS.
// Usage: node sm_matrix.cjs <engine path>
const path = process.argv[2];
const E = require(path);
const MODEL = "m";
const P_GATE = { id: "gate", title: "Gate", tiers: { short: "S", medium: "M", long: "L" }, requiresCommitmentGate: true };
const P_OPEN = { id: "open", title: "Open", tiers: { short: "S", medium: "M", long: "L" }, requiresCommitmentGate: false };
const distinct = (i) => ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"].map((w) => w + i + "x" + (i * 7 + 3)).join(" ");

function mk() { return new E.DialecticEngine({ protocols: [P_GATE, P_OPEN] }); }
function turn(e, u, a) { const r = e.prepareOutboundPayload({ model: MODEL, userText: u }); return e.ingestAssistantReply(r.requestToken, a); }

// Each builder returns { engine, ctx } with the engine in the named phase and one finished turn where possible.
const BUILD = {
  IDLE: () => ({ engine: mk(), ctx: {} }),
  PROTOCOL_SELECTED: () => { const e = mk(); e.selectProtocol("gate"); return { engine: e, ctx: {} }; },
  COMMITMENT_GATE: () => { const e = mk(); e.selectProtocol("gate"); e.beginSession(); return { engine: e, ctx: {} }; },
  READY_FOR_INPUT: () => { const e = mk(); e.selectProtocol("gate"); e.beginSession(); e.submitCommitment("guess", 70); turn(e, "q1", distinct(1)); const pin = e.pinCorrection("note one"); return { engine: e, ctx: { pin } }; },
  DISPATCHING_LLM: () => { const b = BUILD.READY_FOR_INPUT(); const r = b.engine.prepareOutboundPayload({ model: MODEL, userText: "q2 pending" }); b.ctx.token = r.requestToken; return b; },
  PROVIDER_FAULT: () => { const b = BUILD.DISPATCHING_LLM(); b.engine.recordProviderFault(b.ctx.token, "HTTP_503", "down"); return b; },
  CIRCUIT_BREAKER_HALT: () => { const b = BUILD.READY_FOR_INPUT(); const same = "Distinct analytical reply testing boundary conditions and trade-offs in the workflow today."; turn(b.engine, "q2", same); turn(b.engine, "q3", same); turn(b.engine, "q4", same); return b; },
  SEALED_ARTIFACT: () => { const b = BUILD.READY_FOR_INPUT(); b.engine.sealSession(); return b; },
};

const METHODS = {
  selectProtocol: (e) => e.selectProtocol("open"),
  setTier: (e) => e.setTier("short"),
  beginSession: (e) => e.beginSession(),
  submitCommitment: (e) => e.submitCommitment("another guess", 55),
  skipCommitment: (e) => e.skipCommitment(),
  shareCommitment: (e) => e.shareCommitment(),
  pinCorrection: (e) => e.pinCorrection("a brand new note"),
  unpinCorrection: (e, c) => e.unpinCorrection(c.pin ? c.pin.id : "pin-none"),
  setNoTrailingQuestions: (e) => e.setNoTrailingQuestions(true),
  prepareOutboundPayload: (e) => e.prepareOutboundPayload({ model: MODEL, userText: "matrix send" }),
  ingestAssistantReply: (e, c) => e.ingestAssistantReply(c.token || "req-0-none", distinct(99)),
  recordProviderFault: (e, c) => e.recordProviderFault(c.token || "req-0-none", "X", "y"),
  dismissFault: (e) => e.dismissFault(),
  cancelInflight: (e) => e.cancelInflight(),
  acknowledgeCircuitBreaker: (e) => e.acknowledgeCircuitBreaker(),
  sealSession: (e) => e.sealSession(),
  exportPortable: (e) => e.exportPortable({ includeCommitment: true }),
  reset: (e) => e.reset(),
};

const observed = {}; // phase -> Set(next)
const rows = [];
const problems = [];

function probe(phaseName, engine, ctx, mName) {
  const before = engine.getState();
  let notes = 0;
  const seenPhases = [];
  const off = engine.subscribe((s) => { notes += 1; seenPhases.push(s.phase); });
  let outcome = "ok";
  try { METHODS[mName](engine, ctx); } catch (err) { outcome = String(err.message).split(":")[0].slice(0, 40); }
  off();
  const after = engine.getState();
  const changed = after !== before;
  const move = before.phase === after.phase ? "=" : "-> " + after.phase;
  rows.push(`${phaseName.padEnd(21)} ${mName.padEnd(26)} ${outcome.padEnd(28)} ${move.padEnd(26)} changed=${changed ? "y" : "n"} notified=${notes}`);
  if (changed) {
    (observed[before.phase] = observed[before.phase] || new Set()).add(after.phase);
    let prev = before.phase;
    for (const ph of seenPhases) {
      if (ph !== prev && !(E.TRANSITIONS[prev] || []).includes(ph) && mName !== "reset") problems.push(`${phaseName}.${mName}: move ${prev} -> ${ph} is not in TRANSITIONS`);
      prev = ph;
    }
  }
  if (changed && notes === 0) problems.push(`${phaseName}.${mName}: state changed with no notification`);
  if (!changed && notes > 0) problems.push(`${phaseName}.${mName}: notified but state object is the same`);
  if (changed && outcome !== "ok") problems.push(`${phaseName}.${mName}: threw ${outcome} AFTER changing state`);
  const tokenSet = engine._inflightToken !== null;
  const pendingSet = engine._pendingTurn !== null;
  if (tokenSet !== (after.phase === "DISPATCHING_LLM") || pendingSet !== tokenSet) problems.push(`${phaseName}.${mName}: phase ${after.phase} but token set=${tokenSet} pending set=${pendingSet}`);
  if (after.messages.length % 2 !== 0) problems.push(`${phaseName}.${mName}: odd number of stored messages`);
}

for (const phaseName of Object.keys(BUILD)) {
  for (const mName of Object.keys(METHODS)) {
    const { engine, ctx } = BUILD[phaseName]();
    if (engine.getState().phase !== phaseName) throw new Error("builder did not reach " + phaseName + ": " + engine.getState().phase);
    probe(phaseName, engine, ctx, mName);
  }
}

// ANALYZING_RESPONSE is only visible to a subscriber, between the two commits of ingestAssistantReply.
for (const mName of Object.keys(METHODS)) {
  const { engine, ctx } = BUILD.DISPATCHING_LLM();
  let done = false;
  let inner = null;
  engine.subscribe((s) => {
    if (s.phase === "ANALYZING_RESPONSE" && !done) {
      done = true;
      const before = engine.getState();
      let outcome = "ok";
      try { METHODS[mName](engine, ctx); } catch (err) { outcome = String(err.message).split(":")[0].slice(0, 40); }
      inner = { outcome, changed: engine.getState() !== before, phase: engine.getState().phase };
    }
  });
  let outer = "ok";
  try { engine.ingestAssistantReply(ctx.token, distinct(50)); } catch (err) { outer = String(err.message).slice(0, 70); }
  const s = engine.getState();
  rows.push(`${"ANALYZING_RESPONSE".padEnd(21)} ${mName.padEnd(26)} ${inner.outcome.padEnd(28)} ${(inner.changed ? "-> " + inner.phase : "=").padEnd(26)} then ingest: ${outer}; final ${s.phase}, ${s.messages.length} msgs`);
  if (outer !== "ok") problems.push(`ANALYZING_RESPONSE.${mName} from a subscriber: ingestAssistantReply then threw "${outer}"; final phase ${s.phase}, messages kept ${s.messages.length}`);
}

console.log(rows.join("\n"));
console.log("\n--- observed moves versus TRANSITIONS ---");
for (const ph of Object.keys(E.TRANSITIONS)) {
  const seen = [...(observed[ph] || [])].filter((x) => x !== ph);
  const table = E.TRANSITIONS[ph].filter((x) => x !== ph);
  const notInTable = seen.filter((x) => !table.includes(x));
  const neverSeen = table.filter((x) => !seen.includes(x));
  console.log(`${ph.padEnd(21)} seen: [${seen.join(", ")}]  in table but never produced by a method here: [${neverSeen.join(", ")}]  produced but not in table: [${notInTable.join(", ")}]`);
}
console.log("\n--- problems ---");
console.log(problems.length ? problems.join("\n") : "none");
