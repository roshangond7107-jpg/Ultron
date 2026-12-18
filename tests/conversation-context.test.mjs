import test from "node:test";
import assert from "node:assert/strict";
import {
  detectStyleAdjustment,
  createAdaptiveConversationContext
} from "../src/ai/conversation-context.js";

test("detectStyleAdjustment recognizes pure and inline response depth/style directives", () => {
  const pureShort = detectStyleAdjustment("keep it short");
  assert.equal(pureShort.matched, true);
  assert.equal(pureShort.pure, true);
  assert.deepEqual(pureShort.patch, { responseLength: "short", answerDepth: "concise" });

  const pureStep = detectStyleAdjustment("explain step-by-step");
  assert.equal(pureStep.matched, true);
  assert.equal(pureStep.pure, true);
  assert.deepEqual(pureStep.patch, { explanationStyle: "step-by-step" });

  const inlineDeep = detectStyleAdjustment("explain photosynthesis in detail");
  assert.equal(inlineDeep.matched, true);
  assert.equal(inlineDeep.pure, false);
  assert.deepEqual(inlineDeep.patch, { responseLength: "detailed", answerDepth: "deep" });
  assert.equal(inlineDeep.strippedQuery, "explain photosynthesis");
});

test("createAdaptiveConversationContext resolves follow-up references against recent topic", () => {
  const ctx = createAdaptiveConversationContext();
  const first = ctx.resolveTurn("explain neural networks");
  assert.equal(first.kind, "direct");
  assert.equal(first.resolvedInput, "explain neural networks");

  ctx.recordTurn({ role: "assistant", text: "Neural networks learn patterns from weighted layers." });

  const follow = ctx.resolveTurn("give an example of that");
  assert.equal(follow.kind, "follow-up");
  assert.equal(follow.followUpResolved, true);
  assert.match(follow.resolvedInput, /regarding: explain neural networks/i);
});

test("createAdaptiveConversationContext asks clarification for bare commands and completes on next turn", () => {
  const ctx = createAdaptiveConversationContext();

  const barePronoun = ctx.resolveTurn("tell me more");
  assert.equal(barePronoun.kind, "clarification");
  assert.match(barePronoun.clarificationPrompt, /clarify or expand/i);

  const bareOpen = ctx.resolveTurn("open");
  assert.equal(bareOpen.kind, "clarification");
  assert.match(bareOpen.clarificationPrompt, /which app, window, or file/i);

  const completed = ctx.resolveTurn("notepad");
  assert.equal(completed.kind, "clarification-completed");
  assert.equal(completed.resolvedInput, "open notepad");

  ctx.clear();
  assert.equal(ctx.snapshot().lastTopic, "");
  assert.equal(ctx.snapshot().pendingClarification, null);
});

test("createAdaptiveConversationContext supports repeat continuity and history fallback", () => {
  const ctx = createAdaptiveConversationContext();
  const fromHistory = ctx.resolveTurn("explain that", {
    history: [
      { role: "user", content: "what is TCP handshake" },
      { role: "assistant", content: "SYN, SYN-ACK, ACK establishes a connection." }
    ]
  });
  assert.equal(fromHistory.kind, "follow-up");
  assert.match(fromHistory.resolvedInput, /TCP handshake/);

  const repeat = ctx.resolveTurn("repeat that", {
    history: [{ role: "assistant", content: "SYN, SYN-ACK, ACK establishes a connection." }]
  });
  assert.equal(repeat.kind, "repeat-reply");
  assert.match(repeat.resolvedInput, /SYN, SYN-ACK, ACK/);
});
