import test from "node:test";
import assert from "node:assert/strict";
import { splitFencedCodeBlocks, createCodeBlockElement } from "../src/ui/code-blocks.js";

function makeFakeDoc() {
  return {
    createElement(tag) {
      const listeners = new Map();
      return {
        tagName: tag.toUpperCase(),
        className: "",
        type: "",
        textContent: "",
        dataset: {},
        attrs: {},
        children: [],
        setAttribute(k, v) { this.attrs[k] = v; },
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.children.push(node); return node; },
        addEventListener(type, fn) { listeners.set(type, fn); },
        click() { listeners.get("click")?.(); }
      };
    }
  };
}

test("splitFencedCodeBlocks splits prose and fenced code blocks with language tags", () => {
  const sample = "Intro text\n```js\nconst x = 1;\n```\nMiddle\n```\nplain code\n```\nTail";
  const parts = splitFencedCodeBlocks(sample);
  assert.equal(parts.length, 5);
  assert.deepEqual(parts[0], { type: "text", value: "Intro text\n" });
  assert.deepEqual(parts[1], { type: "code", lang: "js", code: "const x = 1;" });
  assert.deepEqual(parts[2], { type: "text", value: "\nMiddle\n" });
  assert.deepEqual(parts[3], { type: "code", lang: "code", code: "plain code" });
  assert.deepEqual(parts[4], { type: "text", value: "\nTail" });
});

test("splitFencedCodeBlocks preserves plain text and unclosed fences safely", () => {
  assert.deepEqual(splitFencedCodeBlocks("Hello ULTRON"), [{ type: "text", value: "Hello ULTRON" }]);
  const unclosed = "Start ```js\nconst a = 2;";
  assert.deepEqual(splitFencedCodeBlocks(unclosed), [{ type: "text", value: unclosed }]);
});

test("createCodeBlockElement renders header, code text, and copies code on click", async () => {
  let copied = "";
  const doc = makeFakeDoc();
  const nav = {
    clipboard: {
      writeText(value) {
        copied = value;
        return Promise.resolve();
      }
    }
  };
  const el = createCodeBlockElement({
    lang: "python",
    code: "print('ultron')",
    documentRef: doc,
    navigatorRef: nav,
    setTimeoutFn: () => 1
  });
  const header = el.children[0];
  const pre = el.children[1];
  assert.equal(header.children[0].textContent, "python");
  assert.equal(header.children[1].textContent, "Copy code");
  assert.equal(pre.children[0].textContent, "print('ultron')");

  header.children[1].click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(copied, "print('ultron')");
  assert.equal(header.children[1].textContent, "Copied");
  assert.equal(header.children[1].dataset.copied, "true");
});
