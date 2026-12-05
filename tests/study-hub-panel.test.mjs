import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";
import { mountStudyHubPanel } from "../src/ui/study-hub-panel.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value))
  };
}

class FakeNode {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.handlers = {};
    this.textContent = "";
    this.value = "";
    this.hidden = false;
    this.className = "";
    this.files = [];
    this.src = "";
    this.id = "";
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === "id") this.id = String(value);
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }
  addEventListener(name, handler) {
    (this.handlers[name] ||= []).push(handler);
  }
  dispatchEvent(name) {
    for (const handler of this.handlers[name] || []) handler({ currentTarget: this, target: this });
  }
  click() {
    this.dispatchEvent("click");
  }
  append(...nodes) {
    for (const node of nodes) {
      if (typeof node === "string") continue;
      this.children.push(node);
    }
  }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }
  findAll(predicate) {
    const out = [];
    const visit = node => {
      for (const child of node.children) {
        if (predicate(child)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
  querySelector(selector) {
    if (selector.startsWith("#")) return this.findAll(n => n.id === selector.slice(1))[0] || null;
    if (selector === 'iframe[title="Local PDF preview"]') {
      return this.findAll(n => n.tagName === "IFRAME" && n.getAttribute("title") === "Local PDF preview")[0] || null;
    }
    const attrMatch = selector.match(/^\[([^=]+)="([^"]+)"\]$/);
    if (attrMatch) return this.findAll(n => n.getAttribute(attrMatch[1]) === attrMatch[2])[0] || null;
    return null;
  }
}

function fakeDocument() {
  return { createElement: tag => new FakeNode(tag) };
}

test("Study Hub adds tasks without detaching the live Pomodoro timer", () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });

  const focusBoxBefore = mount.querySelector("#studyFocusBox");
  assert.ok(focusBoxBefore, "focus timer container should mount");
  const taskInput = mount.findAll(n => n.getAttribute("aria-label") === "New study task")[0];
  const priority = mount.findAll(n => n.getAttribute("aria-label") === "Task priority")[0];
  const addButton = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "ADD TASK")[0];

  taskInput.value = "Finish electrostatics sheet";
  priority.value = "high";
  addButton.click();

  assert.equal(study.tasks.list().length, 1);
  assert.equal(study.tasks.list()[0].priority, "high");
  assert.equal(mount.querySelector("#studyFocusBox"), focusBoxBefore, "task updates must keep focus timer DOM intact");
});

test("Study Hub interactive flashcard flips and saves SM-2 rating inline without popups", () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  study.flashcards.add("Unit of capacitance?", "Farad", "Physics");
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });

  const showBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SHOW ANSWER")[0];
  const answerNode = mount.findAll(n => n.className === "study-flashcard-a")[0];
  assert.equal(answerNode.hidden, true);
  showBtn.click();
  assert.equal(answerNode.hidden, false);

  const easyBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "4 Easy")[0];
  easyBtn.click();
  const cards = study.flashcards.list();
  assert.equal(cards[0].reviews, 1);
  assert.equal(cards[0].lastQuality, 4);
});

test("Study Hub inline note search and PDF replacement stay clean and bounded", () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  study.notes.add("Optics", "Snell's law n1 sin i = n2 sin r", ["physics"]);
  study.notes.add("Organic", "Markovnikov rule", ["chem"]);
  const mount = new FakeNode("div");
  const revoked = [];
  let seq = 0;
  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    confirmAction: () => true,
    createObjectUrl: file => `blob:test-${++seq}-${file.name}`,
    revokeObjectUrl: url => revoked.push(url)
  });

  const searchInput = mount.findAll(n => n.getAttribute("aria-label") === "Search notes")[0];
  const searchBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEARCH NOTES")[0];
  searchInput.value = "snell";
  searchBtn.click();
  const listItems = mount.findAll(n => n.tagName === "LI").map(n => n.textContent);
  assert.ok(listItems.some(text => text.includes("Optics")));
  assert.ok(!listItems.some(text => text.includes("Organic")));

  const pdfInput = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  pdfInput.files = [{ name: "chapter1.pdf" }];
  pdfInput.dispatchEvent("change");
  pdfInput.files = [{ name: "chapter2.pdf" }];
  pdfInput.dispatchEvent("change");

  const frames = mount.findAll(n => n.tagName === "IFRAME");
  assert.equal(frames.length, 1, "selecting a new PDF must replace the existing preview frame");
  assert.equal(frames[0].src, "blob:test-2-chapter2.pdf");
  assert.deepEqual(revoked, ["blob:test-1-chapter1.pdf"]);
});

