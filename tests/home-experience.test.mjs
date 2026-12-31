import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildGreeting, readHomeData, mountHomeExperience, selectFollowUpSuggestions } from "../src/ui/shell/home-experience.js";

function makeStorage(value) {
  return { getItem: key => (key === "oracle" ? value : null) };
}

class FakeClassList {
  constructor() { this.set = new Set(); }
  toggle(name, force) {
    const next = force === undefined ? !this.set.has(name) : Boolean(force);
    if (next) this.set.add(name);
    else this.set.delete(name);
    return next;
  }
  contains(name) { return this.set.has(name); }
}

class FakeNode {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.className = "";
    this.classList = new FakeClassList();
    this.attrs = {};
    this.textContent = "";
    this.handlers = {};
  }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
  click() { for (const fn of this.handlers.click || []) fn(); }
  querySelector() { return null; }
  remove() {}
  collect(out = []) { out.push(this); for (const c of this.children) c.collect?.(out); return out; }
  text() { return this.collect().map(n => n.textContent).join(" "); }
}

function makeDom() {
  const documentElement = new FakeNode("html");
  documentElement.dataset.assistantMode = "oracle";
  const chips = new FakeNode("div");
  const tile = new FakeNode("button");
  tile.textContent = "My tasks";
  chips.children.push(tile);
  const statusBar = new FakeNode("div");
  statusBar.id = "hudStatusBar";
  const documentRef = {
    documentElement,
    createElement: tag => new FakeNode(tag),
    getElementById: id => (id === "chips" ? chips : id === "hudStatusBar" ? statusBar : null)
  };
  return { documentRef, documentElement, chips, tile, statusBar, frame: new FakeNode("div"), chatPane: new FakeNode("main"), windowRef: { addEventListener() {} } };
}

test("buildGreeting follows the time of day, uses a real name and switches voice for ULTRON", () => {
  assert.equal(buildGreeting(8, { name: "Roshan" }).title, "Good Morning, Roshan");
  assert.equal(buildGreeting(13).title, "Good Afternoon");
  assert.equal(buildGreeting(19).title, "Good Evening");
  assert.equal(buildGreeting(2).title, "Good Night");
  assert.match(buildGreeting(9, { mode: "ultron" }).title, /Directive console online/);
  assert.equal(buildGreeting("bad").title, "Good Afternoon");
});

test("readHomeData reads only real stored data and survives corrupt or missing storage", () => {
  const data = readHomeData(makeStorage(JSON.stringify({
    name: ["Asha"],
    tasks: ["Revise biology", { title: "Pay fees" }, 7],
    events: [{ msg: "Later", at: 2000 }, { msg: "Soon", at: 1000 }],
    notes: ["a", "b"],
    quiz: [{}]
  })), { isOnline: () => true, memory: { facts: () => [1, 2, 3], projects: () => [1] }, windows: { status: () => ({ connected: true }) } });
  assert.equal(data.name, "Asha");
  assert.deepEqual(data.tasks, ["Revise biology", "Pay fees"]);
  assert.equal(data.events[0].msg, "Soon");
  assert.equal(data.notes, 2);
  assert.equal(data.quiz, 1);
  assert.equal(data.facts, 3);
  assert.equal(data.projects, 1);
  assert.equal(data.online, true);
  assert.equal(data.helperConnected, true);

  for (const bad of ["{not json", "null", "[]", null]) {
    const safe = readHomeData(makeStorage(bad));
    assert.deepEqual(safe.tasks, []);
    assert.equal(safe.online, false);
  }
});

