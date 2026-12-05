// Spoken-reply localization for deterministic commands. The command engine
// returns English strings; this module translates the common replies so a
// Hindi or Hinglish conversation stays in the chosen language. Unknown strings
// fall through unchanged, which keeps command output usable.

const EXACT = Object.freeze({
  "That is not one of my commands. You can ask ChatGPT, or say help.": {
    hi: "यह कमांड अभी समझ नहीं आई। 'Help' बोलें या लिखें।",
    hinglish: "Yeh command abhi mujhe samajh nahi aayi. 'Help' bolo ya likho."
  },
  "Noted.": { hi: "नोट सेव हो गया है।", hinglish: "Note save ho gaya." },
  "Note saved.": { hi: "नोट सेव हो गया है।", hinglish: "Note save ho gaya." },
  "Task added.": { hi: "टास्क जोड़ दिया गया है।", hinglish: "Task add ho gaya." },
  "Question saved.": { hi: "सवाल सेव हो गया है।", hinglish: "Question save ho gaya." },
  "No notes yet.": { hi: "अभी कोई नोट्स सेव नहीं हैं।", hinglish: "Abhi koi notes saved nahi hain." },
  "No tasks yet.": { hi: "अभी कोई टास्क नहीं है।", hinglish: "Abhi koi tasks nahi hain." },
  "You have no notes.": { hi: "आपके पास कोई नोट्स नहीं हैं।", hinglish: "Aapke paas koi notes nahi hain." },
  "You have no tasks.": { hi: "आपके पास कोई टास्क नहीं है।", hinglish: "Aapke paas koi tasks nahi hain." },
  "You have no routines.": { hi: "आपके पास कोई रूटीन नहीं है।", hinglish: "Aapke paas koi routine nahi hai." },
  "Nothing is pending.": { hi: "कुछ भी पेंडिंग नहीं है।", hinglish: "Kuch bhi pending nahi hai." },
  "No contacts saved yet.": { hi: "अभी कोई संपर्क सेव नहीं है।", hinglish: "Abhi koi contact saved nahi hai." },
  "Deleted.": { hi: "हटा दिया गया।", hinglish: "Delete ho gaya." },
  "Notes deleted.": { hi: "नोट्स हटा दिए गए।", hinglish: "Notes delete ho gaye." },
  "Tasks deleted.": { hi: "टास्क हटा दिए गए।", hinglish: "Tasks delete ho gaye." },
  "Cancelled.": { hi: "रद्द कर दिया।", hinglish: "Cancel ho gaya." },
  "Okay, cancelled.": { hi: "ठीक है, रद्द कर दिया।", hinglish: "Theek hai, cancel ho gaya." },
  "Okay, kept.": { hi: "ठीक है, रखा गया।", hinglish: "Theek hai, rakha gaya." },
  "Okay, I have stopped listening.": { hi: "ठीक है, मैंने सुनना बंद कर दिया।", hinglish: "Theek hai, maine sunna band kar diya." },
  "Quiz stopped.": { hi: "क्विज़ बंद हो गई।", hinglish: "Quiz band ho gayi." },
  "Stopwatch started.": { hi: "स्टॉपवॉच चालू हो गई।", hinglish: "Stopwatch chalu ho gayi." },
  "Study session saved.": { hi: "स्टडी सेशन सेव हो गया।", hinglish: "Study session save ho gaya." },
  "Hello! How can I help?": { hi: "नमस्ते! मैं कैसे मदद करूँ?", hinglish: "Namaste! Main kaise help karun?" },
  "Yes?": { hi: "हाँ?", hinglish: "Haan?" },
  "ORACLE mode activated. Your conversation, saved data and commands remain shared.": {
    hi: "ORACLE मोड चालू है। आपकी बातचीत, सेव डेटा और कमांड साझा रहेंगे।",
    hinglish: "ORACLE mode chalu hai. Aapki baat-cheet, saved data aur commands shared rahenge."
  },
  "ULTRON mode activated. Your conversation, saved data and commands remain shared.": {
    hi: "ULTRON मोड चालू है। आपकी बातचीत, सेव डेटा और कमांड साझा रहेंगे।",
    hinglish: "ULTRON mode chalu hai. Aapki baat-cheet, saved data aur commands shared rahenge."
  },
  "I could not read that sum. Check the expression and try again.": {
    hi: "गणना समझ नहीं आई। एक्सप्रेशन जाँचकर फिर कोशिश करें।",
    hinglish: "Calculation samajh nahi aayi. Expression check karke dobara try karo."
  },
  "The AI request could not be completed.": {
    hi: "AI अनुरोध पूरा नहीं हो पाया। फिर कोशिश करें।",
    hinglish: "AI request complete nahi ho paayi. Dobara try karo."
  }
});

