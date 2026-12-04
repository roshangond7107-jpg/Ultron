/**
 * Parse explicit requests to ask ChatGPT. Accepts natural spoken variants while
 * keeping the actual question intact for the configured provider or web fallback.
 */
export function parseChatGPTCommand(input) {
  const text = String(input ?? "").trim().replace(/[.?!]+$/g, "").trim();
  const patterns = [
    /^(?:please\s+)?(?:can|could|would)\s+you\s+ask\s+(?:chat\s?gpt|gpt)(?:\s*[:,])?\s+(?:to\s+)?(.+)$/i,
    /^(?:please\s+)?(?:hey\s+)?ask\s+(?:chat\s?gpt|gpt)(?:\s*[:,])?(?:\s+to)?\s+(.+)$/i,
    /^(?:please\s+)?(?:chat\s?gpt|gpt)(?:\s*[:,])?\s+(?:please\s+)?(?:to\s+)?(.+)$/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]?.trim()) return match[1].trim();
  }
  return null;
}
