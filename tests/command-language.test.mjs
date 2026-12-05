import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCommandLanguage } from "../src/app/command-language.js";

test("Devanagari commands normalize to the English command engine", () => {
  assert.equal(normalizeCommandLanguage("नोट बनाओ कल परीक्षा है"), "note कल परीक्षा है");
  assert.equal(normalizeCommandLanguage("मेरे नोट्स दिखाओ"), "read notes");
  assert.equal(normalizeCommandLanguage("मेरे टास्क बताओ"), "my tasks");
  assert.equal(normalizeCommandLanguage("टास्क जोड़ो जीव विज्ञान"), "add task जीव विज्ञान");
  assert.equal(normalizeCommandLanguage("टाइमर लगाओ 5 मिनट"), "set a timer for 5 मिनट");
  assert.equal(normalizeCommandLanguage("मुझे याद दिलाना पानी पीना"), "remind me to पानी पीना");
  assert.equal(normalizeCommandLanguage("मदद"), "help");
  assert.equal(normalizeCommandLanguage("अल्ट्रॉन मोड"), "ultron mode");
  assert.equal(normalizeCommandLanguage("समय क्या है"), "what time is it");
  assert.equal(normalizeCommandLanguage("आज की तारीख"), "what is the date");
  assert.equal(normalizeCommandLanguage("मजाक सुनाओ"), "tell me a joke");
  assert.equal(normalizeCommandLanguage("मेरा नाम रोशन है"), "my name is रोशन");
  assert.equal(normalizeCommandLanguage("अलार्म लगाओ 6 pm"), "set an alarm for 6 pm");
});

test("Hinglish commands normalize without changing their payload", () => {
  assert.equal(normalizeCommandLanguage("note likho buy a pen"), "note buy a pen");
  assert.equal(normalizeCommandLanguage("notes dikhao"), "read notes");
  assert.equal(normalizeCommandLanguage("tasks dikhao"), "my tasks");
  assert.equal(normalizeCommandLanguage("task add karo revise biology"), "add task revise biology");
  assert.equal(normalizeCommandLanguage("timer lagao 10 minutes"), "set a timer for 10 minutes");
  assert.equal(normalizeCommandLanguage("mujhe yaad dilana call home"), "remind me to call home");
  assert.equal(normalizeCommandLanguage("help karo"), "help");
  assert.equal(normalizeCommandLanguage("ultron mode"), "ultron mode");
  assert.equal(normalizeCommandLanguage("kitne baje hain"), "what time is it");
  assert.equal(normalizeCommandLanguage("aaj ki tareekh"), "what is the date");
  assert.equal(normalizeCommandLanguage("joke sunao"), "tell me a joke");
  assert.equal(normalizeCommandLanguage("mera naam Roshan hai"), "my name is Roshan");
  assert.equal(normalizeCommandLanguage("alarm lagao 6 pm"), "set an alarm for 6 pm");
});

test("English natural commands normalize to the same command vocabulary", () => {
  assert.equal(normalizeCommandLanguage("please add revise biology to my tasks"), "add task revise biology");
  assert.equal(normalizeCommandLanguage("can you make a note buy milk"), "note buy milk");
  assert.equal(normalizeCommandLanguage("what are my tasks"), "my tasks");
  assert.equal(normalizeCommandLanguage("start a timer for 5 minutes"), "set a timer for 5 minutes");
  assert.equal(normalizeCommandLanguage("test me"), "start quiz");
  assert.equal(normalizeCommandLanguage("launch youtube"), "open youtube");
  assert.equal(normalizeCommandLanguage("look up photosynthesis"), "search for photosynthesis");
});

test("normalization is idempotent and leaves plain commands alone", () => {
  for (const command of ["note buy milk", "my tasks", "set a timer for 5 minutes", "help", "go online", "calculate 2 + 2"]) {
    assert.equal(normalizeCommandLanguage(normalizeCommandLanguage(command)), normalizeCommandLanguage(command));
  }
  assert.equal(normalizeCommandLanguage(""), "");
  assert.equal(normalizeCommandLanguage(null), "");
});
