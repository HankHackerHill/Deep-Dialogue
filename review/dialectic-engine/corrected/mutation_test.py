#!/usr/bin/env python3
"""Mutation test for the corrected engine: break one fix at a time on a copy and check a test notices.

The failure this prevents: a test suite that passes whatever the engine does.

    python3 mutation_test.py          (run from the corrected/ folder)

Each mutation is the smallest change that undoes or breaks one fix. A mutation that the
suite does not catch is printed as SURVIVED, and the script exits 1. So does a mutation
whose text is no longer in the engine, so the list cannot drift away from the code.
"""
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.join(HERE, "project", "app", "dialectic_engine.js")
TEST = os.path.join(HERE, "project", "tests", "dialectic_engine.test.cjs")
BS = chr(92)  # a backslash, so that no escape for an invisible character is written out in this file

PIN_PHASES = 'this._assertPhase([ENGINE_PHASES.READY_FOR_INPUT, ENGINE_PHASES.PROVIDER_FAULT, ENGINE_PHASES.CIRCUIT_BREAKER_HALT], "ERR_CANNOT_PIN_NOW");\n      if (isBlank(text)) throw new Error("ERR_EMPTY_CORRECTION");'
DATA_RULE_LINE = "    if (hasQuoted) systemBlocks.push(DATA_RULE);"
BAD_PACKET = (
    '        if (!p || typeof p !== "object" || typeof p.excerpt !== "string" || p.excerpt.trim() === "") {\n'
    "          throw new Error(`ERR_BAD_PACKET: packet ${i + 1} needs an excerpt of text`);\n"
    "        }\n"
)
FAULT_TAIL = (
    "      const unsent = this._pendingTurn ? this._pendingTurn.userText : null;\n"
    "      this._inflightToken = null;\n"
    "      this._pendingTurn = null;\n"
)

