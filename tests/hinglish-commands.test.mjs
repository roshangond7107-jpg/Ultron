import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const fixture = JSON.parse(await readFile(new URL("./fixtures/hinglish-commands.json", import.meta.url), "utf8"));

test("Hinglish command corpus contains exactly 100 unique utterances", () => {
  assert.equal(fixture.count, 100);
  assert.equal(fixture.commands.length, 100);
  assert.equal(new Set(fixture.commands.map(item => item.id)).size, 100);
  assert.equal(new Set(fixture.commands.map(item => item.utterance.toLocaleLowerCase())).size, 100);
});

test("Hinglish corpus covers all required scripts, intents and risk labels", () => {
  const scripts = new Set(fixture.commands.map(item => item.script));
  const intents = new Set(fixture.commands.map(item => item.intent));
  const risks = new Set(fixture.commands.map(item => item.risk));
  for (const script of ["english", "roman-hinglish", "devanagari", "mixed"]) assert.ok(scripts.has(script), script);
  for (const intent of ["help","mode","tasks","reminders","study","calendar","notifications","voice","notes","quiz","privacy","search","settings"]) assert.ok(intents.has(intent), intent);
  for (const risk of ["read-only","local-write","external-action","permission-request"]) assert.ok(risks.has(risk), risk);
  assert.ok(fixture.commands.every(item => item.baselineStatus === "not-yet-verified"));
});

test("external and permission-sensitive examples are explicitly risk-labelled", () => {
  const external = fixture.commands.filter(item => item.risk === "external-action");
  const permission = fixture.commands.filter(item => item.risk === "permission-request");
  assert.ok(external.length >= 8);
  assert.ok(permission.length >= 4);
});
function expectedScript(utterance) {
  const hasLatin = /\p{Script=Latin}/u.test(utterance);
  const hasDevanagari = /\p{Script=Devanagari}/u.test(utterance);
  if (hasLatin && hasDevanagari) return "mixed";
  if (hasDevanagari) return "devanagari";
  const words = new Set(utterance.toLocaleLowerCase().match(/\p{L}+/gu) ?? []);
  const romanHindiMarkers = new Set("madad karo mujhe samjhao chahiye kaise karu ki dikhao pe wapas aao abhi kaunsa hai mere aaj ke kaam batao saare kaunse baaki hain kal kya kitni padhai hui meri shuru ka do kholo band kar chaloo chalana sikhao mein mera par date aur day dhoondo permission hatao internet karun karna".split(/\s+/));
  return [...words].some(word => romanHindiMarkers.has(word)) ? "roman-hinglish" : "english";
}

test("script labels match each utterance's writing system", () => {
  for (const command of fixture.commands) {
    assert.equal(command.script, expectedScript(command.utterance), command.id + ": " + command.utterance);
  }
});
