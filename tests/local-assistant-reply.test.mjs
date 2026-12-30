import test from "node:test";
import assert from "node:assert/strict";
import { buildLocalAssistantReply } from "../src/ai/local-assistant-reply.js";

test("greets naturally in English and Hinglish using real task/reminder counts", () => {
  const en = buildLocalAssistantReply("hello", {
    mode: "oracle",
    language: "en",
    now: new Date("2026-12-30T09:00:00"),
    tasks: ["Revise physics", "Buy notebook"],
    events: [{ msg: "Call mentor", at: Date.now() + 60000 }]
  });
  assert.match(en.text, /Good morning/i);
  assert.match(en.text, /2 tasks/);
  assert.match(en.text, /1 reminder/);
  assert.equal(en.url, null);

  const hi = buildLocalAssistantReply("namaste kaise ho", {
    mode: "oracle",
    language: "auto",
    tasks: ["Solve PYQs"],
    events: []
  });
  assert.match(hi.text, /1 tasks/);
  assert.match(hi.text, /ready hoon/i);

  const ultron = buildLocalAssistantReply("hi", { mode: "ultron", language: "en", tasks: [], events: [] });
  assert.match(ultron.text, /ULTRON online/i);
});

test("explains real identity and capabilities without inventing cloud access", () => {
  const reply = buildLocalAssistantReply("tum kaun ho", {
    mode: "oracle",
    online: false,
    helperConnected: false
  });
  assert.match(reply.text, /ORACLE/);
  assert.match(reply.text, /Offline/i);
  assert.match(reply.text, /Not connected/i);
});

test("builds focused day plan from real tasks, reminders, notes, quiz and projects", () => {
  const plan = buildLocalAssistantReply("mera din plan karo", {
    mode: "oracle",
    tasks: ["Revise organic chemistry", "Practice flashcards"],
    events: [{ msg: "Mock test", at: new Date("2026-12-31T10:00:00").getTime() }],
    notes: [{ title: "GOC Notes", body: "Inductive effect" }],
    quizCount: 12,
    projects: [{ name: "ORACLE V1" }]
  });
  assert.match(plan.text, /Aaj ka Focused Plan/);
  assert.match(plan.text, /Revise organic chemistry/);
  assert.match(plan.text, /Mock test/);
  assert.match(plan.text, /1 notes/);
  assert.match(plan.text, /12 quiz questions/);
  assert.match(plan.text, /ORACLE V1/);

  const empty = buildLocalAssistantReply("plan my day", { tasks: [], events: [], notes: [], quizCount: 0 });
  assert.match(empty.text, /No saved tasks yet/i);
});

test("recalls real matching local notes, tasks, memory facts and projects", () => {
  const recall = buildLocalAssistantReply("show my organic notes", {
    tasks: ["Finish organic worksheet"],
    notes: [{ title: "Organic Chemistry", body: "Hybridization rules" }],
    memoryFacts: [{ topic: "exam", text: "Organic carries high weightage" }],
    projects: []
  });
  assert.match(recall.text, /3 matching items/);
  assert.match(recall.text, /Finish organic worksheet/);
  assert.match(recall.text, /Organic Chemistry/);
  assert.match(recall.text, /high weightage/);
});

test("provides a friendly conversational fallback with ChatGPT handoff URL", () => {
  const fallback = buildLocalAssistantReply("explain quantum tunneling simply", {
    mode: "oracle",
    chatgptUrl: "https://chatgpt.com/?q=explain%20quantum%20tunneling%20simply"
  });
  assert.doesNotMatch(fallback.text, /not one of my commands/i);
  assert.match(fallback.text, /No AI model is enabled/i);
  assert.equal(fallback.url, "https://chatgpt.com/?q=explain%20quantum%20tunneling%20simply");
});
