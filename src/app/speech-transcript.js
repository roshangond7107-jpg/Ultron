export function splitSpeechResults(results, startIndex = 0) {
  const finals = [];
  const interims = [];
  const source = results && typeof results.length === "number" ? results : [];
  const start = Math.max(0, Math.min(source.length, Number.isInteger(startIndex) ? startIndex : 0));
  for (let index = start; index < source.length; index += 1) {
    const result = source[index];
    const text = String(result?.[0]?.transcript || "").trim();
    if (!text) continue;
    if (result?.isFinal) finals.push(text);
    else interims.push(text);
  }
  const join = parts => parts.join(" ").replace(/\s+/g, " ").trim();
  return { finalText: join(finals), interimText: join(interims) };
}
