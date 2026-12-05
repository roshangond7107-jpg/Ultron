// Short, natural voice-control replies in English, Hindi and Hinglish.
const MESSAGES = Object.freeze({
  listening: {
    en: "Listening. Say your command.",
    hi: "सुन रहा हूँ। अपनी कमांड बोलिए।",
    hinglish: "Sun raha hoon. Apni command boliye."
  },
  stopped: {
    en: "Voice input stopped. Tap the core when you want to speak again.",
    hi: "वॉइस इनपुट बंद है। बोलने के लिए फिर से केंद्र पर टैप करें।",
    hinglish: "Voice input band hai. Bolne ke liye phir se core par tap karein."
  },
  cancelled: {
    en: "Voice input cancelled. You can type instead.",
    hi: "वॉइस इनपुट रद्द हो गया। आप टाइप भी कर सकते हैं।",
    hinglish: "Voice input cancel ho gaya. Aap type bhi kar sakte hain."
  },
  muted: {
    en: "Replies muted. Say unmute or tap Unmute replies.",
    hi: "जवाब म्यूट हैं। अनम्यूट कहें या बटन दबाएँ।",
    hinglish: "Replies mute hain. Unmute bolo ya button dabao."
  },
  unmuted: {
    en: "Replies unmuted.",
    hi: "जवाब अब सुनाई देंगे।",
    hinglish: "Replies ab sunai dengi."
  },
  previewOn: {
    en: "Voice review is on. I will show the transcript before running it.",
    hi: "वॉइस समीक्षा चालू है। चलाने से पहले मैं ट्रांसक्रिप्ट दिखाऊँगा।",
    hinglish: "Voice review on hai. Chalane se pehle transcript dikhaunga."
  },
  previewOff: {
    en: "Voice review is off. I will run clear commands directly.",
    hi: "वॉइस समीक्षा बंद है। साफ़ कमांड सीधे चलेंगी।",
    hinglish: "Voice review off hai. Clear commands seedhe chalengi."
  },
  handsFreeOn: {
    en: "Hands-free mode on. Say the wake phrase, then your command.",
    hi: "हैंड्स-फ्री मोड चालू है। वेक फ्रेज़ बोलिए, फिर कमांड।",
    hinglish: "Hands-free mode on hai. Wake phrase bolo, phir command."
  },
  handsFreeOff: {
    en: "Hands-free mode off. Push-to-talk is active.",
    hi: "हैंड्स-फ्री मोड बंद है। अब टैप करके बोलें।",
    hinglish: "Hands-free mode off hai. Ab tap karke bolo."
  },
  hindi: {
    en: "Hindi mode. I will listen and reply in Hindi.",
    hi: "हिंदी मोड। मैं हिंदी में सुनूँगा और जवाब दूँगा।",
    hinglish: "Hindi mode. Main Hindi mein sununga aur jawab dunga."
  },
  english: {
    en: "English mode. I will listen and reply in English.",
    hi: "अंग्रेज़ी मोड। मैं अंग्रेज़ी में सुनूँगा और जवाब दूँगा।",
    hinglish: "English mode. Main English mein sununga aur jawab dunga."
  },
  hinglish: {
    en: "Hinglish mode. I will listen and reply in Hinglish.",
    hi: "हिंग्लिश मोड। मैं हिंग्लिश में सुनूँगा और जवाब दूँगा।",
    hinglish: "Hinglish mode. Main Hinglish mein sununga aur jawab dunga."
  },
  auto: {
    en: "Auto language mode. I will follow your language.",
    hi: "ऑटो भाषा मोड। मैं आपकी भाषा के अनुसार जवाब दूँगा।",
    hinglish: "Auto language mode. Main aapki bhasha ke hisaab se jawab dunga."
  },
  bargeInOn: {
    en: "Barge-in on. Start speaking to interrupt a reply.",
    hi: "बार्ज-इन चालू है। जवाब रोकने के लिए बोलना शुरू करें।",
    hinglish: "Barge-in on hai. Reply rokne ke liye bolna shuru karo."
  },
  bargeInOff: {
    en: "Barge-in off. Tap Stop speaking to interrupt a reply.",
    hi: "बार्ज-इन बंद है। जवाब रोकने के लिए 'Stop speaking' दबाएँ।",
    hinglish: "Barge-in off hai. Reply rokne ke liye Stop speaking dabao."
  },
  micDenied: {
    en: "Microphone access is blocked. Allow it in site settings, then try again. Typing still works.",
    hi: "माइक्रोफ़ोन की अनुमति बंद है। साइट सेटिंग्स में अनुमति दें, फिर कोशिश करें। टाइपिंग चालू रहेगी।",
    hinglish: "Microphone permission blocked hai. Site settings mein allow karke phir try karo. Typing chalu rahegi."
  },
  unsupported: {
    en: "Voice input is not available in this browser. Use Chrome or Edge, or type your command.",
    hi: "इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। Chrome या Edge आज़माएँ, या कमांड टाइप करें।",
    hinglish: "Is browser mein voice input available nahi hai. Chrome ya Edge try karo, ya command type karo."
  },
  micTimeout: {
    en: "Microphone permission was not answered. Allow it in the browser prompt, then tap the core again. Typing still works.",
    hi: "माइक्रोफ़ोन की अनुमति का जवाब नहीं आया। ब्राउज़र प्रॉम्प्ट में अनुमति दें, फिर केंद्र पर टैप करें। टाइपिंग चालू रहेगी।",
    hinglish: "Microphone permission ka jawab nahi aaya. Browser prompt mein allow karo, phir core par tap karo. Typing chalu rahegi."
  }
});

export function voiceReply(key, language = "en") {
  const entry = MESSAGES[key];
  if (!entry) return "";
  return entry[language] || entry.en;
}