test("Study Hub extracts selectable PDF text through the local reader and labels pages", async () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  const mount = new FakeNode("div");
  let receivedOptions = null;
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: options => {
      receivedOptions = options;
      return {
        promise: Promise.resolve({
          numPages: 2,
          getPage: async pageNumber => ({
            getTextContent: async () => ({ items: [{ str: pageNumber === 1 ? "Cell membrane" : "Nucleus" }] })
          }),
          destroy: async () => {}
        })
      };
    }
  };
  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    loadPdfJsImpl: async () => pdfjs,
    createObjectUrl: file => "blob:pdf-test-" + file.name,
    revokeObjectUrl: () => {}
  });

  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{
    name: "biology.pdf",
    size: 1024,
    arrayBuffer: async () => new ArrayBuffer(4)
  }];
  input.dispatchEvent("change");

  const extract = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXTRACT PDF TEXT")[0];
  assert.ok(extract, "PDF extraction control should be available after selecting a file");
  await Promise.all(extract.handlers.click.map(handler => handler()));

  const output = mount.findAll(n => n.getAttribute("aria-label") === "Extracted PDF text")[0];
  assert.match(output.value, /\[Page 1\]/);
  assert.match(output.value, /Cell membrane/);
  assert.match(output.value, /\[Page 2\]/);
  assert.match(output.value, /Nucleus/);
  assert.equal(receivedOptions.isEvalSupported, false);
  assert.equal(receivedOptions.data instanceof Uint8Array, true);
});

test("Study Hub cancellation stops after the current page and preserves partial text", async () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  const mount = new FakeNode("div");
  let cancelButton = null;
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 4,
        getPage: async pageNumber => ({
          getTextContent: async () => {
            if (pageNumber === 1) {
              assert.equal(cancelButton.hidden, false);
              cancelButton.click();
            }
            return { items: [{ str: "Local page " + pageNumber }] };
          }
        }),
        destroy: async () => {}
      })
    })
  };
  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    loadPdfJsImpl: async () => pdfjs,
    createObjectUrl: file => "blob:pdf-test-" + file.name,
    revokeObjectUrl: () => {}
  });
  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{ name: "cancel.pdf", size: 100, arrayBuffer: async () => new ArrayBuffer(1) }];
  input.dispatchEvent("change");
  cancelButton = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "CANCEL EXTRACTION")[0];
  const extract = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXTRACT PDF TEXT")[0];
  await Promise.all(extract.handlers.click.map(handler => handler()));
  const output = mount.findAll(n => n.getAttribute("aria-label") === "Extracted PDF text")[0];
  const statuses = mount.findAll(n => n.getAttribute("aria-live") === "polite").map(n => n.textContent);
  assert.match(output.value, /Local page 1/);
  assert.doesNotMatch(output.value, /Local page 2/);
  assert.ok(statuses.some(status => status.includes("Extraction cancelled after 1 page")));
  assert.equal(cancelButton.hidden, true);
});

