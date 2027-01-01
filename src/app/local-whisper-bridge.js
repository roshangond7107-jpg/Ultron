/**
 * Zero-dependency browser -> local Windows helper whisper.cpp bridge.
 * Strictly enforces loopback-only helper URLs so recorded audio never leaves
 * the owner's laptop.
 */

export function isLoopbackHelperUrl(url) {
  try {
    const parsed = new URL(String(url || ""));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "::1";
  } catch {
    return false;
  }
}

export function encodeWavPcm16(samples, sampleRate = 16000) {
  const input = samples instanceof Float32Array ? samples : Float32Array.from(samples || []);
  const rate = Math.max(8000, Math.min(48000, Math.floor(Number(sampleRate) || 16000)));
  const dataBytes = input.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < input.length; i++) {
    const clamped = Math.max(-1, Math.min(1, Number(input[i]) || 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

export async function transcribeFileViaLocalHelper({
  helperBaseUrl = "http://127.0.0.1:4317",
  filePath = "",
  token = "",
  fetchFn = globalThis.fetch
} = {}) {
  if (!isLoopbackHelperUrl(helperBaseUrl)) {
    return { ok: false, error: "NON_LOOPBACK_BLOCKED", message: "Local Whisper bridge allows loopback URLs only." };
  }
  const cleanPath = String(filePath || "").trim();
  if (!cleanPath) {
    return { ok: false, error: "MISSING_PATH", message: "Audio file path is required." };
  }
  if (typeof fetchFn !== "function") {
    return { ok: false, error: "FETCH_UNAVAILABLE", message: "Fetch API is unavailable." };
  }

  try {
    const url = new URL("/action", helperBaseUrl).toString();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        action: "localVoiceControl",
        args: { command: "transcribeFile", path: cleanPath }
      })
    });
    if (!res.ok) {
      return { ok: false, error: "HTTP_ERROR", status: res.status, message: "Local Windows helper returned an error." };
    }
    const payload = await res.json();
    return { ok: Boolean(payload?.ok ?? payload?.text), ...payload };
  } catch {
    return { ok: false, error: "HELPER_OFFLINE", message: "Local Windows helper is not running (start START-TRAY.bat)." };
  }
}
