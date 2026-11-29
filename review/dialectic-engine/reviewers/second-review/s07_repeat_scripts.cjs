// S-07: "Words of any script": scripts that are written with spaces but use combining marks
// are not seen by the repeat check. Text is built from code points.
const path = require("path");
const E = require(path.resolve(process.argv[2]));
const cp = (...c) => String.fromCodePoint(...c);
const w = (hex) => hex.split(" ").map((h) => cp(parseInt(h, 16))).join("");
// Hindi (Devanagari), ten different words, spaces between them
const hindi = [
  "92F 939", "909 924 94D 924 930", "92C 93F 932 915 941 932", "935 939 940", "92C 93E 924",
  "926 94B 939 930 93E 924 93E", "939 948", "915 94D 92F 94B 902 915 93F", "928 926 93F 92F 93E 901", "92A 93E 928 940",
  "92A 939 93E 921 93C 94B 902", "938 947", "928 940 91A 947", "915 940", "913 930", "92C 939 924 940", "939 948 902",
].map(w).join(" ");
// Bengali
const bengali = ["9A8 9A6 9C0", "9AA 9BE 9B9 9BE 9A1 9BC", "9A5 9C7 995 9C7", "9A8 9BF 99A 9C7", "9B8 9BE 997 9B0 9C7", "9A6 9BF 995 9C7", "9AC 9AF 9BC 9C7", "9AF 9BE 9AF 9BC",
  "98F 99F 9BF", "9B8 9AC 9B8 9AE 9AF 9BC", "9B8 9A4 9CD 9AF", "9AC 9BF 99C 9CD 99E 9BE 9A8", "9AC 9B2 9C7"].map(w).join(" ");
// Vietnamese in decomposed form (NFD), as macOS file and clipboard text often is
const viet = ("song chay tu nui cao xuong bien rong moi ngay khong ngung nghi va nuoc luon tim duong thap nhat")
  .split(" ").map((x, i) => x.slice(0, 2) + cp(0x0301 + (i % 3)) + x.slice(2)).join(" ");
const russian = ["440 435 43A 438", "442 435 43A 443 442", "441 432 435 440 445 443", "432 43D 438 437", "43A 430 436 434 44B 439", "434 435 43D 44C",
  "43F 43E 442 43E 43C 443", "447 442 43E", "432 43E 434 430", "438 449 435 442", "441 430 43C 44B 439", "43D 438 437 43A 438 439", "43F 443 442 44C"].map(w).join(" ");
const english = "rivers run downhill every single day because water always looks for the lowest path it can find";
function run(name, reply) {
  const rep = E.inspectReply({ turnIndex: 3, userForm: "OTHER", userText: "tell me something else now", assistantText: reply,
    previousAssistantTexts: ["an earlier and quite different reply about other things", reply], previousUserTexts: ["one", "two"] });
  console.log(name.padEnd(22) + " identical reply twice -> NEAR_REPEAT " + String(rep.flags.includes("NEAR_REPEAT")).padEnd(6) +
    " self-similarity " + E.tokenJaccardSimilarity(reply, reply) + "  (" + reply.split(" ").length + " words)");
}
run("English", english);
run("Russian", russian);
run("Hindi", hindi);
run("Bengali", bengali);
run("Vietnamese (NFD)", viet);
run("Vietnamese (NFC)", viet.normalize("NFC"));
console.log("same Vietnamese text, NFC against NFD -> similarity", E.tokenJaccardSimilarity(viet, viet.normalize("NFC")).toFixed(2));
