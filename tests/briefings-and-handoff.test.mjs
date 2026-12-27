import test from "node:test";
import assert from "node:assert/strict";
import {
  formatSpokenBriefing,
  createBriefingSession,
  buildChatGptBrowserHandoff
} from "../src/research/briefings-and-handoff.js";

test("createBriefingSession formats spoken briefing and supports numbered, next, and topic deep dives", () => {
  const session = createBriefingSession();
  const emptyDive = session.deepDive("1");
  assert.equal(emptyDive.ok, false);

  const report = {
    topic: "Solid-state batteries",
    findings: [
      "Sulfide electrolytes improved room-temperature conductivity [1]",
      "Pilot manufacturing lines face moisture-control challenges [2]"
    ],
    citations: [
      { index: 1, title: "Battery Lab 2026", url: "https://example.org/lab", freshness: "Fresh (2d old)" },
      { index: 2, title: "Manufacturing Weekly", url: "https://example.org/mfg", freshness: "Recent (20d old)" }
    ]
  };

  const briefing = session.load(report);
  assert.equal(briefing.items.length, 2);
  assert.doesNotMatch(briefing.spokenText, /\[1\]/);
  assert.match(briefing.displayText, /Battery Lab 2026/);

  const dive1 = session.deepDive("1");
  assert.equal(dive1.ok, true);
  assert.match(dive1.spokenText, /Deep dive on point 1/);
  assert.match(dive1.displayText, /https:\/\/example\.org\/lab/);

  const diveNext = session.deepDive("next");
  assert.equal(diveNext.ok, true);
  assert.equal(diveNext.item.index, 2);

  const diveTopic = session.deepDive("moisture");
  assert.equal(diveTopic.ok, true);
  assert.equal(diveTopic.item.index, 2);
});

test("buildChatGptBrowserHandoff builds signed-in browser URL without API keys and respects offline status", () => {
  assert.throws(() => buildChatGptBrowserHandoff("   "), /Enter a question/);

  const offline = buildChatGptBrowserHandoff("Explain Krebs cycle", {
    contextSnippet: "Revise biology chapter 14",
    isOnline: false
  });
  assert.equal(offline.requiresApiKey, false);
  assert.equal(offline.onlineReady, false);
  assert.match(offline.targetUrl, /^https:\/\/chatgpt\.com\/\?q=/);
  assert.match(decodeURIComponent(offline.targetUrl), /Explain Krebs cycle/);
  assert.match(offline.notice, /Network access is currently off/);

  const online = buildChatGptBrowserHandoff("Compare RNA and DNA", { isOnline: true });
  assert.equal(online.onlineReady, true);
  assert.match(online.notice, /already signed-in ChatGPT session/);
});