const RULES = [
  [/^It is (.+)$/u, (m, hi) => hi ? `अभी ${m[1]} है।` : `Abhi ${m[1]} hai.`],
  [/^Today is (.+)$/u, (m, hi) => hi ? `आज ${m[1]} है।` : `Aaj ${m[1]} hai.`],
  [/^Timer set for (.+)\.$/u, (m, hi) => hi ? `टाइमर ${m[1]} के लिए सेट है।` : `Timer ${m[1]} ke liye set hai.`],
  [/^I will remind you in (.+)\. Keep this page open\.$/u, (m, hi) => hi
    ? `मैं आपको ${m[1]} में याद दिलाऊँगा। यह पेज खुला रखें।`
    : `Main aapko ${m[1]} mein yaad dilaunga. Yeh page khula rakhein.`],
  [/^I will remind you at (.+)\. Keep this page open\.$/u, (m, hi) => hi
    ? `मैं आपको ${m[1]} बजे याद दिलाऊँगा। यह पेज खुला रखें।`
    : `Main aapko ${m[1]} baje yaad dilaunga. Yeh page khula rakhein.`],
  [/^I will remind you every day at (.+)\. Keep this page open\.$/u, (m, hi) => hi
    ? `मैं आपको हर दिन ${m[1]} बजे याद दिलाऊँगा। यह पेज खुला रखें।`
    : `Main aapko har din ${m[1]} baje yaad dilaunga. Yeh page khula rakhein.`],
  [/^Alarm set for (.+)\. Keep this page open and the screen on\.$/u, (m, hi) => hi
    ? `अलार्म ${m[1]} के लिए सेट है। यह पेज खुला और स्क्रीन चालू रखें।`
    : `Alarm ${m[1]} ke liye set hai. Yeh page khula aur screen on rakhein.`],
  [/^The answer is (.+?)\.?$/u, (m, hi) => hi ? `जवाब है ${m[1]}।` : `Jawab hai ${m[1]}.`],
  [/^You rolled (.+)\.$/u, (m, hi) => hi ? `आपने ${m[1]} फेंका।` : `Aapne ${m[1]} pheka.`],
  [/^Nice to meet you, (.+)\.$/u, (m, hi) => hi
    ? `आपसे मिलकर अच्छा लगा, ${m[1]}।`
    : `Aapse milkar accha laga, ${m[1]}.`],
  [/^You are (.+)\.$/u, (m, hi) => hi ? `आप ${m[1]} हैं।` : `Aap ${m[1]} hain.`],
  [/^Opening (.+)$/u, (m, hi) => hi ? `${m[1]} खोल रहा हूँ।` : `${m[1]} khol raha hoon.`],
  [/^Searching for (.+)$/u, (m, hi) => hi ? `${m[1]} खोज रहा हूँ।` : `${m[1]} search kar raha hoon.`],
  [/^Reminder rescheduled to (.+)\.$/u, (m, hi) => hi
    ? `रिमाइंडर ${m[1]} के लिए बदल दिया गया।`
    : `Reminder ${m[1]} ke liye badal diya gaya.`],
  [/^Study session started: (.+)\.$/u, (m, hi) => hi
    ? `स्टडी सेशन शुरू हो गया: ${m[1]}।`
    : `Study session shuru ho gaya: ${m[1]}.`]
];

export function localizeReply(value, language = "en") {
  if (typeof value !== "string" || !value || (language !== "hi" && language !== "hinglish")) return value;
  const hindi = language === "hi";
  let output = value;
  for (const [english, translations] of Object.entries(EXACT)) {
    if (!output.includes(english)) continue;
    output = output.replaceAll(english, translations[language] || translations.hinglish || english);
  }
  if (output !== value) return output;
  for (const [pattern, translate] of RULES) {
    const match = output.match(pattern);
    if (match) return translate(match, hindi);
  }
  return output;
}