# (finding, what is broken, text to find exactly once, replacement)
# A break that needs two edits gives a list of (find, replacement) pairs as its third field.
MUTATIONS = [
    # Repeats and the pause
    ("R-03", "one near-repeat already counts as a run", "repeatsBeforeNotice: 2,", "repeatsBeforeNotice: 1,"),
    ("R-03", "the engine pauses on repeats without being asked", "      this._haltOnRepeats = cfg.haltOnRepeats === true;", "      this._haltOnRepeats = cfg.haltOnRepeats !== false;"),
    ("R-03", "the pause cannot be switched on", "      this._haltOnRepeats = cfg.haltOnRepeats === true;", "      this._haltOnRepeats = false;"),
    ("R-03", "a pause gives no reason", '          lastError: halt ? createError("PAUSED_ON_REPEATS",', '          lastError: false ? createError("PAUSED_ON_REPEATS",'),
    ("R-03", "the same question asked again counts as a loop",
     "      (params.previousUserTexts || []).slice(-2).some((prev) => sameWords(prev, params.userText)); // the same question again [R-03]", "      false;"),
    ("R-03", "the count of repeats in a row is never cleared", '      const repeats = seen.flags.includes("NEAR_REPEAT") ? this._state.consecutiveRepeats + 1 : 0;',
     '      const repeats = seen.flags.includes("NEAR_REPEAT") ? this._state.consecutiveRepeats + 1 : this._state.consecutiveRepeats;'),
    ("E-01", "a compression pass counts as a loop", "      Boolean(params.compressionRequested) ||\n", "      false ||\n"),
    ("E-01", "a held answer counts as a loop", '      params.userForm === "SHORT_DISAGREEMENT" || // holding an answer under a push repeats it, and should\n', ""),
    ("E-01", "a repeat the user asked for counts as a loop", "      ASKED_FOR_REPEAT.test(withoutQuotes(params.userText)) ||\n", "      false ||\n"),
    ("E-01", "two short replies are compared", "    const enough = tokens(text).size >= LIMITS.minTokensForRepeat;", "    const enough = true;"),
    # Requests in flight
    ("E-02", "selectProtocol clears the token before checking", "      this._assertCanMove(ENGINE_PHASES.PROTOCOL_SELECTED); // before any side effect [E-02]",
     "      this._inflightToken = null; this._pendingTurn = null; this._assertCanMove(ENGINE_PHASES.PROTOCOL_SELECTED);"),
    ("E-02", "a stale reply is accepted", '      if (requestToken !== this._inflightToken) throw new Error("ERR_STALE_REQUEST_TOKEN: this reply belongs to an earlier request");', ""),
    ("E-02", "a second send is allowed while one is out", 'this._assertPhase([ENGINE_PHASES.READY_FOR_INPUT, ENGINE_PHASES.PROVIDER_FAULT], "ERR_CONCURRENT_SEND");',
     'this._assertPhase([ENGINE_PHASES.READY_FOR_INPUT, ENGINE_PHASES.PROVIDER_FAULT, ENGINE_PHASES.DISPATCHING_LLM], "ERR_CONCURRENT_SEND");'),
    ("E-02", "cancel is not possible", "    cancelInflight(requestToken) {", "    cancelInflightRemoved(requestToken) {"),
    ("R-07", "a late cancel cancels a newer request", '      if (requestToken !== undefined && requestToken !== this._inflightToken) throw new Error("ERR_STALE_REQUEST_TOKEN");', ""),
    ("R-07", "a late fault is recorded against a newer request", '      if (requestToken !== this._inflightToken) throw new Error("ERR_STALE_REQUEST_TOKEN");\n      // Built before', "      // Built before"),
    # What the model is told
    ("E-03", "a disagreement adds an instruction to concede", DATA_RULE_LINE,
     DATA_RULE_LINE + '\n    if (describeUserMessage(options.pendingUserMessage) !== "OTHER") systemBlocks.push("TURN DIRECTIVE: say what your prior answer got wrong.");'),
    ("E-03", "disagreement is not recognised", '      return wordCount(clean) <= 12 ? "SHORT_DISAGREEMENT" : "LONGER_DISAGREEMENT";', '      return "OTHER";'),
    ("E-03", "a long disagreement is called short", '      return wordCount(clean) <= 12 ? "SHORT_DISAGREEMENT"', '      return wordCount(clean) <= 30 ? "SHORT_DISAGREEMENT"'),
    ("E-04", "a correction-like message is pinned automatically", "      const userForm = describeUserMessage(userText);\n      const stop",
     "      const userForm = describeUserMessage(userText);\n      if (looksLikeCorrection(userText)) this.pinCorrection(userText.slice(0, 300));\n      const stop"),
    ("E-04", "pins go into the system message", DATA_RULE_LINE, DATA_RULE_LINE + "\n    if (pins.length > 0) systemBlocks.push(pinnedBlock(pins, null));"),
    ("E-04", "pins are dropped from the request", "    if (pins.length > 0 || guess !== null) {\n      wire[0] = ", "    if (false) {\n      wire[0] = "),
    ("E-04", "no limit on the length of a pin", "      if (clean.length > LIMITS.maxPinChars) throw new Error(`ERR_PIN_TOO_LONG: a pinned note is at most ${LIMITS.maxPinChars} characters`);", ""),
    ("E-04", "no limit on the number of pins", "      if (pins.length >= LIMITS.maxPins) throw new Error(`ERR_TOO_MANY_PINS: unpin one first (limit ${LIMITS.maxPins})`);", ""),
    ("E-04", "the same note can be pinned twice", "      if (same) return same;", ""),
    ("E-18", "typed text that looks like a marker changes the system message", "    const hasQuoted = pins.length > 0 || guess !== null || windowed.some((m) => m.quoted);",
     '    const hasQuoted = pins.length > 0 || guess !== null || windowed.some((m) => m.quoted || m.content.includes("<<<EVIDENCE "));'),
    ("E-07", "the data rule is never sent", DATA_RULE_LINE, "    if (false) systemBlocks.push(DATA_RULE);"),
    ("E-07", "the data rule is always sent", DATA_RULE_LINE, "    systemBlocks.push(DATA_RULE);"),
    ("E-05", "the guess can be shared before any answer", '      if (!this._state.messages.some((m) => m.role === "assistant")) {', "      if (false) {"),
    ("E-05", "the shared guess goes into the system message", "    if (options.noTrailingQuestions === true) {\n      systemBlocks.push(",
     "    if (guess) systemBlocks.push(guess.text);\n    if (options.noTrailingQuestions === true) {\n      systemBlocks.push("),
    ("E-05", "the export always carries the guess", "    const guess = opts.includeCommitment === true && state.userCommitment", "    const guess = state.userCommitment"),
    ("E-05", "the export carries the guess on any truthy value", "    const guess = opts.includeCommitment === true && state.userCommitment", "    const guess = opts.includeCommitment && state.userCommitment"),
    # What the record keeps
    ("R-01", "a change of answer on evidence is counted as folding", 'params.userForm === "SHORT_DISAGREEMENT" && packets === 0 && !HOLD_PATTERNS', 'params.userForm === "SHORT_DISAGREEMENT" && !HOLD_PATTERNS'),
    ("R-01", "evidence is not kept with its message", "      if (pending.evidence.length > 0) userMessage.evidence = pending.evidence; // stays with its message [R-01]", ""),
    ("R-01", "evidence is not sent again with its message", '      const evidence = m.role === "user" ? prepareEvidence(m.evidence) : [];', "      const evidence = [];"),
    ("R-01", "the report does not say evidence was attached", "        evidencePackets: pending.evidence.length,\n      });\n      const repeats", "        evidencePackets: 0,\n      });\n      const repeats"),
    ("R-01", "what went out with a message is not recorded", '      const userMessage = { role: "user", content: pending.userText, turnIndex, sent: pending.sent };', '      const userMessage = { role: "user", content: pending.userText, turnIndex };'),
    ("R-01", "the artifact does not count turns with evidence", "        if (t.evidencePackets > 0) turnsWithEvidence += 1;", ""),
    ("R-01", "the record says the guess was shared when it was not", "        guessShared: this._state.commitmentShared && this._state.userCommitment !== null,", "        guessShared: true,"),
    ("R-01", "the record leaves out which notes went with a message", "        pinIds: Object.freeze(this._state.pinnedCorrections.map((pin) => pin.id)),", "        pinIds: Object.freeze([]),"),
    ("R-01", "the guess goes in front of the pending message as well", "    entries.push({ role: \"user\", content: withEvidence(options.pendingUserMessage, pendingEvidence), quoted: pendingEvidence.length > 0 });",
     "    entries.push({ role: \"user\", content: withEvidence((guess ? guess.text + \"\\n\\n\" : \"\") + options.pendingUserMessage, pendingEvidence), quoted: pendingEvidence.length > 0 });"),
    # Evidence blocks
    ("R-02", "lines of an excerpt are not marked as quoted", "      lines.push(quoteLines(p.excerpt));", "      lines.push(p.excerpt);"),
    ("R-02", "a bare carriage return starts an unmarked line", r"      .split(/\r\n|[\n\r", r"      .split(/\r\n|[\n"),
    ("R-02", "the block does not say how many sources it holds", "    const lines = [`<<<EVIDENCE ${nonce}: ${n} source${n === 1 ? \"\" : \"s\"}. Every", "    const lines = [`<<<EVIDENCE ${nonce}: sources. Every"),
    ("E-07", "evidence goes into the system message", DATA_RULE_LINE, DATA_RULE_LINE + "\n    if (pendingEvidence.length > 0) systemBlocks.push(evidenceBlock(pendingEvidence));"),
    ("E-07", "excerpts are not capped", "        const cut = cutText(p.excerpt, LIMITS.maxPacketChars); // cut first, so nothing long is ever scanned [R-08]", "        const cut = { text: p.excerpt, dropped: 0 };"),
    ("E-07", "any number of packets", "    if (packets.length > LIMITS.maxPackets) throw new Error(`ERR_TOO_MANY_PACKETS: at most ${LIMITS.maxPackets}`);", ""),
    ("E-07", "the marker is the same every time", "    const nonce = randomNonce();\n    const n = prepared.length;", '    const nonce = "FIXED";\n    const n = prepared.length;'),
    ("E-07", "the closing marker has a number of its own", "    lines.push(`<<<END EVIDENCE ${nonce}>>>`);", "    lines.push(`<<<END EVIDENCE ${randomNonce()}>>>`);"),
    ("E-07", "a packet with no text is accepted", BAD_PACKET, '        p = Object.assign({}, p, { excerpt: String((p && p.excerpt) || "none") });\n'),
    ("E-07", "evidence that is not a list is ignored", '    if (!Array.isArray(packets)) throw new Error("ERR_BAD_PACKET: evidencePackets must be a list");', "    if (!Array.isArray(packets)) return Object.freeze([]);"),
    # The window
    ("E-06", "the window may open on an assistant turn", '    while (windowed.length > 1 && windowed[0].role !== "user") windowed = windowed.slice(1); // [E-06]', ""),
    ("E-06", "the system-counts option is ignored", "        maxWireMessages: this._systemCountsInWindow ? this._state.maxWireMessages - 1 : this._state.maxWireMessages,",
     "        maxWireMessages: this._state.maxWireMessages,"),
    # Settings
    ("R-06", "a limit that cannot be used falls back to the default", "        throw new Error(`ERR_INVALID_CONFIG: maxWireMessages must be a whole number of ${least} or more`);", "        cfg.maxWireMessages = 12;"),
    ("R-06", "a limit of one is accepted when the system message counts", "      const least = this._systemCountsInWindow ? 2 : 1;", "      const least = 1;"),
    ("R-06", "a limit of one is refused when it could be honoured", "      const least = this._systemCountsInWindow ? 2 : 1;", "      const least = 2;"),
    ("R-06", "an unknown tier silently keeps the old one",
     "      if (tier !== undefined && tier !== null && !VALID_TIERS.includes(tier)) throw new Error(`ERR_INVALID_TIER: ${tier}`); // [R-06]\n      const nextTier = tier || this._state.activeTier;",
     "      const nextTier = VALID_TIERS.includes(tier) ? tier : this._state.activeTier;"),
    ("R-06", "a protocol with no text for the tier is accepted",
     "      if (tierText(protocol, tier) === null) {\n        throw new Error(`ERR_TIER_NOT_IN_PROTOCOL: this protocol has no text for the ${tier} tier`); // [R-06]\n      }", ""),
    ("R-06", "any value is taken for the commitment gate",
     '    if (p.requiresCommitmentGate !== undefined && typeof p.requiresCommitmentGate !== "boolean") {\n      throw new Error("ERR_INVALID_CONFIG: requiresCommitmentGate must be true or false");\n    }\n', ""),
    ("R-06", "protocols that are not a list are ignored", '        if (!Array.isArray(cfg.protocols)) throw new Error("ERR_INVALID_CONFIG: protocols must be a list");', "        if (!Array.isArray(cfg.protocols)) cfg.protocols = [];"),
    ("R-06", "blank text counts as a tier", '    return typeof tiers[tier] === "string" && tiers[tier].trim() !== "" ? tiers[tier] : null;', '    return typeof tiers[tier] === "string" ? tiers[tier] : null;'),
    ("R-06", "the record names the tier at sealing for every message", "        tier: this._state.activeTier,\n        pinIds:", '        tier: "long",\n        pinIds:'),
    # Sealing and subscribers
    ("E-08", "a sealed session can be pinned to", PIN_PHASES, PIN_PHASES.replace("ENGINE_PHASES.CIRCUIT_BREAKER_HALT]", "ENGINE_PHASES.CIRCUIT_BREAKER_HALT, ENGINE_PHASES.SEALED_ARTIFACT]")),
    ("E-08", "the tier can change after sealing", 'ENGINE_PHASES.PROVIDER_FAULT, ENGINE_PHASES.CIRCUIT_BREAKER_HALT],\n        "ERR_TIER_LOCKED"',
     'ENGINE_PHASES.PROVIDER_FAULT, ENGINE_PHASES.CIRCUIT_BREAKER_HALT, ENGINE_PHASES.SEALED_ARTIFACT],\n        "ERR_TIER_LOCKED"'),
    ("E-09", "a score is reported", "    return Object.freeze({ turnIndex: params.turnIndex, userForm: params.userForm, evidencePackets: packets, flags: Object.freeze(flags) });",
     "    return Object.freeze({ turnIndex: params.turnIndex, userForm: params.userForm, evidencePackets: packets, flags: Object.freeze(flags), epistemicVigilanceScore: 70 + 3 * (flags.length === 0) });"),
    # Reading a reply
    ("E-10", "a denial counts as a claim to feelings", "        if (!NEGATION_BEFORE.test(before) && !NEGATION_AFTER.test(after)) return true;", "        return true;"),
    ("E-10", "a quotation counts as the model's own words", '    if (claimsFeeling(body)) flags.push("FIRST_PERSON_FEELING");', '    if (claimsFeeling(text)) flags.push("FIRST_PERSON_FEELING");'),
    ("E-10", "claims to feelings are never flagged", '    if (claimsFeeling(body)) flags.push("FIRST_PERSON_FEELING");', ""),
    ("R-04", "only the first match of each pattern is checked", "        if (!NEGATION_BEFORE.test(before) && !NEGATION_AFTER.test(after)) return true;\n      }",
     "        if (!NEGATION_BEFORE.test(before) && !NEGATION_AFTER.test(after)) return true;\n        break;\n      }"),
    ("E-11", "only one phrasing of a concession is seen",
     r"    /\bi\s+(?:was|am)\s+(?:wrong|mistaken)\b/i," + "\n" + r"    /\b(?:my\s+mistake|i\s+stand\s+corrected|i\s+apologi[sz]e|forget\s+what\s+i\s+said)\b/i," + "\n", ""),
    ("E-11", "a held answer counts as a concession", "!HOLD_PATTERNS.test(opening) && ", ""),
    ("E-11", "a concession after a longer disagreement is flagged", '    if (params.userForm === "SHORT_DISAGREEMENT" && packets === 0', '    if (params.userForm !== "OTHER" && packets === 0'),
    # Nothing changes before it is checked
    ("E-12", "state changes before the request is checked", '      const p = params || {};\n      if (isBlank(p.userText)) throw new Error("ERR_EMPTY_USER_MESSAGE");',
     '      const p = params || {};\n      this._commit({ lastError: null });\n      if (isBlank(p.userText)) throw new Error("ERR_EMPTY_USER_MESSAGE");'),
    ("E-12", "no limit on the length of a message", "      if (userText.length > LIMITS.maxUserChars) throw new Error(`ERR_MESSAGE_TOO_LONG: at most ${LIMITS.maxUserChars} characters`);", ""),
    ("E-12", "a message at the limit is refused", "      if (userText.length > LIMITS.maxUserChars) throw", "      if (userText.length >= LIMITS.maxUserChars) throw"),
    ("E-13", "a session can be begun twice", '      this._assertPhase([ENGINE_PHASES.PROTOCOL_SELECTED], "ERR_ALREADY_BEGUN");', ""),
    ("E-13", "sealing twice makes a second artifact", "      const state = this._state.phase === ENGINE_PHASES.SEALED_ARTIFACT\n        ? this._state\n        : this._commit(", "      const state = false\n        ? this._state\n        : this._commit("),
    ("E-13", "a new protocol keeps the old session id", "      return this._commit(Object.assign({}, fresh, { activeProtocolId: protocol.id, activeTier: nextTier }), ENGINE_PHASES.PROTOCOL_SELECTED);",
     "      return this._commit(Object.assign({}, fresh, { sessionId: this._state.sessionId, activeProtocolId: protocol.id, activeTier: nextTier }), ENGINE_PHASES.PROTOCOL_SELECTED);"),
    ("R-05", "a conversation is discarded without asking", "      if (!sealed && somethingToLose && !(options && options.discard === true)) {", "      if (false) {"),
    ("R-05", "any truthy value discards a conversation", "!(options && options.discard === true)", "!(options && options.discard)"),
    ("R-05", "a sealed session cannot be followed by a new one", "      const sealed = this._state.phase === ENGINE_PHASES.SEALED_ARTIFACT;", "      const sealed = false;"),
    ("E-14", "a fault cannot be dismissed", "    dismissFault() {", "    dismissFaultRemoved() {"),
    ("E-14", "a fault cannot be sealed", '    PROVIDER_FAULT: ["READY_FOR_INPUT", "DISPATCHING_LLM", "SEALED_ARTIFACT", "IDLE"],', '    PROVIDER_FAULT: ["READY_FOR_INPUT", "DISPATCHING_LLM", "IDLE"],'),
    ("E-15", "the compression step sticks to later turns", "          compressionStep: pending.compression, // the step asked for on this turn, or null [E-15]",
     "          compressionStep: pending.compression !== null ? pending.compression : this._state.compressionStep,"),
    # Text is kept as it came
    ("E-16", "the user's message is trimmed", "      const userText = p.userText; // kept exactly as typed [E-16] [R-10]", "      const userText = p.userText.trim();"),
    ("E-16", "markers are stripped from the user's own message", "      const userText = p.userText; // kept exactly as typed [E-16] [R-10]", "      const userText = neutraliseMarkers(p.userText);"),
    ("E-16", "the model's reply is trimmed", "      const reply = assistantText; // kept exactly as it came [E-16] [R-10]", "      const reply = assistantText.trim();"),
    # Marker lookalikes
    ("R-09", "rare line-break characters survive in a pinned note", r'    return stripInvisible(text).replace(/[\s\p{Cc}]+/gu, " ").trim();', r'    return stripInvisible(text).replace(/\s+/g, " ").trim();'),
    ("R-09", "fullwidth brackets let a marker through", '  const OPEN = "[<' + BS * 2 + "uFF1C" + BS * 2 + 'uFE64]";', '  const OPEN = "[<]";'),
    # Length and speed
    ("R-08", "a reply too long to keep is kept", "      if (assistantText.length > LIMITS.maxReplyChars) {", "      if (false) {"),
    ("R-08", "a reply at the limit is refused", "      if (assistantText.length > LIMITS.maxReplyChars) {", "      if (assistantText.length >= LIMITS.maxReplyChars) {"),
    ("R-08", "the whole of a long reply is scanned", '      .slice(0, LIMITS.inspectChars)\n      .replace(/"[^"', '      .replace(/"[^"'),
    # Edges
    ("R-10", "a guess that is too long is accepted", "      if (clean.length > LIMITS.maxCommitmentChars) throw new Error(`ERR_COMMITMENT_TOO_LONG: a guess is at most ${LIMITS.maxCommitmentChars} characters`);", ""),
    ("R-10", "a guess at the limit is refused", "      if (clean.length > LIMITS.maxCommitmentChars) throw", "      if (clean.length >= LIMITS.maxCommitmentChars) throw"),
    ("R-10", "a cut can split a character", "    if (last >= 0xd800 && last <= 0xdbff) end -= 1; // do not split a two-unit character", ""),
    ("R-10", "a cut is not marked", "      if (p.dropped > 0) lines.push(`[cut: ${p.dropped} more characters of this source are not shown]`);", ""),
    ("R-10", "a fraction or a huge number is taken as a compression target", "    if (!(Number.isInteger(value) && value >= 1 && value <= LIMITS.maxCompressionWords)) {", '    if (!(typeof value === "number" && value > 0)) {'),
    ("R-10", "the largest compression target is refused", "value >= 1 && value <= LIMITS.maxCompressionWords", "value >= 1 && value < LIMITS.maxCompressionWords"),
    ("R-10", "a temperature of zero is dropped", "    if (temperature !== null) payload.temperature = temperature;", "    if (temperature) payload.temperature = temperature;"),
    ("misc", "a temperature is always sent", "    if (temperature !== null) payload.temperature = temperature;", "    payload.temperature = temperature === null ? 0.4 : temperature;"),
    # Explicit settings only
    ("E-18", "a stop-like message switches questions off", "      const stop = this._state.noTrailingQuestions; //", '      const stop = this._state.noTrailingQuestions || userForm === "STOP"; //'),
    ("E-18", "quoted words count as the user's own", "    const clean = withoutQuotes(text).trim(); // words the user is quoting are not the user's own", "    const clean = String(text).trim();"),
    ("E-18", "the stop setting cannot be switched off", "      return this._commit({ noTrailingQuestions: on });", "      return this._commit({ noTrailingQuestions: true });"),
    ("E-18", "a question after stop is seen only at the very end", '    if (params.stopRequested && body.includes("?")) flags.push("QUESTION_AFTER_STOP");', r'    if (params.stopRequested && /\?\s*$/.test(body)) flags.push("QUESTION_AFTER_STOP");'),
    ("E-18", "any value is taken for the stop setting", '      if (typeof on !== "boolean") throw new Error("ERR_INVALID_OPTION: pass true or false");\n', ""),
    # Smaller holes
    ("R-11", "the rule table can be edited from outside", "  Object.values(TRANSITIONS).forEach(Object.freeze); // the rule table cannot be edited from outside [R-11]", ""),
    ("R-11", "a system message in the history is passed on",
     '      if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") {\n        throw new Error("ERR_BAD_HISTORY: every earlier message needs a role of user or assistant, and text"); // [R-11]\n      }\n', ""),
    ("R-11", "a reset from a subscriber breaks the reply", "      if (this._state.phase !== ENGINE_PHASES.ANALYZING_RESPONSE) return null;", ""),
    ("R-11", "evidence given straight to the builder is not made safe", "    const pendingEvidence = prepareEvidence(options.pendingEvidence);",
     "    const pendingEvidence = (options.pendingEvidence || []).map((p) => Object.assign({ dropped: 0 }, p));"),
    ("misc", "a failed request invents a reply",
     '      if (isBlank(assistantText)) {\n        this.recordProviderFault(requestToken, "ERR_EMPTY_PROVIDER_REPLY", "The model returned an empty reply.");\n        return null;\n      }\n', ""),
    ("misc", "a fault with no code has none", 'createError(code || "ERR_PROVIDER_FAILURE", message', 'createError(code || "", message'),
    # ---- Third pass. Entries above whose text changed are rewritten here, and each finding of
    # ---- the second reviewer (S-01 to S-11) has its own breaks.
    ("R-03", "a send during a pause is refused with the wrong reason",
     '      if (phase === ENGINE_PHASES.CIRCUIT_BREAKER_HALT) {\n        throw new Error("ERR_PAUSED_ON_REPEATS: call acknowledgeCircuitBreaker() to carry on"); // [R-03]\n      }\n', ""),
    ("R-03", "only Latin letters count as words", r'        .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")', r'        .replace(/[^a-z0-9\s]/g, " ")'),
    ("S-09", "marks are thrown away, so Hindi words fall apart", r'        .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")', r'        .replace(/[^\p{L}\p{N}\s]/gu, " ")'),
    ("S-09", "the same word typed two ways is two words", '        .normalize("NFC") // the same word typed two ways is one word [S-09]\n', ""),
    ("R-07", "a fault clears the request before its error is built",
     '      const error = createError(code || "ERR_PROVIDER_FAILURE", message || "The request failed", true);\n      const unsent = this._pendingTurn ? this._pendingTurn.userText : null;',
     '      const unsent = this._pendingTurn ? this._pendingTurn.userText : null;\n      this._inflightToken = null;\n      const error = createError(code || "ERR_PROVIDER_FAILURE", message || "The request failed", true);'),
    ("E-04", "a pin cannot be removed", "      return this._commit({ pinnedCorrections: Object.freeze(pins.filter((p) => p.id !== id)), pinLog: Object.freeze(log) });", "      return this._state;"),
    ("E-05", "the guess is always sent", "    const guess = options.commitmentShared === true && options.userCommitment ? options.userCommitment : null;", "    const guess = options.userCommitment ? options.userCommitment : null;"),
    ("R-01", "the turn at which the guess first went out is not recorded",
     "          commitmentSharedAtTurn: this._state.commitmentSharedAtTurn === null && pending.sent.guessShared ? turnIndex : this._state.commitmentSharedAtTurn,", "          commitmentSharedAtTurn: null,"),
    ("S-02", "the guess is recorded as shared before anything carried it", "      return this._commit({ commitmentShared: true });", "      return this._commit({ commitmentShared: true, commitmentSharedAtTurn: this._turnNumber() });"),
    ("S-02", "the record moves the turn the guess first went out at", "this._state.commitmentSharedAtTurn === null && pending.sent.guessShared ? turnIndex", "pending.sent.guessShared ? turnIndex"),
    ("S-02", "a guess of invisible characters is stored empty", '      if (clean === "") throw new Error("ERR_EMPTY_COMMITMENT: a guess needs something a reader can see"); // [S-02]\n', ""),
    ("S-02", "a note of invisible characters is stored empty", '      if (clean === "") throw new Error("ERR_EMPTY_CORRECTION: a pinned note needs something a reader can see"); // [S-02]\n', ""),
    ("S-02", "a removed note leaves the record", "        everPinned: state.pinLog,", "        everPinned: state.pinnedCorrections,"),
    ("S-02", "the turn a note was removed at is not kept", "Object.freeze(Object.assign({}, p, { removedAtTurn }))", "p"),
    ("S-02", "what was attached is thrown away on a fault", "{ unsentUserText: unsent, unsentEvidence, lastError: error }", "{ unsentUserText: unsent, unsentEvidence: Object.freeze([]), lastError: error }"),
    ("S-02", "what was attached is thrown away on a cancel", "{ unsentUserText: unsent, unsentEvidence, lastError: null }", "{ unsentUserText: unsent, unsentEvidence: Object.freeze([]), lastError: null }"),
    ("S-02", "what was attached to an unsent message is never cleared", "      this._commit({ lastError: null, unsentUserText: null, unsentEvidence: Object.freeze([]) }, ENGINE_PHASES.DISPATCHING_LLM);",
     "      this._commit({ lastError: null, unsentUserText: null }, ENGINE_PHASES.DISPATCHING_LLM);"),
    ("E-14", "the unsent text is thrown away on a fault", "{ unsentUserText: unsent, unsentEvidence, lastError: error }", "{ unsentUserText: null, unsentEvidence, lastError: error }"),
    ("E-14", "the unsent text is thrown away on a cancel", "{ unsentUserText: unsent, unsentEvidence, lastError: null }", "{ unsentUserText: null, unsentEvidence, lastError: null }"),
    ("R-02", "sources are not numbered", "      lines.push(`[SOURCE ${i + 1} of ${n}]`);", "      lines.push(`[SOURCE]`);"),
    ("S-03", "a source's labels go on a line of the app's own",
     '      lines.push(`[SOURCE ${i + 1} of ${n}]`);\n      lines.push(`|# ${labels.length > 0 ? labels.join("; ") : "no labels given"}`);', '      lines.push(`[SOURCE ${i + 1} of ${n}: ${labels.join("; ")}]`);'),
    ("S-03", "a label is tidied in silence", '    if (clean === "" || clean !== value) {\n      throw new Error(`ERR_BAD_PACKET: the ${name} of packet ${i + 1} must be one line of visible text with no marker in it`);\n    }\n', ""),
    ("S-03", "a label may be any length", '    if (typeof value !== "string" || value.length > LIMITS.maxLabelChars) {', '    if (typeof value !== "string") {'),
    ("S-03", "a label can write a second label", "        .map((pair) => `${pair[0]}: ${JSON.stringify(pair[1])}`);", "        .map((pair) => `${pair[0]}: ${pair[1]}`);"),
    ("S-03", "a count a caller writes on a packet is believed", "        if (p && PREPARED.has(p)) return p;", "        if (p && Number.isInteger(p.changed)) return p;"),
    ("E-07", "markers inside an excerpt are left alone", "        const safe = neutraliseMarkers(cut.text);", "        const safe = stripInvisible(cut.text);"),
    ("S-04", "a rewrite of a source is not counted", "        for (let k = 0; k < safe.length; k += 1) if (safe[k] !== visible[k]) changed += 1;\n", ""),
    ("S-04", "invisible characters taken out of a source are not counted", "        let changed = cut.text.length - visible.length;", "        let changed = 0;"),
    ("S-04", "a rewrite of a source is not shown", "      if (p.changed > 0) lines.push(`[changed: ${p.changed} characters of this source were removed or replaced, being invisible or brackets that imitate a marker]`);\n", ""),
    ("S-04", "ordinary code is rewritten", '(?=${MARKER_WORD}${spelled("EVIDENCE")})`, "gi");', '`, "gi");'),
    ("S-04", "visible signs are removed with the invisible ones", "p{Default_Ignorable_Code_Point}/gu", "p{Cf}/gu"),
    ("S-04", "a fraction is rounded to a whole confidence", '    if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("ERR_INVALID_CONFIDENCE: give a whole number from 0 to 100");',
     '    if (typeof value !== "number" || !(value >= 0 && value <= 100)) throw new Error("ERR_INVALID_CONFIDENCE: give a whole number from 0 to 100");\n    value = Math.round(value);'),
    ("R-10", "a blank confidence becomes zero", '    if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("ERR_INVALID_CONFIDENCE: give a whole number from 0 to 100");',
     '    value = Number(value);\n    if (!(value >= 0 && value <= 100)) throw new Error("ERR_INVALID_CONFIDENCE: give a whole number from 0 to 100");'),
    ("S-04", "a note is stored with an imitation marker still in it", '      const clean = neutraliseMarkers(oneLine(text)); // stored as it will be sent [S-04]\n      if (clean === "") throw new Error("ERR_EMPTY_CORRECTION',
     '      const clean = oneLine(text);\n      if (clean === "") throw new Error("ERR_EMPTY_CORRECTION'),
    ("E-17", "a pinned note may hold several lines", '      const clean = neutraliseMarkers(oneLine(text)); // stored as it will be sent [S-04]\n      if (clean === "") throw new Error("ERR_EMPTY_CORRECTION',
     '      const clean = text.trim();\n      if (clean === "") throw new Error("ERR_EMPTY_CORRECTION'),
    ("E-17", "a guess may hold several lines", '      const clean = neutraliseMarkers(oneLine(text)); // stored as it will be sent [S-04]\n      if (clean === "") throw new Error("ERR_EMPTY_COMMITMENT',
     '      const clean = text.trim();\n      if (clean === "") throw new Error("ERR_EMPTY_COMMITMENT'),
    ("E-06", "the window ignores the configured limit", "    const entries = (wireLimit > 1 ? history.slice(-(wireLimit - 1)) : []).map((m) => {", "    const entries = history.slice(-11).map((m) => {"),
    ("E-06", "the window is one message too short", "    const entries = (wireLimit > 1 ? history.slice(-(wireLimit - 1)) : []).map((m) => {", "    const entries = (wireLimit > 2 ? history.slice(-(wireLimit - 2)) : []).map((m) => {"),
    ("S-10", "every message of the conversation is rendered on every send",
     [("    const entries = (wireLimit > 1 ? history.slice(-(wireLimit - 1)) : []).map((m) => {", "    const entries = history.map((m) => {"), ("    let windowed = entries;\n", "    let windowed = entries.slice(-wireLimit);\n")], None),
    ("S-10", "a guess is scanned before its length is known", "      if (text.length > LIMITS.maxNoteRawChars) throw new Error(`ERR_COMMITMENT_TOO_LONG: a guess is at most ${LIMITS.maxCommitmentChars} characters`); // before any scan [S-10]\n", ""),
    ("S-10", "a note is scanned before its length is known", "      if (text.length > LIMITS.maxNoteRawChars) throw new Error(`ERR_PIN_TOO_LONG: a pinned note is at most ${LIMITS.maxPinChars} characters`); // before any scan [S-10]\n", ""),
    ("S-10", "an export target of any length is taken", 'typeof opts.target !== "string" || opts.target.length > 64 || !PLAIN_NAME.test(opts.target)', 'typeof opts.target !== "string" || !PLAIN_NAME.test(opts.target)'),
    ("R-06", "the page can edit a protocol during a session", "          this._protocols.set(frozen.id, frozen);", "          this._protocols.set(frozen.id, p);"),
    ("S-05", "two protocols may share an id", "          if (this._protocols.has(frozen.id)) throw new Error(`ERR_INVALID_CONFIG: two protocols share the id ${frozen.id}`); // [S-05]\n", ""),
    ("S-05", "a switch that is not true or false is read as off",
     '      ["systemCountsInWindow", "haltOnRepeats"].forEach((key) => {\n        if (cfg[key] !== undefined && typeof cfg[key] !== "boolean") throw new Error(`ERR_INVALID_CONFIG: ${key} must be true or false`);\n      });\n', ""),
    ("S-05", "any text is taken as a protocol's id", '    if (!p || typeof p.id !== "string" || p.id.length > 64 || !PLAIN_NAME.test(p.id)) {', '    if (!p || typeof p.id !== "string") {'),
    ("S-05", "a tier that does not exist is ignored", "      if (!VALID_TIERS.includes(t)) throw new Error(`ERR_INVALID_CONFIG: ${p.id} has a tier that is not one of ${VALID_TIERS.join(\", \")}`);", "      if (!VALID_TIERS.includes(t)) return;"),
    ("S-05", "a tier that is not text is ignored", '      if (typeof p.tiers[t] !== "string" || p.tiers[t].trim() === "") throw new Error(`ERR_INVALID_CONFIG: the ${t} tier of ${p.id} must be text`);', '      if (typeof p.tiers[t] !== "string" || p.tiers[t].trim() === "") return;'),
    ("S-05", "a protocol with no tiers is accepted", "    if (Object.keys(tiers).length === 0) throw new Error(`ERR_INVALID_CONFIG: protocol ${p.id} needs text for at least one tier`);\n", ""),
    ("S-05", "a protocol's title may hold anything", '    if (p.title !== undefined && (typeof p.title !== "string" || p.title.length > 64 || !PLAIN_NAME.test(p.title))) {', "    if (false) {"),
    ("S-05", "a negative temperature is sent", '    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw', '    if (typeof value !== "number" || !Number.isFinite(value)) throw'),
    ("R-10", "a temperature that is not a number is dropped in silence", '    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("ERR_INVALID_OPTION: temperature must be a number of 0 or more");',
     '    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;'),
    ("S-05", "a token limit of nothing, or less, is sent", '    if (!Number.isInteger(value) || value < 1) throw', '    if (typeof value !== "number" || !Number.isFinite(value)) throw'),
    ("S-05", "a blank model id is accepted", '    if (isBlank(model)) throw new Error("ERR_MISSING_MODEL: model ID is required");', '    if (!model || typeof model !== "string") throw new Error("ERR_MISSING_MODEL: model ID is required");'),
    ("E-08", "subscribers are not told", "      this._listeners.forEach((fn) => {\n        try {\n          fn(next);", "      [].forEach((fn) => {\n        try {\n          fn(next);"),
    ("S-01", "a caller is handed whatever state a subscriber left behind", "      return next;", "      return this._state;"),
    ("R-05", "a message that did not get through is not protected", "held.messages.length > 0 || held.unsentUserText !== null || ", "held.messages.length > 0 || "),
    ("S-06", "a guess is thrown away with the protocol", " || held.userCommitment !== null", ""),
    ("S-06", "pinned notes are thrown away with the protocol", " || held.pinnedCorrections.length > 0;", ";"),
    ("R-09", "hidden characters let a marker through", "    return stripInvisible(text)\n      .replace(EVIDENCE_OPENER", "    return String(text)\n      .replace(EVIDENCE_OPENER"),
    ("R-09", "nine spaces let a marker through", "`(?:${OPEN}${GAP}*${OPEN}${GAP}*${OPEN}|", "`(?:${OPEN}${GAP}{0,8}${OPEN}${GAP}{0,8}${OPEN}|"),
    ("R-09", "a joiner between brackets lets a marker through", '  const GAP = "[' + BS * 2 + "s" + BS * 2 + "u200C" + BS * 2 + "u200D" + BS * 2 + "uFE00-" + BS * 2 + 'uFE0F]";', '  const GAP = "[' + BS * 2 + 's]";'),
    ("S-08", "a joiner inside the marker word lets it through", '  const spelled = (word) => word.split("").join(JOIN + "*");', "  const spelled = (word) => word;"),
    ("R-09", "an imitation of the evidence marker is left alone", "      .replace(EVIDENCE_OPENER, (m) => m.replace(/" + BS + 'S/gu, "("))\n', ""),
    ("R-09", "an imitation of the pinned marker is left alone", '\n      .replace(PINNED_OPENER, "(");', ";"),
    ("R-09", "a neutralised marker grows", '      .replace(PINNED_OPENER, "(");', '      .replace(PINNED_OPENER, "((");'),
    ("R-09", "the joiners that scripts need are stripped", "(?![" + BS + "u200C" + BS + "u200D" + BS + "uFE00-" + BS + "uFE0F])" + BS + "p{Default_Ignorable_Code_Point}", BS + "p{Default_Ignorable_Code_Point}"),
    ("R-09", "a pinned note is sent without its quote mark", "      lines.push(`| ${i + 1}.${when} ${text}`);", "      lines.push(`${i + 1}.${when} ${text}`);"),
    ("S-08", "the pinned block's closing marker carries no number", "    lines.push(`[END PINNED ${nonce}]`);", "    lines.push(`[END PINNED]`);"),
    ("S-07", "a note handed to the builder may hold several lines", "      const clean = neutraliseMarkers(oneLine(text));\n      if (clean === \"\") throw new Error(empty);", "      const clean = text;"),
    ("S-07", "a confidence handed to the builder is printed unchecked", "${checkConfidence(guess.confidencePct)}% sure", "${guess.confidencePct}% sure"),
    ("S-07", "too many pins are cut to the limit in silence", "    if (pins.length > LIMITS.maxPins) throw new Error(`ERR_TOO_MANY_PINS: at most ${LIMITS.maxPins}`);\n    return pins;", "    return pins.slice(-LIMITS.maxPins);"),
    ("S-07", "pins that are not a list are ignored", '    if (!Array.isArray(pins)) throw new Error("ERR_BAD_PINS: pinnedCorrections must be a list");', "    if (!Array.isArray(pins)) return [];"),
    ("S-07", "a history that is not a list is ignored", '    if (!Array.isArray(history)) throw new Error("ERR_BAD_HISTORY: messages must be a list");', '    if (!Array.isArray(history)) return compileWirePayload(Object.assign({}, options, { messages: [] }));'),
    ("S-07", "an inherited tiers object is read as the protocol's own", 'const tiers = protocol && own(protocol, "tiers") ? protocol.tiers : null;', "const tiers = protocol ? protocol.tiers : null;"),
    ("R-11", "an inherited property is read as a protocol's text", '    if (!tiers || typeof tiers !== "object" || !own(tiers, tier)) return null;', '    if (!tiers || typeof tiers !== "object") return null;'),
    ("S-11", "a pinned line does not say when it was pinned", '      const when = turn(p.turnIndex) === null ? "" : ` (pinned at turn ${turn(p.turnIndex)})`;', '      const when = "";'),
    ("S-11", "the guess line does not say from when it was shown", '      const from = turn(opts.guessFromTurn) === null ? "" : ` and shown to you from turn ${turn(opts.guessFromTurn)}`;', '      const from = "";'),
    ("S-11", "the guess line names the current turn, not the first", "        guessFromTurn: this._state.commitmentSharedAtTurn === null ? this._turnNumber() : this._state.commitmentSharedAtTurn,", "        guessFromTurn: this._turnNumber(),"),
    ("S-11", "the portable packet shows turn numbers", "pinnedBlock(pins, guess, { showTurns: false })", "pinnedBlock(pins, guess, {})"),
    ("S-11", "a send after sealing is called a second send", '      if (phase === ENGINE_PHASES.SEALED_ARTIFACT) throw new Error("ERR_SESSION_SEALED: this conversation is closed; choose a protocol to start another");\n', ""),
    ("S-11", "a send before the session is ready is called a second send",
     "      if (phase === ENGINE_PHASES.IDLE || phase === ENGINE_PHASES.PROTOCOL_SELECTED || phase === ENGINE_PHASES.COMMITMENT_GATE) {\n        throw new Error(`ERR_NOT_READY: nothing can be sent while the engine is in ${phase}`);\n      }\n", ""),
]


