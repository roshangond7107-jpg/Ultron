import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { cleanWhisperTranscript, createWhisperRunner } from "../agents/windows/src/voice/whisper-runner.js";
import { createLocalSttAdapter } from "../agents/windows/src/voice/local-voice-pipeline.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";

function makeTempSetup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-whisper-"));
  const binary = path.join(dir, "whisper-cli.exe");
  const model = path.join(dir, "ggml-tiny.bin");
  const audio = path.join(dir, "sample.wav");
  fs.writeFileSync(binary, "bin", "utf8");
  fs.writeFileSync(model, "model", "utf8");
  fs.writeFileSync(audio, Buffer.alloc(128, 1));
  return { dir, binary, model, audio };
}

function makeFakeSpawn({ stdoutText = "", exitCode = 0, captureArgs = null } = {}) {
  return (bin, args, opts) => {
    if (captureArgs) captureArgs.push({ bin, args, opts });
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => {};
    process.nextTick(() => {
      if (stdoutText) child.stdout.emit("data", Buffer.from(stdoutText, "utf8"));
      child.emit("close", exitCode);
    });
    return child;
  };
}

test("cleanWhisperTranscript removes blank/noise markers and collapses whitespace", () => {
  assert.equal(cleanWhisperTranscript("  [BLANK_AUDIO]  Open study hub  (music) \n please  "), "Open study hub please");
  assert.equal(cleanWhisperTranscript("[SILENCE]"), "");
});

test("whisper runner reports missing binary or model honestly without spawning", async () => {
  const runner = createWhisperRunner({ searchDirs: [os.tmpdir()] });
  const st = runner.status();
  assert.equal(st.ready, false);
  await assert.rejects(() => runner.transcribeFile("missing.wav"), err => err.code === "binary-missing");
});

test("whisper runner executes with shell disabled, validates file, and integrates with createLocalSttAdapter", async () => {
  const { dir, binary, model, audio } = makeTempSetup();
  const captured = [];
  try {
    const runner = createWhisperRunner({
      binaryPath: binary,
      modelPath: model,
      threads: 2,
      spawnImpl: makeFakeSpawn({ stdoutText: " [BLANK_AUDIO] Hey Oracle open notes ", captureArgs: captured })
    });
    assert.equal(runner.status().ready, true);

    const stt = createLocalSttAdapter({
      engineId: "whisper.cpp-tiny",
      language: "en",
      transcribeFn: runner.asTranscribeFn()
    });
    const res = await stt.transcribe(audio);
    assert.equal(res.ok, true);
    assert.equal(res.usedFallback, false);
    assert.equal(res.engine, "whisper.cpp-tiny");
    assert.equal(res.text, "Hey Oracle open notes");

    assert.equal(captured.length, 1);
    assert.equal(captured[0].opts.shell, false);
    assert.deepEqual(captured[0].args.slice(0, 4), ["-m", model, "-f", audio]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("whisper runner falls back cleanly via createLocalSttAdapter when binary exits non-zero", async () => {
  const { dir, binary, model, audio } = makeTempSetup();
  try {
    const runner = createWhisperRunner({
      binaryPath: binary,
      modelPath: model,
      spawnImpl: makeFakeSpawn({ exitCode: 1 })
    });
    const stt = createLocalSttAdapter({
      engineId: "whisper.cpp-tiny",
      transcribeFn: runner.asTranscribeFn()
    });
    const res = await stt.transcribe(audio, { typedFallback: "show tasks" });
    assert.equal(res.ok, true);
    assert.equal(res.usedFallback, true);
    assert.equal(res.text, "show tasks");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("dispatcher wires local whisper status and approval-gated transcribeFile command", async () => {
  const safeRoot = "C:\\Safe";
  const safeAudio = "C:\\Safe\\sample.wav";
  const fakeWhisperFs = {
    existsSync: p => p === "C:\\Safe\\whisper-cli.exe" || p === "C:\\Safe\\ggml-tiny.bin",
    lstatSync: p => {
      if (p === safeAudio || p.endsWith("sample.wav")) {
        return { isFile: () => true, isSymbolicLink: () => false, size: 128 };
      }
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
    }
  };
  const whisperRunner = createWhisperRunner({
    binaryPath: "C:\\Safe\\whisper-cli.exe",
    modelPath: "C:\\Safe\\ggml-tiny.bin",
    fsImpl: fakeWhisperFs,
    spawnImpl: makeFakeSpawn({ stdoutText: "Wake open notes" })
  });
  const dispatcher = createActionDispatcher({
    apps: [],
    approvedFolders: [safeRoot],
    realpath: async p => p,
    voicePipelineOptions: { whisperRunner }
  });
  const status = await dispatcher.dispatch("localVoiceStatus", {});
  assert.equal(status.stt.whisper.ready, true);
  assert.equal(status.stt.activeProfile.id, "whisper.cpp-tiny");

  const res = await dispatcher.dispatch("localVoiceControl", {
    command: "transcribeFile",
    path: safeAudio,
    approved: true
  });
  assert.equal(res.ok, true);
  assert.equal(res.transcription.text, "Wake open notes");
  assert.equal(res.transcription.usedFallback, false);
});
