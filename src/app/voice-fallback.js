const MESSAGES = Object.freeze({
  unsupported: "Voice input is not available in this browser. You can type your command instead.",
  "not-allowed": "Microphone access is blocked. Allow microphone access for this page, then tap the voice button again. Typing still works.",
  "service-not-allowed": "The browser did not allow speech recognition. Check microphone and site permissions, or type your command.",
  "audio-capture": "No microphone was detected. Connect or enable a microphone, or type your command.",
  network: "Speech recognition could not connect. Check your connection, try again, or type your command.",
  "no-speech": "No speech was detected. Tap the voice button to try again, or type your command.",
  aborted: "Voice input stopped. You can tap the voice button again or type your command.",
  "mic-timeout": "Microphone permission was not answered. Allow it in the browser prompt, then tap the voice button again, or type your command."
});

export function voiceFallbackMessage(reason) {
  const key = typeof reason === "string" ? reason : "unsupported";
  return MESSAGES[key] || "Voice input encountered a problem. You can try again or type your command.";
}
