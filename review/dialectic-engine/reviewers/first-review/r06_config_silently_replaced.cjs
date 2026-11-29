"use strict";
// R-06. A window limit the constructor does not like is silently replaced by 12.
// Usage: node r06_config_silently_replaced.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: false };
const distinct = (i) => ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"].map((w) => w + i + "x" + (i * 7 + 3)).join(" ");
console.log("configured maxWireMessages     systemCountsInWindow   engine uses   messages in the 10th request (system included)   threw");
for (const counts of [false, true]) {
  for (const w of [1, "6", "4", 1.9, 0, 2, 6]) {
    let threw = "no", uses = "-", sent = "-";
    try {
      const e = new E.DialecticEngine({ protocols: [P], maxWireMessages: w, systemCountsInWindow: counts });
      e.selectProtocol("sample"); e.beginSession();
      for (let i = 1; i <= 9; i += 1) { const r = e.prepareOutboundPayload({ model: "m", userText: "q" + i }); e.ingestAssistantReply(r.requestToken, distinct(i)); }
      uses = e.getState().maxWireMessages;
      sent = e.prepareOutboundPayload({ model: "m", userText: "last" }).payload.messages.length;
    } catch (err) { threw = err.message; }
    console.log(`${(JSON.stringify(w) + " (" + typeof w + ")").padEnd(30)} ${String(counts).padEnd(22)} ${String(uses).padEnd(13)} ${String(sent).padEnd(48)} ${threw}`);
  }
}

// The same habit with the tier: an unknown tier is not refused by selectProtocol, and a tier the
// protocol does not have sends a request with no protocol text at all.
console.log("\n--- tier ---");
{
  const e = new E.DialecticEngine({ protocols: [P] });
  let out = "returned normally";
  try { e.selectProtocol("sample", "huge"); } catch (err) { out = err.message; }
  console.log("selectProtocol('sample', 'huge') ->", out, "| tier in state:", e.getState().activeTier);
  try { e.setTier("huge"); out = "returned normally"; } catch (err) { out = err.message; }
  console.log("setTier('huge')                  ->", out);

  const SHORT_ONLY = { id: "short-only", title: "Short only", tiers: { short: "The only form this protocol has." }, requiresCommitmentGate: false };
  const x = new E.DialecticEngine({ protocols: [SHORT_ONLY] });
  try {
    x.selectProtocol("short-only"); x.beginSession();
    const req = x.prepareOutboundPayload({ model: "m", userText: "hello" });
    console.log("protocol with a short tier only, default tier:", x.getState().activeTier, "| system message has the protocol text:", req.payload.messages[0].content.includes("The only form"), "| system message has an ACTIVE PROTOCOL block:", req.payload.messages[0].content.includes("ACTIVE PROTOCOL"));
    x.ingestAssistantReply(req.requestToken, "alpha bravo charlie delta echo foxtrot golf hotel india");
    const art = x.sealSession();
    console.log("sealed artifact says: protocolId =", art.protocolId, "| tier =", art.tier);
  } catch (err) {
    console.log("protocol with a short tier only, default tier -> refused:", err.message);
  }
}