test("mountHomeExperience renders the hero, tile glyphs and a dock built from stored tasks, and refreshes on mode change", () => {
  const dom = makeDom();
  let stored = JSON.stringify({ name: ["Asha"], tasks: ["Revise biology"], events: [], notes: [1] });
  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    runtimeProvider: () => ({ isOnline: () => false, memory: { facts: () => [], projects: () => [] }, windows: { status: () => ({ connected: false }) } }),
    storage: { getItem: () => stored },
    now: () => new Date("2026-12-30T19:00:00")
  });

  assert.ok(home);
  assert.equal(dom.chatPane.children[0].className, "home-hero");
  assert.match(dom.chatPane.children[0].text(), /ORACLE/);
  assert.match(dom.chatPane.children[0].text(), /Good Evening, Asha/);
  assert.equal(dom.tile.dataset.glyph, "☑");
  assert.equal(dom.tile.dataset.sub, "Check pending");
  const dockText = dom.frame.children[0].text();
  assert.match(dockText, /Revise biology/);
  assert.match(dockText, /Offline/);
  assert.match(dockText, /Not connected/);

  stored = JSON.stringify({ name: ["Asha"], tasks: ["Revise biology", "Submit lab report"] });
  dom.documentElement.dataset.assistantMode = "ultron";
  home.refresh();
  assert.match(dom.chatPane.children[0].text(), /ULTRON/);
  assert.match(dom.chatPane.children[0].text(), /Directive console online, Asha/);
  assert.match(dom.frame.children[0].text(), /Submit lab report/);
  assert.match(dom.frame.children[0].text(), /ULTRON/);
});

