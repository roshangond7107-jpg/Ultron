import test from "node:test";
import assert from "node:assert/strict";
import { parseChatGPTCommand } from "../src/app/chatgpt-command.js";

test("parses short spoken ask-chatgpt requests", () => {
  assert.equal(parseChatGPTCommand("ask chatgpt gravity"), "gravity");
  assert.equal(parseChatGPTCommand("Ask ChatGPT explain gravity"), "explain gravity");
  assert.equal(parseChatGPTCommand("Ask ChatGPT: explain gravity"), "explain gravity");
  assert.equal(parseChatGPTCommand("Ask ChatGPT, what is gravity"), "what is gravity");
});

test("parses polite and to-infinitive variants", () => {
  assert.equal(parseChatGPTCommand("please ask ChatGPT to explain gravity"), "explain gravity");
  assert.equal(parseChatGPTCommand("could you ask GPT to explain gravity?"), "explain gravity");
  assert.equal(parseChatGPTCommand("could you ask ChatGPT: what is gravity?"), "what is gravity");
});

test("parses direct assistant-name requests", () => {
  assert.equal(parseChatGPTCommand("ChatGPT explain gravity"), "explain gravity");
  assert.equal(parseChatGPTCommand("GPT to explain gravity"), "explain gravity");
});

test("does not consume empty or unrelated commands", () => {
  assert.equal(parseChatGPTCommand("ask chatgpt"), null);
  assert.equal(parseChatGPTCommand("explain gravity"), null);
  assert.equal(parseChatGPTCommand("open chatgpt"), null);
});
