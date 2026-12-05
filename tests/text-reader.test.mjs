import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTextContent, readTextDocument } from "../src/study/text-reader.js";

function file(name, value, { size, bytes } = {}) {
  const data = bytes ?? new TextEncoder().encode(value).buffer;
  return {
    name,
    size: size ?? data.byteLength,
    async arrayBuffer() { return data; }
  };
}

test("normalizes a UTF-8 BOM and CRLF/CR line endings without rewriting Markdown", async () => {
  const source = "\uFEFF# Biology\r\n<script>kept as literal text</script>\rCell";
  const result = await readTextDocument(file("notes.MD", source));
  assert.equal(result.fileType, "md");
  assert.equal(result.text, "# Biology\n<script>kept as literal text</script>\nCell");
  assert.equal(result.characterCount, result.text.length);
  assert.equal(result.lineCount, 3);
});

test("supports TXT, MD and the long Markdown extension", async () => {
  assert.equal((await readTextDocument(file("notes.txt", "A\nB"))).fileType, "txt");
  assert.equal((await readTextDocument(file("notes.markdown", "## Notes"))).fileType, "md");
});

test("rejects unsupported extensions and malformed file objects", async () => {
  await assert.rejects(() => readTextDocument(file("photo.png", "x")), /Only \.txt and Markdown/);
  await assert.rejects(() => readTextDocument(null), /Choose a TXT or Markdown/);
  await assert.rejects(() => readTextDocument({ name: "notes.txt", size: 1 }), /Choose a TXT or Markdown/);
});

test("rejects empty and binary-looking text files", async () => {
  await assert.rejects(() => readTextDocument(file("empty.txt", "  \n")), /empty/);
  await assert.rejects(() => readTextDocument(file("binary.txt", "a\0b")), /binary data/);
  assert.throws(() => normalizeTextContent(null), /must be a string/);
});

test("rejects invalid UTF-8 instead of silently replacing bytes", async () => {
  const invalid = new Uint8Array([0xff, 0xfe, 0xfd]).buffer;
  await assert.rejects(() => readTextDocument(file("invalid.md", "", { bytes: invalid })), /valid UTF-8/);
});

test("enforces declared and actual byte limits before accepting content", async () => {
  const smallLimit = { maxBytes: 4 };
  await assert.rejects(() => readTextDocument(file("declared.txt", "12345"), smallLimit), /5 MB or smaller/);
  const oversizedActual = file("actual.md", "1234", { size: 1 });
  await assert.rejects(() => readTextDocument(oversizedActual, { maxBytes: 3 }), /5 MB or smaller/);
  await assert.rejects(() => readTextDocument(file("bad-size.txt", "x", { size: Number.NaN })), /5 MB or smaller/);
});
