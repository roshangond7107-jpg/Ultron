import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_OCR_IMAGE_BYTES,
  computePdfRasterViewport,
  createLocalOcrWorker,
  rasterizePdfPageForOcr,
  validateOcrImageFile
} from "../src/study/ocr-reader.js";
import { summarizeOcrQuality } from "../src/study/ocr-quality.js";

test("creates a local bilingual OCR worker pointing to local vendor/tesseract assets", async () => {
  let args;
  const fake = {
    createWorker: async (...values) => {
      args = values;
      return {
        recognize: async () => ({ data: { text: "  नमस्ते ORACLE  ", confidence: 91 } }),
        terminate: async () => {}
      };
    }
  };
  const worker = await createLocalOcrWorker({ TesseractImpl: fake });
  assert.equal(args[0], "eng+hin");
  assert.equal(args[1], 1);
  assert.ok(args[2].workerPath.includes("vendor/tesseract/worker.min.js"));
  assert.ok(args[2].corePath.includes("vendor/tesseract/core/"));
  assert.ok(args[2].langPath.includes("vendor/tesseract/lang/"));
  assert.equal(args[2].gzip, true);

  const result = await worker.recognize({});
  assert.equal(result.text, "नमस्ते ORACLE");
  assert.equal(result.confidence, 91);
  assert.equal(result.language, "eng+hin");
  await worker.terminate();
});

test("forwards OCR progress events and supports eng, hin, and eng+hin", async () => {
  let logger;
  const fake = {
    createWorker: async (_lang, _oem, options) => {
      logger = options.logger;
      return {
        recognize: async () => ({ data: { text: "हिन्दी पाठ", confidence: 84 } }),
        terminate: async () => {}
      };
    }
  };
  const progress = [];
  const worker = await createLocalOcrWorker({
    TesseractImpl: fake,
    language: "hin",
    onProgress: (value) => progress.push(value)
  });
  logger({ status: "recognizing text", progress: 0.5 });
  assert.equal(progress[0].progress, 0.5);
  assert.equal((await worker.recognize({})).language, "hin");
  await worker.terminate();
});

test("rejects unsupported OCR languages, missing assets, and post-termination calls", async () => {
  await assert.rejects(() => createLocalOcrWorker({ language: "fra" }), /supported OCR languages/);
  await assert.rejects(() => createLocalOcrWorker({ TesseractImpl: null }), /Run npm install/);

  let terminations = 0;
  const worker = await createLocalOcrWorker({
    TesseractImpl: {
      createWorker: async () => ({
        recognize: async () => ({ data: { text: "ok" } }),
        terminate: async () => { terminations += 1; }
      })
    }
  });
  await worker.terminate();
  await worker.terminate();
  assert.equal(terminations, 1);
  await assert.rejects(() => worker.recognize({}), /terminated/);
});

test("validates OCR image file types and 10 MB size safeguard", () => {
  assert.throws(() => validateOcrImageFile(null), /Choose an image file/);
  assert.throws(() => validateOcrImageFile({ name: "doc.pdf", type: "application/pdf", size: 100 }), /PNG, JPEG/);
  assert.throws(() => validateOcrImageFile({ name: "empty.png", type: "image/png", size: 0 }), /empty/);
  assert.throws(
    () => validateOcrImageFile({ name: "huge.png", type: "image/png", size: MAX_OCR_IMAGE_BYTES + 1 }),
    /10 MB/
  );
  const ok = validateOcrImageFile({ name: "notes.jpg", type: "image/jpeg", size: 2048 });
  assert.equal(ok.name, "notes.jpg");
});

test("caps PDF rasterization scale at 1.5 and total pixels at 8 megapixels", async () => {
  const normalPage = { getViewport: ({ scale }) => ({ width: 800 * scale, height: 1000 * scale }) };
  const normal = computePdfRasterViewport(normalPage);
  assert.equal(normal.scale, 1.5);
  assert.equal(normal.width * normal.height <= 8_000_000, true);

  const hugePage = {
    getViewport: ({ scale }) => ({ width: 4000 * scale, height: 4000 * scale }),
    render: () => ({ promise: Promise.resolve() })
  };
  const bounded = computePdfRasterViewport(hugePage);
  assert.ok(bounded.scale < 1.5);
  assert.ok(bounded.width * bounded.height <= 8_000_000);

  const rendered = await rasterizePdfPageForOcr(
    { numPages: 2, getPage: async () => hugePage },
    1,
    {
      createCanvas: (width, height) => ({
        width,
        height,
        getContext: () => ({})
      })
    }
  );
  assert.equal(rendered.pageNumber, 1);
  assert.ok(rendered.width * rendered.height <= 8_000_000);
});

test("summarizes OCR quality without fabricating confidence when omitted", () => {
  const high = summarizeOcrQuality({ text: "Electrostatics describes electric charges at rest.", confidence: 92 });
  assert.equal(high.rating, "High");
  assert.equal(high.confidence, 92);
  assert.equal(high.warning, "");

  const low = summarizeOcrQuality({ text: "hi", confidence: 41 });
  assert.equal(low.rating, "Low");
  assert.match(low.warning, /Low OCR confidence/);

  const unrated = summarizeOcrQuality({ text: "This sentence has no reported confidence score." });
  assert.equal(unrated.rating, "Unrated");
  assert.equal(unrated.confidence, null);

  const empty = summarizeOcrQuality({ text: "   ", confidence: 0 });
  assert.match(empty.warning, /No recognizable text/);
});
