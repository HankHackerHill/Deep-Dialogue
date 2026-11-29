"use strict";
// R-07a. cancelInflight() takes no request token, so a cancel meant for an earlier request
// (a timeout timer that was never cleared, a second click) cancels whatever is out now.
// ingestAssistantReply and recordProviderFault both refuse a stale token; cancel cannot.
// Usage: node r07a_cancel_without_token.cjs <engine path>
const E = require(process.argv[2]);
const P = { id: "sample", title: "Sample", tiers: { long: "Long form." }, requiresCommitmentGate: false };
const e = new E.DialecticEngine({ protocols: [P] });
e.selectProtocol("sample"); e.beginSession();

const a = e.prepareOutboundPayload({ model: "m", userText: "question A" });
const timeoutForA = () => e.cancelInflight(a.requestToken); // the page passes A's token; the engine ignores it
e.ingestAssistantReply(a.requestToken, "reply to A alpha bravo charlie delta echo foxtrot golf hotel");
console.log("after A:", e.getState().phase, "messages", e.getState().messages.length);

const b = e.prepareOutboundPayload({ model: "m", userText: "question B" });
console.log("B is out:", e.getState().phase);
let out = "returned normally";
try { timeoutForA(); } catch (err) { out = err.message; }
console.log("late cancel for A ->", out, "| phase now:", e.getState().phase);
try { e.ingestAssistantReply(b.requestToken, "the reply to B that the provider did send"); out = "accepted"; } catch (err) { out = err.message; }
console.log("B's real reply ->", out);
console.log("messages:", e.getState().messages.length, "| unsentUserText:", JSON.stringify(e.getState().unsentUserText));
console.log("cancelInflight declares", e.cancelInflight.length, "parameter(s); recordProviderFault declares", e.recordProviderFault.length);
