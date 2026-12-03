import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCommandLanguage } from "../src/app/command-language.js";

const cases = [
  ["नोट likho biology chapter", "note biology chapter"],
  ["नोट banao physics revision", "note physics revision"],
  ["मेरे notes dikhao", "read notes"],
  ["मेरे notes पढ़ो", "read notes"],
  ["मेरे tasks dikhao", "my tasks"],
  ["मेरे tasks बताओ", "my tasks"],
  ["टास्क add करो chemistry homework", "add task chemistry homework"],
  ["task जोड़ो NEET mock test", "add task NEET mock test"],
  ["task add karo revise biology", "add task revise biology"],
  ["timer लगाओ 10 minutes", "set a timer for 10 minutes"],
  ["timer lagao 15 minutes", "set a timer for 15 minutes"],
  ["टाइमर lagao 20 minutes", "set a timer for 20 minutes"],
  ["मुझे remind करना tomorrow's class", "remind me tomorrow's class"],
  ["मुझे remind karo physics revision", "remind me physics revision"],
  ["मदद karo", "help"],
  ["सहायता karo", "help"],
  ["ऑरैकल mode", "oracle mode"],
  ["ओरेकल mode", "oracle mode"],
  ["अल्ट्रॉन mode", "ultron mode"],
  ["मेरा schedule dikhao", "timetable today"],
  ["मेरी schedule dikhao", "timetable today"],
  ["मुझे quiz करो", "start quiz"],
  ["mujhe quiz करो", "start quiz"]
];

test("mixed Devanagari, Roman Hindi and English commands normalize consistently", () => {
  assert.equal(cases.length, 23);
  for (const [input, expected] of cases) {
    assert.equal(normalizeCommandLanguage(input), expected, input);
  }
});
