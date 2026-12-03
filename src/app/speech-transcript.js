export function splitSpeechResults(results, startIndex = 0) {
  let finalText = "";
  let interimText = "";
  const source = results && typeof results.length === "number" ? results : [];
  const start = Math.max(0, Math.min(source.length, Number.isInteger(startIndex) ? startIndex : 0));
  for (let index = start; index < source.length; index += 1) {
    const result = source[index];
    const text = String(result?.[0]?.transcript || "");
    if (result?.isFinal) finalText += text;
    else interimText += text;
  }
  return { finalText: finalText.trim(), interimText: interimText.trim() };
}
