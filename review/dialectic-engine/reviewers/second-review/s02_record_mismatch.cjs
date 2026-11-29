// S-02: places where the record (sent, commitmentSharedAtTurn, artifact) disagrees with the payload.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const P = [{ id: "g", tiers: { long: "PROTO LONG", short: "PROTO SHORT" }, requiresCommitmentGate: true }];
const ZWSP = String.fromCharCode(0x200b);
function turn(e, text, extra) {
  const r = e.prepareOutboundPayload(Object.assign({ model: "m", userText: text }, extra || {}));
  e.ingestAssistantReply(r.requestToken, "reply to " + text + " with enough different words " + Math.random());
  return r;
}

// (a) a guess made only of characters that oneLine removes
{
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("g"); e.beginSession();
  let err = "accepted";
  try { e.submitCommitment(ZWSP + ZWSP, 80); } catch (x) { err = x.message.split(":")[0]; }
  console.log("(a) submitCommitment(two U+200B):", err, "| stored text:", JSON.stringify(e.getState().userCommitment && e.getState().userCommitment.text));
  turn(e, "first question here");
  e.shareCommitment();
  const r = turn(e, "second question here");
  const msgs = e.getState().messages;
  const sent = msgs[msgs.length - 2].sent;
  const inPayload = r.payload.messages.some((m) => m.content.includes("My guess"));
  console.log("    sent.guessShared =", sent.guessShared, "| guess line in payload =", inPayload, "| commitmentSharedAtTurn =", e.getState().commitmentSharedAtTurn);
  let perr = "accepted";
  let pin; try { pin = e.pinCorrection(String.fromCharCode(1) + ZWSP); } catch (x) { perr = x.message.split(":")[0]; }
  console.log("    pinCorrection(U+0001 U+200B):", perr, "| stored pin text:", JSON.stringify(pin && pin.text));
}

// (b) guess shared, then nothing more is sent
{
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("g"); e.beginSession(); e.submitCommitment("it is the liver", 70);
  turn(e, "first question here");
  e.shareCommitment();
  const a = e.sealSession();
  const anySent = a.transcript.some((m) => m.sent && m.sent.guessShared);
  console.log("(b) share then seal: commitmentSharedAtTurn =", a.commitmentSharedAtTurn, "| turnCount =", a.turnCount, "| any message sent with the guess =", anySent);
}

// (c) unpin after a turn: the artifact no longer holds the text the model was shown
{
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("g"); e.beginSession(); e.skipCommitment();
  const pin = e.pinCorrection("CANARY I do not own a car");
  const r = turn(e, "first question here");
  e.unpinCorrection(pin.id);
  const a = e.sealSession();
  const json = JSON.stringify(a);
  console.log("(c) payload had the pin text =", r.payload.messages[1].content.includes("CANARY"), "| sent.pinIds =", JSON.stringify(a.transcript[0].sent.pinIds),
    "| artifact.pinnedCorrections =", a.pinnedCorrections.length, "| pin text anywhere in artifact =", json.includes("CANARY"));
}

// (d) a fault keeps the typed text but not what was attached to it
{
  const e = new E.DialecticEngine({ protocols: P });
  e.selectProtocol("g"); e.beginSession(); e.skipCommitment();
  const r = e.prepareOutboundPayload({ model: "m", userText: "look at this", evidencePackets: [{ id: "a", excerpt: "EVIDENCE BODY" }], compressionTargetWords: 5 });
  e.recordProviderFault(r.requestToken, "X", "down");
  const s = e.getState();
  console.log("(d) after fault: unsentUserText =", JSON.stringify(s.unsentUserText), "| evidence kept anywhere in state =", JSON.stringify(s).includes("EVIDENCE BODY"));
}