test("home layout is desktop-only, stays visible with saved history, tiles reuse the real chips, and the module is precached", async () => {
  const css = await readFile(new URL("../src/ui/shell/themes.css", import.meta.url), "utf8");
  assert.match(css, /\.home-hero,\s*\.oracle-right-dock\s*\{\s*display:\s*none/);
  assert.match(css, /@media \(min-width: 860px\)[\s\S]*\.chat-pane \.home-hero\s*\{\s*display:\s*grid/);
  assert.doesNotMatch(css, /:not\(:has\(#log \.m\.me\)\)\s+(\.home-hero|#chips)/);
  assert.match(css, /@media \(min-width: 860px\)[\s\S]*#chips button::before[\s\S]*attr\(data-glyph\)/);
  assert.match(css, /@media \(min-width: 1180px\)[\s\S]*grid-template-columns:\s*auto minmax\(0, 1fr\) 300px/);
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /src\/ui\/shell\/home-experience\.js/);
  const jarvisCss = await readFile(new URL("../src/ui/jarvis-hud.css", import.meta.url), "utf8");
  assert.match(jarvisCss, /:not\(\.show-hud-details\)\s+\.hud-live-pill/);
  assert.match(jarvisCss, /:not\(\.show-hud-details\)\s+\.oracle-context-bar/);
  const desktopIdx = jarvisCss.indexOf("@media (min-width: 860px)");
  assert.ok(desktopIdx >= 0, "Jarvis desktop mockup media query must exist");
  const desktopBlock = jarvisCss.slice(desktopIdx);
  assert.match(desktopBlock, /:not\(\.hud-compact\) \.chat-pane \.stage\s*\{\s*display:\s*contents/);
  assert.match(desktopBlock, /\.chat-pane \.stage > \.voice-actions\s*\{\s*order:\s*1/);
  assert.match(desktopBlock, /\.chat-pane \.home-hero\s*\{\s*order:\s*2/);
  assert.match(desktopBlock, /\.chat-pane #f\s*\{\s*order:\s*3/);
  assert.match(desktopBlock, /\.chat-pane #chips\s*\{\s*order:\s*4/);
  assert.match(desktopBlock, /\.chat-pane \.stage > #status\s*\{\s*order:\s*5[\s\S]*grid-column:\s*auto/);
  assert.match(desktopBlock, /\.chat-pane \.stage > \.stage-quick-row\s*\{\s*order:\s*5[\s\S]*justify-content:\s*center/);
  assert.match(desktopBlock, /\.chat-pane #log\s*\{\s*order:\s*6/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane \.home-hero\s*\{\s*order:\s*1/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane #f\s*\{\s*order:\s*2/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane #chips\s*\{\s*order:\s*3/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane \.stage #mic\s*\{\s*width:\s*44px/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane #log[\s\S]*display:\s*none/);
  assert.match(desktopBlock, /\[data-home-view="chat"\] \.chat-pane #log\s*\{\s*order:\s*2;\s*flex:\s*1 1 auto/);
  assert.match(desktopBlock, /\[data-home-view="chat"\] \.chat-pane #chatSuggestions\s*\{\s*order:\s*3/);
  assert.match(desktopBlock, /\[data-home-view="chat"\] \.chat-pane #f\s*\{\s*order:\s*4/);
  assert.match(desktopBlock, /html\.hud-compact\[data-ui-theme="jarvis"\] \.chat-pane \.stage #mic[\s\S]*width:\s*42px/);
  assert.match(desktopBlock, /html\[data-ui-theme="jarvis"\] body\s*\{[\s\S]*max-width:\s*none;[\s\S]*height:\s*100dvh;/);
  assert.match(desktopBlock, /\[data-home-view="home"\]:not\(\.hud-compact\) \.chat-pane #chips\s*\{\s*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(desktopBlock, /html\.hud-compact\[data-ui-theme="jarvis"\] \.chat-pane #log\s*\{\s*order:\s*2;\s*display:\s*flex;\s*flex:\s*1 1 auto/);
  assert.match(desktopBlock, /html\.hud-compact\[data-ui-theme="jarvis"\] \.oracle-nav-rail:not\(\.is-expanded\)/);
  assert.doesNotMatch(jarvisCss.slice(0, desktopIdx), /\.chat-pane #f\s*\{\s*order:/, "mobile layout must keep natural DOM order");
  assert.doesNotMatch(jarvisCss.slice(0, desktopIdx), /display:\s*contents/, "mobile layout must not flatten .stage");
  assert.doesNotMatch(jarvisCss.slice(0, desktopIdx), /data-home-view="home"/, "mobile layout must never hide #log");
  assert.doesNotMatch(jarvisCss.slice(0, desktopIdx), /height:\s*100dvh/, "mobile layout must not lock viewport height");
});

test("capture-phase submit scrolls #log, accent swatches persist safely, and rail profile shows real state", () => {
  const dom = makeDom();
  const saved = new Map([["oracle", JSON.stringify({ name: ["Roshan"] })]]);
  const form = new FakeNode("form");
  const submitCaptures = [];
  form.addEventListener = (type, fn, opts) => {
    (form.handlers[type] ||= []).push(fn);
    if (type === "submit") submitCaptures.push(Boolean(opts));
  };
  const log = new FakeNode("div");
  log.scrollHeight = 640;
  log.scrollTop = 0;
  const rail = new FakeNode("nav");
  rail.id = "oracleNavRail";
  const origGet = dom.documentRef.getElementById;
  dom.documentRef.getElementById = id => (id === "f" ? form : id === "log" ? log : id === "oracleNavRail" ? rail : origGet(id));
  dom.documentRef.querySelector = () => null;

  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) }
  });

  // Capture-phase submit reveals #log before main.js appends & auto-scrolls.
  assert.equal(submitCaptures[0], true);
  for (const fn of form.handlers.submit || []) fn({});
  assert.equal(home.getView(), "chat");
  assert.equal(log.scrollTop, 640);

  // Sidebar profile shows real user name and truthful status.
  const railProfile = rail.children.find(n => n.id === "homeRailProfile");
  assert.ok(railProfile);
  assert.match(railProfile.text(), /Roshan/);
  assert.match(railProfile.text(), /Offline · Ready/);

  // Accent swatch updates dataset and persists safely.
  const violetSwatch = dom.frame.children[0].collect().find(n => n.dataset?.accentSwatch === "violet");
  assert.ok(violetSwatch);
  violetSwatch.click();
  assert.equal(dom.documentElement.dataset.accentColor, "violet");
  assert.equal(saved.get("oracle-accent-color"), "violet");

  home.destroy();
});

test("2-state Home and Chat views open ChatGPT-first with history, pin Home on Back Home, and switch cleanly", () => {
  // Empty #log starts on Home View.
  const emptyDom = makeDom();
  const emptyHome = mountHomeExperience({
    documentRef: emptyDom.documentRef,
    windowRef: emptyDom.windowRef,
    frame: emptyDom.frame,
    chatPane: emptyDom.chatPane,
    storage: { getItem: () => "{}" }
  });
  assert.equal(emptyHome.getView(), "home");
  emptyHome.destroy();

  const dom = makeDom();
  const form = new FakeNode("form");
  const mic = new FakeNode("button");
  const log = new FakeNode("div");
  const msg1 = new FakeNode("div");
  msg1.className = "msg-row";
  log.children.push(msg1);
  const origGet = dom.documentRef.getElementById;
  dom.documentRef.getElementById = id => (id === "f" ? form : id === "mic" ? mic : id === "log" ? log : origGet(id));
  dom.documentRef.querySelector = () => null;

  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: () => "{}" }
  });

  // Saved history opens straight into Chat View like ChatGPT.
  assert.equal(home.getView(), "chat");
  assert.equal(dom.documentElement.dataset.homeView, "chat");
  const resumeBtn = dom.chatPane.children.find(n => n.id === "homeResumeChat");
  const backBtn = dom.chatPane.children.find(n => n.id === "chatBackHome");
  assert.ok(resumeBtn && backBtn);
  assert.equal(resumeBtn.hidden, false);
  assert.match(resumeBtn.textContent, /\(1\)/);

  // Back Home returns to spotless Home View and stays pinned across refresh().
  backBtn.click();
  assert.equal(home.getView(), "home");
  home.refresh();
  assert.equal(home.getView(), "home");
  assert.equal(log.children.length, 1);

  // Resume opens Chat View without clearing messages.
  resumeBtn.click();
  assert.equal(home.getView(), "chat");
  assert.equal(log.children.length, 1);

  // Submitting #f switches to Chat View.
  backBtn.click();
  for (const fn of form.handlers.submit || []) fn({});
  assert.equal(home.getView(), "chat");

  // Clicking a quick tile switches to Chat View.
  home.setView("home");
  for (const fn of dom.chips.handlers.click || []) fn({ target: dom.tile });
  assert.equal(home.getView(), "chat");

  // Clicking #mic switches to Chat View so mic status/errors appear immediately.
  home.setView("home");
  mic.click();
  assert.equal(home.getView(), "chat");

  home.destroy();
});

test("wide desktop auto-expands nav rail and Compact HUD collapses rail and overview dock", () => {
  const dom = makeDom();
  dom.windowRef = { innerWidth: 1280, addEventListener() {} };
  const rail = new FakeNode("nav");
  rail.id = "oracleNavRail";
  const railToggle = new FakeNode("button");
  railToggle.className = "oracle-rail-toggle";
  rail.querySelector = sel => (sel === ".oracle-rail-toggle" ? railToggle : null);
  const origGet = dom.documentRef.getElementById;
  dom.documentRef.getElementById = id => (id === "oracleNavRail" ? rail : origGet(id));

  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: () => "{}" }
  });

  assert.equal(rail.classList.contains("is-expanded"), true);
  assert.equal(railToggle.getAttribute("aria-expanded"), "true");

  const overviewBtn = dom.statusBar.children.find(n => n.id === "overviewDockToggle");
  overviewBtn.click();
  assert.equal(dom.documentElement.classList.contains("show-overview-dock"), true);

  // Entering Compact HUD collapses the rail and hides Overview dock.
  dom.documentElement.classList.toggle("hud-compact", true);
  home.refresh();
  assert.equal(rail.classList.contains("is-expanded"), false);
  assert.equal(railToggle.getAttribute("aria-expanded"), "false");
  assert.equal(dom.documentElement.classList.contains("show-overview-dock"), false);
  assert.equal(overviewBtn.getAttribute("aria-expanded"), "false");
  assert.equal(overviewBtn.textContent, "Overview");

  // User clicking the menu button inside Compact HUD opens it and refresh() keeps it open.
  railToggle.addEventListener("click", () => {
    const next = rail.classList.toggle("is-expanded");
    railToggle.setAttribute("aria-expanded", String(next));
  });
  railToggle.click();
  home.refresh();
  assert.equal(rail.classList.contains("is-expanded"), true);
  assert.equal(railToggle.getAttribute("aria-expanded"), "true");

  // Leaving Compact HUD restores expanded desktop rail automatically.
  dom.documentElement.classList.toggle("hud-compact", false);
  home.refresh();
  assert.equal(rail.classList.contains("is-expanded"), true);
  assert.equal(railToggle.getAttribute("aria-expanded"), "true");

  home.destroy();
});

test("telemetry and overview dock stay tucked away as optional toggles until clicked", () => {
  const dom = makeDom();
  mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: () => "{}" }
  });
  const detailsBtn = dom.statusBar.children.find(n => n.id === "telemetryToggle");
  const overviewBtn = dom.statusBar.children.find(n => n.id === "overviewDockToggle");
  assert.ok(detailsBtn && overviewBtn);
  assert.equal(detailsBtn.getAttribute("aria-expanded"), "false");
  assert.equal(overviewBtn.getAttribute("aria-expanded"), "false");
  assert.equal(dom.documentElement.classList.contains("show-hud-details"), false);
  assert.equal(dom.documentElement.classList.contains("show-overview-dock"), false);

  detailsBtn.click();
  assert.equal(dom.documentElement.classList.contains("show-hud-details"), true);
  assert.equal(detailsBtn.getAttribute("aria-expanded"), "true");

  overviewBtn.click();
  assert.equal(dom.documentElement.classList.contains("show-overview-dock"), true);
  assert.equal(overviewBtn.getAttribute("aria-expanded"), "true");
});

test("home experience sets mockup placeholder and wires side-by-side quick options to real controls", () => {
  const dom = makeDom();
  const input = new FakeNode("input");
  input.placeholder = "Say or type: help";
  const clicks = [];
  const makeControl = id => {
    const btn = new FakeNode("button");
    btn.id = id;
    btn.addEventListener("click", () => clicks.push(id));
    return btn;
  };
  const paletteTrigger = makeControl("paletteTrigger");
  const controls = {
    t: input,
    modeToggle: makeControl("modeToggle"),
    quickNetworkToggle: makeControl("quickNetworkToggle"),
    paletteTrigger,
    compactStageToggle: makeControl("compactStageToggle")
  };
  const origGet = dom.documentRef.getElementById;
  dom.documentRef.getElementById = id => {
    if (id === "paletteTrigger") return paletteTrigger;
    return controls[id] || origGet(id);
  };

  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: () => "{}" }
  });

  // paletteTrigger click is verified via the mock control above.

  assert.equal(input.placeholder, "Ask me anything...");
  const optionBtns = dom.frame.children[0].collect().filter(n => n.dataset?.homeOption);
  assert.equal(optionBtns.length, 4);
  for (const btn of optionBtns) btn.click();
  assert.deepEqual(clicks, ["modeToggle", "quickNetworkToggle", "paletteTrigger", "compactStageToggle"]);

  dom.documentElement.dataset.assistantMode = "ultron";
  home.refresh();
  assert.equal(input.placeholder, "Enter directive or command…");
  home.destroy();
});

test("Ctrl+K command palette filters actions/stored items and follow-up chips run commands", () => {
  const dom = makeDom();
  const winListeners = {};
  dom.windowRef = {
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      if (winListeners[type]) winListeners[type] = winListeners[type].filter(x => x !== fn);
    }
  };
  const ran = [];
  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: key => (key === "oracle" ? JSON.stringify({ tasks: ["Revise organic chapter"], notes: [{ title: "Organic Mechanisms" }] }) : null) },
    onRunCommand: cmd => ran.push(cmd)
  });

  // Follow-up suggestion pill runs command and switches to Chat View.
  const suggestions = dom.chatPane.children.find(n => n.id === "chatSuggestions");
  assert.ok(suggestions);
  suggestions.children[0].click();
  assert.equal(home.getView(), "chat");
  assert.deepEqual(ran, ["plan my day"]);

  // Ctrl+K opens the palette, search filters dynamic stored items, Escape closes it.
  const palette = dom.frame.children.find(n => n.id === "oracleQuickPalette");
  assert.ok(palette);
  assert.equal(palette.hidden, true);
  for (const fn of winListeners.keydown || []) fn({ ctrlKey: true, key: "k", preventDefault() {} });
  assert.equal(palette.hidden, false);

  const search = palette.collect().find(n => n.id === "paletteSearch");
  search.value = "organic";
  for (const fn of search.handlers.input || []) fn();
  const rows = palette.collect().filter(n => n.dataset?.paletteIndex !== undefined);
  assert.equal(rows.length, 2);
  rows[0].click();
  assert.equal(palette.hidden, true);
  assert.equal(ran[1], "Revise organic chapter");

  home.openPalette();
  assert.equal(palette.hidden, false);
  for (const fn of winListeners.keydown || []) fn({ key: "Escape", preventDefault() {} });
  assert.equal(palette.hidden, true);

  home.destroy();
});