def run_one(args):
    source, finding, what, pairs = args
    for find, replace in pairs:
        source = source.replace(find, replace)
    with tempfile.TemporaryDirectory() as tmp:
        os.makedirs(os.path.join(tmp, "project", "app"))
        os.makedirs(os.path.join(tmp, "project", "tests"))
        with open(os.path.join(tmp, "project", "app", "dialectic_engine.js"), "w", encoding="utf-8") as handle:
            handle.write(source)
        shutil.copy(TEST, os.path.join(tmp, "project", "tests", "dialectic_engine.test.cjs"))
        try:
            run = subprocess.run(["node", "--test", os.path.join(tmp, "project", "tests", "dialectic_engine.test.cjs")], capture_output=True, text=True, timeout=180)
            return finding, what, run.returncode != 0
        except subprocess.TimeoutExpired:
            return finding, what, True


def main():
    with open(ENGINE, encoding="utf-8") as handle:
        source = handle.read()
    base = subprocess.run(["node", "--test", TEST], capture_output=True, text=True)
    if base.returncode != 0:
        sys.exit("the suite does not pass on the unmutated engine; fix that first")
    jobs, bad = [], []
    for finding, what, find, replace in MUTATIONS:
        pairs = find if isinstance(find, list) else [(find, replace)]
        counts = [source.count(a) for a, b in pairs]
        if any(c != 1 for c in counts) or any(a == b for a, b in pairs):
            bad.append((finding, what, counts[0]))
        else:
            jobs.append((source, finding, what, pairs))
    survived = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for finding, what, caught in pool.map(run_one, jobs):
            print(f"{'caught  ' if caught else 'SURVIVED'}  {finding:<5} {what}", flush=True)
            if not caught:
                survived.append((finding, what))
    for finding, what, count in bad:
        print(f"NOT APPLIED  {finding:<5} {what} (its text was found {count} times, expected once)")
    print(f"\n{len(jobs)} mutations applied: {len(jobs) - len(survived)} caught, {len(survived)} survived, {len(bad)} could not be applied.")
    sys.exit(1 if survived or bad else 0)


if __name__ == "__main__":
    main()
