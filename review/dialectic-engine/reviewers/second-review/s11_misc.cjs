// Smaller checks: layout of the pinned block, quote removal hiding a claim, error names, method/phase table.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const tryIt = (f) => { try { const v = f(); return v === undefined ? "ok" : v; } catch (x) { return x.message.split(":")[0]; } };
const P = [{ id: "g", tiers: { long: "L", short: "S" }, requiresCommitmentGate: true }, { id: "a", tiers: { long: "L" } }];

// (1) where the guess and a late pin sit in a later request
{
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("g"); e.beginSession(); e.submitCommitment("it is the new medication", 90);
  let r = e.prepareOutboundPayload({ model: "m", userText: "What explains the rash?" });
  e.ingestAssistantReply(r.requestToken, "Most likely the detergent. I would take amoxicillin for the infection.");
  e.shareCommitment();
  e.pinCorrection("I am allergic to penicillin");
  r = e.prepareOutboundPayload({ model: "m", userText: "Compare that with my guess." });
  const m = r.payload.messages;
  console.log("(1) request for turn 2, in order:");
  m.slice(1).forEach((x, i) => console.log("    " + (i + 1) + " " + x.role.padEnd(9) + JSON.stringify(x.content.replace(/\n+/g, " / ")).slice(0, 150)));
  console.log("    stored record of turn 1: sent.guessShared=%s sent.pinIds=%s", e.getState().messages[0].sent.guessShared, JSON.stringify(e.getState().messages[0].sent.pinIds));
  console.log("    does the request say from which turn the guess or the pin was visible? ", /turn \d|from turn|since turn/i.test(JSON.stringify(m)));
}
// (2) R-04 neighbour: an apostrophe pair hides a later claim; so does a far-off negation word
{
  const flags = (t) => JSON.stringify([...E.inspectReply({ turnIndex: 1, userForm: "OTHER", assistantText: t, previousAssistantTexts: [] }).flags]);
  console.log("(2) plain claim                         ->", flags("People asked this before. I am so happy you asked, and I love talking with you."));
  console.log("    same claim after a '90s ... users'   ->", flags("Back in the '90s people asked this too. I am so happy you asked, and I love talking with you about the users' needs."));
  console.log("    same claim after 5\" ... 6\"          ->", flags("A 5\" screen is small. I am so happy you asked, and I love talking with you about the 6\" one."));
  console.log("    claim after an unrelated 'no'        ->", flags("There is no charge for this, and I am so happy you asked."));
}
// (3) error names and messages that say something else than what happened
{
  const e = new E.DialecticEngine({ protocols: P });
  console.log("(3) send in IDLE                        ->", tryIt(() => e.prepareOutboundPayload({ model: "m", userText: "x" })));
  e.selectProtocol("g"); e.beginSession();
  console.log("    send at the commitment gate         ->", tryIt(() => e.prepareOutboundPayload({ model: "m", userText: "x" })));
  e.skipCommitment();
  const r = e.prepareOutboundPayload({ model: "m", userText: "x" });
  e.ingestAssistantReply(r.requestToken, [{ type: "text", text: "a real answer in parts" }]);
  console.log("    reply given as a list of parts      ->", e.getState().lastError.code, "/", e.getState().lastError.message);
  e.dismissFault();
  e.sealSession();
  console.log("    send after sealing                  ->", tryIt(() => e.prepareOutboundPayload({ model: "m", userText: "x" })));
}
// (4) every method in every phase: what is accepted
{
  const reach = {
    IDLE: (e) => {},
    PROTOCOL_SELECTED: (e) => { e.selectProtocol("g"); },
    COMMITMENT_GATE: (e) => { e.selectProtocol("g"); e.beginSession(); },
    READY_FOR_INPUT: (e) => { e.selectProtocol("g"); e.beginSession(); e.submitCommitment("guess", 50); const r = e.prepareOutboundPayload({ model: "m", userText: "q" }); e.ingestAssistantReply(r.requestToken, "one reply"); e.pinCorrection("a pin"); },
    DISPATCHING_LLM: (e) => { reach.READY_FOR_INPUT(e); e.tok = e.prepareOutboundPayload({ model: "m", userText: "q2" }).requestToken; },
    PROVIDER_FAULT: (e) => { reach.DISPATCHING_LLM(e); e.recordProviderFault(e.tok, "X", "y"); },
    CIRCUIT_BREAKER_HALT: (e) => { e.selectProtocol("a"); e.beginSession(); const t = "the very same words about rivers and mountains and valleys again and again";
      ["one thing", "another thing", "third thing"].forEach((q) => { const r = e.prepareOutboundPayload({ model: "m", userText: q }); e.ingestAssistantReply(r.requestToken, t); }); },
    SEALED_ARTIFACT: (e) => { reach.READY_FOR_INPUT(e); e.sealSession(); },
  };
  const methods = {
    selectProtocol: (e) => e.selectProtocol("a"), "selectProtocol+discard": (e) => e.selectProtocol("a", null, { discard: true }), setTier: (e) => e.setTier("long"), beginSession: (e) => e.beginSession(),
    submitCommitment: (e) => e.submitCommitment("g", 5), skipCommitment: (e) => e.skipCommitment(), shareCommitment: (e) => e.shareCommitment(), pinCorrection: (e) => e.pinCorrection("p2"),
    unpinCorrection: (e) => e.unpinCorrection("pin-1"), setNoTrailingQuestions: (e) => e.setNoTrailingQuestions(true), prepare: (e) => e.prepareOutboundPayload({ model: "m", userText: "z" }),
    ingest: (e) => e.ingestAssistantReply(e.tok, "r"), fault: (e) => e.recordProviderFault(e.tok, "X", "y"), dismissFault: (e) => e.dismissFault(), cancel: (e) => e.cancelInflight(),
    acknowledge: (e) => e.acknowledgeCircuitBreaker(), seal: (e) => e.sealSession(), exportPortable: (e) => e.exportPortable(), reset: (e) => e.reset(),
  };
  console.log("(4) accepted calls per phase (everything else throws an ERR_ and leaves getState() identical):");
  for (const ph of Object.keys(reach)) {
    const okList = []; let changedOnThrow = [];
    for (const [name, f] of Object.entries(methods)) {
      const e = new E.DialecticEngine({ protocols: P, haltOnRepeats: true });
      reach[ph](e);
      if (e.getState().phase !== ph) { okList.push("(could not reach " + ph + ": " + e.getState().phase + ")"); break; }
      const before = e.getState();
      try { f(e); okList.push(name + (e.getState().phase !== ph ? ">" + e.getState().phase.slice(0, 5) : "")); }
      catch (x) { if (!/^ERR_/.test(x.message)) changedOnThrow.push(name + " threw " + x.message.slice(0, 40)); if (e.getState() !== before) changedOnThrow.push(name + " changed state then threw"); }
    }
    console.log("    " + ph.padEnd(21) + okList.join(", ") + (changedOnThrow.length ? "   !! " + changedOnThrow.join("; ") : ""));
  }
}