test("selectFollowUpSuggestions adapts follow-up pills to latest chat context and dispatches oracle:home-view on view switch", () => {
  assert.equal(selectFollowUpSuggestions("", "oracle")[0][1], "plan my day");
  assert.equal(selectFollowUpSuggestions("Quiz over. You scored 2 out of 2.", "oracle")[0][1], "start quiz");
  assert.equal(selectFollowUpSuggestions("You have 2 tasks and 1 pending reminder.", "oracle")[0][1], "my tasks");
  assert.equal(selectFollowUpSuggestions("Saved note.", "oracle")[0][1], "read notes");
  assert.equal(selectFollowUpSuggestions("MODES\nTIME\nSTUDY", "ultron")[3][1], "switch to Oracle mode");

  const dom = makeDom();
  const events = [];
  dom.windowRef = {
    CustomEvent: class FakeCustomEvent {
      constructor(type, init) { this.type = type; this.detail = init?.detail; }
    },
    dispatchEvent(evt) { events.push(evt); },
    addEventListener() {}
  };
  const log = new FakeNode("div");
  const origGet = dom.documentRef.getElementById;
  dom.documentRef.getElementById = id => (id === "log" ? log : origGet(id));
  const home = mountHomeExperience({
    documentRef: dom.documentRef,
    windowRef: dom.windowRef,
    frame: dom.frame,
    chatPane: dom.chatPane,
    storage: { getItem: () => "{}" }
  });

  home.setView("chat");
  home.setView("home");
  assert.deepEqual(events.map(e => `${e.type}:${e.detail?.view}`), ["oracle:home-view:chat", "oracle:home-view:home"]);

  const row = new FakeNode("div");
  row.className = "msg-row";
  row.textContent = "Quiz over. Let's review Biology flashcards.";
  log.children.push(row);
  home.refresh();
  const suggestions = dom.chatPane.children.find(n => n.id === "chatSuggestions");
  assert.equal(suggestions.children[0].dataset.suggestionCmd, "start quiz");

  const pulseBar = dom.chatPane.children.find(n => n.id === "homePulseBar");
  assert.ok(pulseBar, "Home Workspace Pulse bar should mount");
  assert.equal(pulseBar.children.length, 4);
  assert.match(pulseBar.text(), /All tasks clear/);
  assert.match(pulseBar.text(), /Command Palette/);
  home.destroy();
});
