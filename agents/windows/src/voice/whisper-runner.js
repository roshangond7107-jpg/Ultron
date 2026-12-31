/**
 * W-005 — Safe, zero-dependency local whisper.cpp CLI runner adapter.
 *
 * Executes only a validated local whisper binary with shell disabled and fixed
 * argument arrays. Never invokes cloud APIs or downloads binaries automatically.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 45_000;
const ALLOWED_LANGS = new Map([
  ["auto", "auto"],
  ["en", "en"],
  ["hi", "hi"],
  ["hinglish", "en"]
]);

export const DEFAULT_WHISPER_CANDIDATES = Object.freeze([
  "whisper-cli.exe",
  "whisper-cpp.exe",
  "whisper-cli",
  "main.exe"
]);

export function cleanWhisperTranscript(raw) {
  return String(raw ?? "")
    .replace(/\[[^\]]*(?:BLANK_AUDIO|MUSIC|SILENCE|APPLAUSE|LAUGHTER)[^\]]*\]/gi, " ")
    .replace(/\(\s*(?:silence|music|inaudible)\s*\)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveWhisperBinary({ binaryPath = "", searchDirs = [], existsSync = fs.existsSync } = {}) {
  if (typeof binaryPath === "string" && binaryPath.trim()) {
    const resolved = path.resolve(binaryPath.trim());
    return existsSync(resolved) ? resolved : null;
  }
  for (const dir of searchDirs) {
    if (typeof dir !== "string" || !dir.trim()) continue;
    for (const candidate of DEFAULT_WHISPER_CANDIDATES) {
      const full = path.resolve(dir, candidate);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

export function resolveWhisperModel({ modelPath = "", searchDirs = [], existsSync = fs.existsSync } = {}) {
  if (typeof modelPath === "string" && modelPath.trim()) {
    const resolved = path.resolve(modelPath.trim());
    return existsSync(resolved) ? resolved : null;
  }
  const names = ["ggml-tiny.bin", "ggml-tiny.en.bin", "ggml-base.bin", "ggml-base.en.bin"];
  for (const dir of searchDirs) {
    if (typeof dir !== "string" || !dir.trim()) continue;
    for (const name of names) {
      const full = path.resolve(dir, name);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

export function createWhisperRunner({
  binaryPath = "",
  modelPath = "",
  searchDirs = [],
  threads = 2,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  spawnImpl = spawn,
  fsImpl = fs
} = {}) {
  const safeThreads = Math.max(1, Math.min(8, Math.floor(Number(threads) || 2)));
  const safeTimeout = Math.max(500, Math.min(120_000, Math.floor(Number(timeoutMs) || DEFAULT_TIMEOUT_MS)));

  function status() {
    const binary = resolveWhisperBinary({ binaryPath, searchDirs, existsSync: fsImpl.existsSync });
    const model = resolveWhisperModel({ modelPath, searchDirs, existsSync: fsImpl.existsSync });
    return Object.freeze({
      ready: Boolean(binary && model),
      binaryPath: binary,
      modelPath: model,
      threads: safeThreads,
      reason: !binary ? "binary-missing" : !model ? "model-missing" : "ready"
    });
  }

  function transcribeFile(audioPath, { language = "auto" } = {}) {
    const info = status();
    if (!info.ready) {
      return Promise.reject(Object.assign(
        new Error(info.reason === "binary-missing" ? "Local whisper binary not found." : "Local whisper model not found."),
        { code: info.reason }
      ));
    }
    if (typeof audioPath !== "string" || !audioPath.trim()) {
      return Promise.reject(Object.assign(new Error("Audio file path is required."), { code: "invalid-audio-path" }));
    }
    const resolvedAudio = path.resolve(audioPath.trim());
    let stat;
    try {
      stat = fsImpl.lstatSync(resolvedAudio);
    } catch {
      return Promise.reject(Object.assign(new Error("Audio file does not exist."), { code: "audio-missing" }));
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      return Promise.reject(Object.assign(new Error("Audio path must be a regular file."), { code: "invalid-audio-path" }));
    }
    if (stat.size <= 0 || stat.size > MAX_AUDIO_BYTES) {
      return Promise.reject(Object.assign(new Error("Audio file size is outside the safe limit (25 MB)."), { code: "audio-size-limit" }));
    }

    const lang = ALLOWED_LANGS.get(String(language || "auto").toLowerCase()) || "auto";
    const args = [
      "-m", info.modelPath,
      "-f", resolvedAudio,
      "-l", lang,
      "-t", String(safeThreads),
      "--no-timestamps",
      "-nt"
    ];

    return new Promise((resolve, reject) => {
      let child;
      let stdout = "";
      let stderr = "";
      let settled = false;

      const finishError = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      };

      const timer = setTimeout(() => {
        try { child?.kill?.("SIGTERM"); } catch {}
        finishError(Object.assign(new Error("Local whisper transcription timed out."), { code: "timeout" }));
      }, safeTimeout);

      try {
        child = spawnImpl(info.binaryPath, args, {
          shell: false,
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe"]
        });
      } catch (error) {
        finishError(Object.assign(new Error("Failed to launch local whisper binary."), { code: "spawn-failed", cause: error }));
        return;
      }

      child.stdout?.on("data", chunk => {
        if (Buffer.byteLength(stdout, "utf8") < MAX_OUTPUT_BYTES) {
          stdout += String(chunk);
        }
      });
      child.stderr?.on("data", chunk => {
        if (Buffer.byteLength(stderr, "utf8") < 4096) {
          stderr += String(chunk);
        }
      });
      child.on("error", () => {
        finishError(Object.assign(new Error("Local whisper process failed."), { code: "process-error" }));
      });
      child.on("close", code => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (code !== 0) {
          reject(Object.assign(new Error(`Local whisper exited with code ${code}.`), { code: "exit-nonzero" }));
          return;
        }
        const text = cleanWhisperTranscript(stdout);
        resolve(Object.freeze({ ok: Boolean(text), text, language: lang, engine: path.basename(info.binaryPath) }));
      });
    });
  }

  return Object.freeze({
    status,
    transcribeFile,
    asTranscribeFn() {
      return (audioPayload, options = {}) => transcribeFile(audioPayload?.path ?? audioPayload, options);
    }
  });
}
