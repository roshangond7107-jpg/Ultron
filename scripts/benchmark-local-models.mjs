import os from "node:os";
import { performance } from "node:perf_hooks";
import {
  assessLaptopTier,
  createOllamaBenchmarkRunner,
  formatBenchmarkMarkdown,
  runBenchmarkSuite,
  runLocalRouterBaseline
} from "../src/ai/local-model-benchmark.js";

function parseArgs(argv) {
  const opts = { json: false, ollamaUrl: "", model: "", timeoutMs: 30_000 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") opts.json = true;
    else if (arg === "--ollama-url" && argv[i + 1]) opts.ollamaUrl = argv[++i];
    else if (arg === "--model" && argv[i + 1]) opts.model = argv[++i];
    else if (arg === "--timeout-ms" && argv[i + 1]) opts.timeoutMs = Number(argv[++i]) || 30_000;
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const cpus = os.cpus() || [];
const hostProfile = assessLaptopTier({
  cpuCount: cpus.length || 1,
  cpuModel: cpus[0]?.model || "Unknown CPU",
  arch: os.arch(),
  totalMemBytes: os.totalmem(),
  freeMemBytes: os.freemem()
});
const now = () => performance.now();

let report;
if (opts.model) {
  const runner = createOllamaBenchmarkRunner({
    baseUrl: opts.ollamaUrl || "http://127.0.0.1:11434",
    model: opts.model,
    timeoutMs: opts.timeoutMs
  });
  report = await runBenchmarkSuite({
    modelLabel: `ollama:${opts.model}`,
    hostProfile,
    runTask: runner,
    now
  });
} else {
  report = await runLocalRouterBaseline({ hostProfile, now });
}

if (opts.json) {
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} else {
  process.stdout.write(formatBenchmarkMarkdown(report) + "\n");
}
