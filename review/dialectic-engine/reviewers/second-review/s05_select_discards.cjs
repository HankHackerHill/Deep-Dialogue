// S-05: selectProtocol without { discard: true } throws away a typed guess, pins and settings.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const e = new E.DialecticEngine({ protocols: [{ id: "g", tiers: { long: "L", short: "S" }, requiresCommitmentGate: true }] });
e.selectProtocol("g"); e.beginSession();
e.submitCommitment("My guess is that the cause is the new medication, not the diet", 85);
e.pinCorrection("I am 61 and I live alone");
e.pinCorrection("I stopped the medication in March");
e.setNoTrailingQuestions(true);
let s = e.getState();
console.log("before: phase=%s guess=%s pins=%d noTrailingQuestions=%s", s.phase, s.userCommitment ? "set" : null, s.pinnedCorrections.length, s.noTrailingQuestions);
let err = "no error";
try { e.selectProtocol("g", "short"); } catch (x) { err = x.message.split(":")[0]; }
s = e.getState();
console.log("selectProtocol('g','short') with no discard flag ->", err);
console.log("after : phase=%s guess=%s pins=%d noTrailingQuestions=%s", s.phase, s.userCommitment ? "set" : null, s.pinnedCorrections.length, s.noTrailingQuestions);
