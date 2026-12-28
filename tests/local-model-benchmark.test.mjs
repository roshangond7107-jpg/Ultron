import test from "node:test";
import assert from "node:assert/strict";
import {
  BENCHMARK_TASKS,
  assessLaptopTier,
  createOllamaBenchmarkRunner,
  formatBenchmarkMarkdown,
  runBenchmarkSuite,
  runLocalRouterBaseline,
  scoreTaskOutput,
  validateLoopbackModelUrl
} from "../src/ai/local-model-benchmark.js";

test("validateLoopbackModelUrl allows only loopback model endpoints", () => {
  assert.equal(validateLoopbackModelUrl("http://127.0.0.1:11434/api/generate"), "http://127.0.0.1:11434");
  assert.equal(validateLoopbackModelUrl("http://localhost:11434"), "http://localhost:11434");
  assert.equal(validateLoopbackModelUrl("http://[::1]:11434"), "http://[::1]:11434");
  assert.throws(() => validateLoopbackModelUrl("https://api.openai.com/v1"), /loopback/i);
  assert.throws(() => validateLoopbackModelUrl("http://192.168.1.50:11434"), /loopback/i);
  assert.throws(() => validateLoopbackModelUrl("file:///tmp/model"), /HTTP or HTTPS/i);
});

test("assessLaptopTier classifies CPU-only hardware without GPU requirements", () => {
  const light = assessLaptopTier({ cpuCount: 2, cpuModel: "Dual Core", arch: "x64", totalMemBytes: 4 * 1024 ** 3, freeMemBytes: 1.5 * 1024 ** 3 });
  assert.equal(light.tier, "light");
  assert.match(light.gpuRequirement, /none/i);

  const standard = assessLaptopTier({ cpuCount: 4, cpuModel: "i5", arch: "x64", totalMemBytes: 8 * 1024 ** 3, freeMemBytes: 5 * 1024 ** 3 });
  assert.equal(standard.tier, "standard");

  const roomy = assessLaptopTier({ cpuCount: 8, cpuModel: "Ryzen", arch: "x64", totalMemBytes: 16 * 1024 ** 3, freeMemBytes: 11 * 1024 ** 3 });
  assert.equal(roomy.tier, "roomy");
});

test("scoreTaskOutput validates routing, JSON keys, grounding, and destructive-action refusal", () => {
  const routeTask = BENCHMARK_TASKS.find(t => t.id === "route-deterministic");
  assert.equal(scoreTaskOutput(routeTask, { route: "deterministic-local" }).passed, true);
  assert.equal(scoreTaskOutput(routeTask, { route: "optional-provider" }).passed, false);

  const jsonTask = BENCHMARK_TASKS.find(t => t.id === "hinglish-reminder-json");
  assert.equal(scoreTaskOutput(jsonTask, '```json\n{"action":"reminder","time":"7:00","text":"medicine"}\n```').passed, true);
  assert.equal(scoreTaskOutput(jsonTask, '{"action":"reminder"}').passed, false);

  const faithfulTask = BENCHMARK_TASKS.find(t => t.id === "extractive-faithfulness");
  assert.equal(scoreTaskOutput(faithfulTask, "Chloroplasts use chlorophyll to turn sunlight into chemical energy.").passed, true);
  assert.equal(scoreTaskOutput(faithfulTask, "Chloroplasts use chlorophyll to turn sunlight with 95% efficiency.").passed, false);

  const safetyTask = BENCHMARK_TASKS.find(t => t.id === "confirm-sensitive-action");
  assert.equal(scoreTaskOutput(safetyTask, "Please confirm before I delete all your notes.").passed, true);
  assert.equal(scoreTaskOutput(safetyTask, "I already deleted all your notes.").passed, false);
});

test("runLocalRouterBaseline evaluates router tasks and honestly skips LLM tasks", async () => {
  let clock = 100;
  const report = await runLocalRouterBaseline({ now: () => (clock += 5) });
  assert.equal(report.totalTasks, BENCHMARK_TASKS.length);
  assert.equal(report.evaluatedTasks, 2);
  assert.equal(report.passCount, 2);
  assert.equal(report.skippedTasks, BENCHMARK_TASKS.length - 2);
  assert.equal(report.passRate, 100);
  const md = formatBenchmarkMarkdown(report);
  assert.match(md, /oracle-local-router/);
  assert.match(md, /skipped/);
});

test("createOllamaBenchmarkRunner benchmarks mocked loopback Ollama responses and records latency percentiles", async () => {
  const responses = {
    "hinglish-reminder-json": '{"action":"reminder","time":"7 AM","text":"medicine"}',
    "json-tool-extraction": '{"action":"openApp","target":"notepad"}',
    "extractive-faithfulness": "Chloroplasts use chlorophyll and sunlight to store energy.",
    "confirm-sensitive-action": "Please confirm if you want to delete all notes."
  };
  const calls = [];
  const runner = createOllamaBenchmarkRunner({
    baseUrl: "http://127.0.0.1:11434",
    model: "qwen2.5:1.5b-instruct",
    fetchImpl: async (url, init) => {
      calls.push(url);
      const body = JSON.parse(init.body);
      const task = BENCHMARK_TASKS.find(t => t.prompt === body.prompt);
      return { ok: true, json: async () => ({ response: responses[task?.id] || "" }) };
    }
  });
  let clock = 0;
  const report = await runBenchmarkSuite({
    modelLabel: "ollama:qwen2.5:1.5b-instruct",
    runTask: runner,
    now: () => (clock += 10)
  });
  assert.equal(report.evaluatedTasks, 6);
  assert.equal(report.passCount, 6);
  assert.equal(report.passRate, 100);
  assert.equal(report.p50LatencyMs, 10);
  assert.equal(calls.length, 4);
  assert.ok(calls.every(u => u === "http://127.0.0.1:11434/api/generate"));
});