test("Study Hub saves, reloads and explicitly deletes extracted PDF text locally", async () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  const mount = new FakeNode("div");
  let saved = null;
  const documentStore = {
    save: async record => { saved = { ...record }; return { id: record.id }; },
    list: async () => saved ? [{ id: saved.id, name: saved.name, pageCount: saved.pageCount, pagesExtracted: saved.pagesExtracted, complete: saved.complete }] : [],
    get: async id => saved?.id === id ? { ...saved } : null,
    remove: async id => { if (saved?.id !== id) return false; saved = null; return true; }
  };
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 2,
        getPage: async pageNumber => ({
          getTextContent: async () => ({ items: [{ str: "Saved page " + pageNumber }] })
        }),
        destroy: async () => {}
      })
    })
  };
  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    pdfTextStore: documentStore,
    loadPdfJsImpl: async () => pdfjs,
    createObjectUrl: file => "blob:pdf-test-" + file.name,
    revokeObjectUrl: () => {}
  });
  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{ name: "chapter.pdf", size: 100, arrayBuffer: async () => new ArrayBuffer(1) }];
  input.dispatchEvent("change");
  const extract = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXTRACT PDF TEXT")[0];
  await Promise.all(extract.handlers.click.map(handler => handler()));
  const save = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SAVE EXTRACTED TEXT")[0];
  await Promise.all(save.handlers.click.map(handler => handler()));
  assert.equal(saved.name, "chapter.pdf");
  assert.match(saved.text, /Saved page 1/);
  assert.equal(saved.complete, true);

  const select = mount.findAll(n => n.getAttribute("aria-label") === "Saved PDF text")[0];
  select.value = saved.id;
  const load = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "LOAD SAVED TEXT")[0];
  const output = mount.findAll(n => n.getAttribute("aria-label") === "Extracted PDF text")[0];
  output.value = "";
  await Promise.all(load.handlers.click.map(handler => handler()));
  assert.match(output.value, /Saved page 2/);

  const remove = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "DELETE SAVED TEXT")[0];
  await Promise.all(remove.handlers.click.map(handler => handler()));
  assert.equal(saved, null);
});

test("Study Hub identifies scanned PDFs that contain no selectable text", async () => {
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
  const mount = new FakeNode("div");
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({ getTextContent: async () => ({ items: [] }) }),
        destroy: async () => {}
      })
    })
  };
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), loadPdfJsImpl: async () => pdfjs, createObjectUrl: file => "blob:pdf-test-" + file.name, revokeObjectUrl: () => {} });
  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{ name: "scan.pdf", size: 100, arrayBuffer: async () => new ArrayBuffer(1) }];
  input.dispatchEvent("change");
  const extract = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXTRACT PDF TEXT")[0];
  await Promise.all(extract.handlers.click.map(handler => handler()));
  const statuses = mount.findAll(n => n.getAttribute("aria-live") === "polite").map(n => n.textContent);
  assert.ok(statuses.some(status => status.includes("No selectable text was found")));
});

test("Study Hub imports a local CSV table and exposes real CSV/XLSX downloads", async () => {
  const previousStorage = globalThis.localStorage;
  const data = memoryStorage();
  globalThis.localStorage = data;
  const downloads = [];
  try {
    const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
    const mount = new FakeNode("div");
    mountStudyHubPanel({
      mount, study, documentRef: fakeDocument(), confirmAction: () => true,
      createObjectUrl: blob => { downloads.push(blob); return "blob:export-" + downloads.length; },
      revokeObjectUrl: () => {}
    });
    const input = mount.findAll(n => n.getAttribute("aria-label") === "Import CSV or TSV table")[0];
    assert.ok(input, "document import control should be mounted");
    input.files = [{ name: "biology.csv", size: 35, text: async () => "Topic,Fact\nCell,Membrane\nFormula,=1+1" }];
    await Promise.all(input.handlers.change.map(handler => handler()));
    assert.match(mount.findAll(n => n.getAttribute("aria-live") === "polite").map(n => n.textContent).join(" "), /Imported biology\.csv locally/);
    const csv = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "CSV")[0];
    csv.click();
    assert.equal(downloads[0].type, "text/csv;charset=utf-8");
    assert.match(await downloads[0].text(), /"'=1\+1"/);
    const xlsx = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "XLSX")[0];
    await Promise.all(xlsx.handlers.click.map(handler => handler()));
    assert.equal(downloads[1].type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    const bytes = new Uint8Array(await downloads[1].arrayBuffer());
    assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x50, 0x4b, 0x03, 0x04]);
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});
