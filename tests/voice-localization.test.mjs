import test from "node:test";
import assert from "node:assert/strict";
import { localizeReply } from "../src/app/voice-localization.js";

test("English replies are left untouched", () => {
  assert.equal(localizeReply("Task added.", "en"), "Task added.");
  assert.equal(localizeReply("It is 10:30 am", "en"), "It is 10:30 am");
});

test("exact command acknowledgements translate to Hindi and Hinglish", () => {
  assert.equal(localizeReply("Task added.", "hi"), "टास्क जोड़ दिया गया है।");
  assert.equal(localizeReply("Task added.", "hinglish"), "Task add ho gaya.");
  assert.equal(localizeReply("You have no notes.", "hi"), "आपके पास कोई नोट्स नहीं हैं।");
  assert.equal(localizeReply("Nothing is pending.", "hinglish"), "Kuch bhi pending nahi hai.");
});

test("dynamic replies translate the common time, reminder and timer shapes", () => {
  assert.equal(localizeReply("It is 10:30 am", "hi"), "अभी 10:30 am है।");
  assert.equal(localizeReply("Today is Saturday, 5 December 2026", "hinglish"), "Aaj Saturday, 5 December 2026 hai.");
  assert.equal(localizeReply("Timer set for 5 minutes.", "hi"), "टाइमर 5 minutes के लिए सेट है।");
  assert.equal(
    localizeReply("I will remind you in 10 minutes. Keep this page open.", "hinglish"),
    "Main aapko 10 minutes mein yaad dilaunga. Yeh page khula rakhein."
  );
  assert.equal(
    localizeReply("Alarm set for 6:00 pm. Keep this page open and the screen on.", "hi"),
    "अलार्म 6:00 pm के लिए सेट है। यह पेज खुला और स्क्रीन चालू रखें।"
  );
  assert.equal(localizeReply("The answer is 96.", "hi"), "जवाब है 96।");
  assert.equal(localizeReply("The answer is 96", "hi"), "जवाब है 96।");
  assert.equal(localizeReply("You rolled 4.", "hinglish"), "Aapne 4 pheka.");
});

test("several acknowledgements in one reply all translate", () => {
  assert.equal(localizeReply("Noted. Task added.", "hi"), "नोट सेव हो गया है। टास्क जोड़ दिया गया है।");
});

test("unknown or already translated text falls through unchanged", () => {
  const hindi = "टास्क जोड़ दिया गया है।";
  assert.equal(localizeReply(hindi, "hi"), hindi);
  assert.equal(localizeReply("Some future message.", "hi"), "Some future message.");
  assert.equal(localizeReply("Task added.", "fr"), "Task added.");
  assert.equal(localizeReply(null, "hi"), null);
  assert.equal(localizeReply("", "hi"), "");
});
