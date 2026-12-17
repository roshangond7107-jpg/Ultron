import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";
import { mountStudyHubPanel } from "../src/ui/study-hub-panel.js";
import { DOMParser } from "@xmldom/xmldom";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value))
  };
}

function memoryDocumentStore(now = () => 1700000000000) {
  const records = new Map();
  const positions = new Map();
  const bookmarks = new Map();
  return {
    async ensure({ id, name, pageCount = 0 }) {
      if (!records.has(id)) records.set(id, { id, name, text: "", pages: [], pageCount, pagesExtracted: 0, chunkCount: 0, complete: false, createdAt: now(), updatedAt: now() });
      return { id, name };
    },
    async save(input) {
      const previous = records.get(input.id);
      const timestamp = now();
      const record = { ...input, readingPosition: positions.get(input.id) || previous?.readingPosition || null, createdAt: previous?.createdAt ?? timestamp, updatedAt: timestamp };
      records.set(input.id, record);
      return { id: record.id, name: record.name, pageCount: record.pageCount, pagesExtracted: record.pagesExtracted, complete: record.complete, createdAt: record.createdAt, updatedAt: record.updatedAt };
    },
    async get(id) { return records.has(id) ? { ...records.get(id) } : null; },
    async getChunks(id) {
      const record = records.get(id);
      return (record?.pages || []).map((page, index) => ({
        id: id + "-chunk-" + index, documentId: id, chunkIndex: index,
        pageStart: page.pageNumber, pageEnd: page.pageNumber, pageNumbers: [page.pageNumber], text: page.text
      }));
    },
    async list() {
      return [...records.values()].map(({ text, pages, ...record }) => record).sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async remove(id) { positions.delete(id); bookmarks.delete(id); return records.delete(id); },
    async getReadingPosition(id) { return positions.get(id) || null; },
    async setReadingPosition(id, page) {
      const previous = positions.get(id);
      const value = { page, updatedAt: now(), revision: (previous?.revision || 0) + 1, syncState: "local" };
      positions.set(id, value);
      return value;
    },
    async addBookmark(id, page, label) {
      const list = bookmarks.get(id) || [];
      const existing = list.find(item => item.page === page && item.label === label);
      if (existing) return existing;
      const value = { id: "bookmark-" + (list.length + 1), documentId: id, page, label, createdAt: now(), updatedAt: now(), revision: 1, deletedAt: null, syncState: "local" };
      bookmarks.set(id, [...list, value]);
      return value;
    },
    async getBookmarks(id, { includeDeleted = false } = {}) {
      return (bookmarks.get(id) || []).filter(item => includeDeleted || !item.deletedAt);
    },
    async removeBookmark(id, bookmarkId) {
      const list = bookmarks.get(id) || [];
      const item = list.find(entry => entry.id === bookmarkId && !entry.deletedAt);
      if (!item) return false;
      item.deletedAt = now();
      item.revision += 1;
      return true;
    }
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
      this.children = this.children.filter(child => child !== node);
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

test("Study Hub saves extracted text only on request and can reopen or delete it locally", async () => {
  const documents = memoryDocumentStore();
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  const pdfjs = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({ getTextContent: async () => ({ items: [{ str: "Mitochondria are semi-autonomous." }] }) }),
        destroy: async () => {}
      })
    })
  };
  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    confirmAction: () => true,
    loadPdfJsImpl: async () => pdfjs,
    createObjectUrl: file => "blob:pdf-test-" + file.name,
    revokeObjectUrl: () => {}
  });
  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{ name: "Biology.pdf", size: 100, arrayBuffer: async () => new ArrayBuffer(1) }];
  input.dispatchEvent("change");
  const extract = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXTRACT PDF TEXT")[0];
  await Promise.all(extract.handlers.click.map(handler => handler()));
  const save = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SAVE TEXT TO LIBRARY")[0];
  assert.equal(save.hidden, false);
  const pending = await documents.list();
  assert.equal(pending.length, 1, "opening a PDF may save local metadata for reading progress");
  assert.equal(pending[0].pagesExtracted, 0, "extraction alone must not persist extracted page text");
  await Promise.all(save.handlers.click.map(handler => handler()));
  const saved = await documents.list();
  assert.equal(saved.length, 1);
  const showCitations = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SHOW PAGE CITATIONS")[0];
  await Promise.all(showCitations.handlers.click.map(handler => handler()));
  const citationStatus = mount.findAll(n => n.getAttribute("aria-live") === "polite").find(n => n.textContent.includes("page citation"));
  assert.ok(citationStatus);
  assert.ok(mount.findAll(n => n.textContent === "[Biology.pdf, p. 1]").length > 0);
  const open = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "OPEN SAVED TEXT")[0];
  await Promise.all(open.handlers.click.map(handler => handler()));
  const output = mount.findAll(n => n.getAttribute("aria-label") === "Extracted PDF text")[0];
  assert.match(output.value, /Mitochondria are semi-autonomous/);
  const remove = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "DELETE SAVED TEXT")[0];
  await Promise.all(remove.handlers.click.map(handler => handler()));
  assert.equal((await documents.list()).length, 0);
  assert.equal(output.value, "");
});

test("Study Hub persists PDF reading position and bookmarks in the local document store", async () => {
  const documents = memoryDocumentStore();
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), createObjectUrl: () => "blob:reader", revokeObjectUrl: () => {} });
  const input = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PDF file")[0];
  input.files = [{ name: "Reader.pdf", size: 100, arrayBuffer: async () => new ArrayBuffer(1) }];
  await Promise.all(input.handlers.change.map(handler => handler()));
  await Promise.resolve();
  const page = mount.findAll(n => n.getAttribute("aria-label") === "PDF page number")[0];
  page.value = "4";
  const go = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "GO TO PDF PAGE")[0];
  await Promise.all(go.handlers.click.map(handler => handler()));
  assert.equal((await documents.getReadingPosition(study.pdf.list()[0].id)).page, 4);
  const save = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SAVE PAGE BOOKMARK")[0];
  await Promise.all(save.handlers.click.map(handler => handler()));
  const bookmarks = await documents.getBookmarks(study.pdf.list()[0].id);
  assert.equal(bookmarks.length, 1);
  assert.equal(bookmarks[0].page, 4);
  const show = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SHOW BOOKMARKS")[0];
  await Promise.all(show.handlers.click.map(handler => handler()));
  const statuses = mount.findAll(n => n.getAttribute("aria-live") === "polite").map(n => n.textContent).join(" ");
  assert.match(statuses, /p\. 4 — Page 4/);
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

test("Study Hub reads DOCX and PPTX locally and saves source-aware Office text", async () => {
  const documents = memoryDocumentStore();
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  const wordXml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Local Word content</w:t></w:r></w:p></w:body></w:document>';
  const slideXml = n => '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Slide ' + n + ' content</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const makeArchive = entries => ({
    files: Object.fromEntries(Object.keys(entries).map(path => [path, {}])),
    file: path => entries[path] || null
  });
  const wordArchive = makeArchive({
    "word/document.xml": { _data: { uncompressedSize: wordXml.length }, async: async () => wordXml }
  });
  const presentationArchive = makeArchive({
    "ppt/slides/slide10.xml": { _data: { uncompressedSize: slideXml(10).length }, async: async () => slideXml(10) },
    "ppt/slides/slide2.xml": { _data: { uncompressedSize: slideXml(2).length }, async: async () => slideXml(2) }
  });
  mountStudyHubPanel({
    mount, study, documentRef: fakeDocument(),
    DOMParserImpl: DOMParser,
    loadJsZipImpl: async () => ({ loadAsync: async buffer => new Uint8Array(buffer)[0] === 1 ? wordArchive : presentationArchive })
  });

  const docxInput = mount.findAll(n => n.getAttribute("aria-label") === "Choose a DOCX file")[0];
  docxInput.files = [{ name: "Notes.docx", size: 100, arrayBuffer: async () => new Uint8Array([1]).buffer }];
  await Promise.all(docxInput.handlers.change.map(handler => handler()));
  const docxStatuses = mount.findAll(n => n.getAttribute("aria-live") === "polite").map(n => n.textContent);
  assert.ok(docxStatuses.some(n => n.includes("saved locally")), docxStatuses.join(" | "));
  assert.equal((await documents.list()).find(item => item.fileType === "docx").pagesExtracted, 1);

  const pptxInput = mount.findAll(n => n.getAttribute("aria-label") === "Choose a PPTX file")[0];
  pptxInput.files = [{ name: "Lecture.pptx", size: 200, arrayBuffer: async () => new Uint8Array([2]).buffer }];
  await Promise.all(pptxInput.handlers.change.map(handler => handler()));
  const savedSlides = (await documents.list()).find(item => item.fileType === "pptx");
  assert.equal(savedSlides.pagesExtracted, 2);
  assert.equal(savedSlides.pageCount, 10);
  assert.equal(savedSlides.complete, true);
  const output = mount.findAll(n => n.getAttribute("aria-label") === "Extracted PDF text")[0];
  assert.match(output.value, /\[Slide 2\]/);
  assert.ok(output.value.indexOf("[Slide 2]") < output.value.indexOf("[Slide 10]"));
  const lectureRow = mount.findAll(n => n.className === "study-inline-form study-saved-document" &&
    n.children.some(child => child.textContent.includes("Lecture.pptx")))[0];
  const showCitations = lectureRow.findAll(n => n.tagName === "BUTTON" && n.textContent === "SHOW PAGE CITATIONS")[0];
  await Promise.all(showCitations.handlers.click.map(handler => handler()));
  const citationLabels = mount.findAll(n => n.textContent.includes("Lecture.pptx"));
  assert.ok(citationLabels.some(n => n.textContent.includes("slide 2")));
  assert.ok(citationLabels.some(n => n.textContent.includes("slide 10")));
});

test("Study Hub imports a multi-sheet XLSX workbook locally without evaluating formulas", async () => {
  const previousStorage = globalThis.localStorage;
  globalThis.localStorage = memoryStorage();
  try {
    const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000 });
    const mount = new FakeNode("div");
    const main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const relNs = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const pkg = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
    const workbook = '<workbook ' + main + ' ' + relNs + '><sheets><sheet name="Biology" sheetId="1" r:id="r1"/><sheet name="Chemistry" sheetId="2" r:id="r2"/></sheets></workbook>';
    const rels = '<Relationships ' + pkg + '><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>';
    const sheet1 = '<worksheet ' + main + '><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Cell</t></is></c></row><row r="2"><c r="A2"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>';
    const sheet2 = '<worksheet ' + main + '><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ionic bond</t></is></c></row></sheetData></worksheet>';
    const files = {
      "xl/workbook.xml": { _data: { uncompressedSize: workbook.length }, async: async () => workbook },
      "xl/_rels/workbook.xml.rels": { _data: { uncompressedSize: rels.length }, async: async () => rels },
      "xl/worksheets/sheet1.xml": { _data: { uncompressedSize: sheet1.length }, async: async () => sheet1 },
      "xl/worksheets/sheet2.xml": { _data: { uncompressedSize: sheet2.length }, async: async () => sheet2 }
    };
    const archive = { files: Object.fromEntries(Object.keys(files).map(key => [key, {}])), file: key => files[key] || null };
    mountStudyHubPanel({
      mount, study, documentRef: fakeDocument(), DOMParserImpl: DOMParser,
      loadJsZipImpl: async () => ({ loadAsync: async () => archive })
    });
    const input = mount.findAll(node => node.getAttribute("aria-label") === "Import XLSX workbook")[0];
    assert.ok(input);
    input.files = [{ name: "NEET-notes.xlsx", size: 500, arrayBuffer: async () => new ArrayBuffer(10) }];
    await Promise.all(input.handlers.change.map(handler => handler()));
    const statuses = mount.findAll(node => node.getAttribute("aria-live") === "polite").map(node => node.textContent);
    assert.ok(statuses.some(status => status.includes("Imported 2 sheet(s) from NEET-notes.xlsx locally")), statuses.join(" | "));
    assert.ok(statuses.some(status => status.includes("cached values only")), statuses.join(" | "));
    const stored = JSON.parse(globalThis.localStorage.getItem("oracle_study_document_tables_v1") || "[]");
    assert.equal(stored.length, 2);
    assert.deepEqual(stored.map(item => item.name), ["NEET-notes.xlsx — Biology", "NEET-notes.xlsx — Chemistry"]);
    assert.equal(stored[0].rows[1][0], "2", "formula cells import only the cached value");
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});

test("Study Hub summarizes and explains a saved document locally with page labels", async () => {
  const documents = memoryDocumentStore();
  const pages = [
    { pageNumber: 1, text: "Osmosis is the movement of water across a membrane. Cells rely on osmosis to regulate pressure." },
    { pageNumber: 2, text: "Cells use osmosis and diffusion to regulate water pressure in tissues." }
  ];
  await documents.save({
    id: "pdf-insights",
    name: "Biology.pdf",
    fileType: "pdf",
    text: pages.map(page => page.text).join("\n\n"),
    pages,
    pageCount: 2,
    pagesExtracted: 2,
    complete: true
  });
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });
  await new Promise(resolve => setTimeout(resolve, 0));

  const open = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "OPEN SAVED TEXT")[0];
  assert.ok(open, "saved document should expose an open action");
  await Promise.all(open.handlers.click.map(handler => handler()));

  const output = mount.findAll(node => node.getAttribute("aria-label") === "Extracted PDF text")[0];
  assert.match(output.value, /Osmosis is the movement/);

  const summarize = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "SUMMARIZE DOCUMENT")[0];
  assert.ok(summarize, "summarize action should be available");
  await Promise.all(summarize.handlers.click.map(handler => handler()));

  const insights = mount.findAll(node => node.className === "study-document-insights")[0];
  let rows = insights.findAll(node => node.tagName === "LI").map(node => node.textContent);
  assert.ok(rows.length >= 2, rows.join(" | "));
  assert.ok(rows.some(row => /^p\. \d /.test(row)), rows.join(" | "));

  const selected = "Cells rely on osmosis to regulate pressure.";
  output.selectionStart = output.value.indexOf(selected);
  output.selectionEnd = output.selectionStart + selected.length;

  const explain = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "EXPLAIN SELECTION")[0];
  assert.ok(explain, "explain action should be available");
  await Promise.all(explain.handlers.click.map(handler => handler()));

  rows = insights.findAll(node => node.tagName === "LI").map(node => node.textContent);
  const joined = rows.join(" | ");
  assert.match(joined, /Definition · osmosis: Osmosis is the movement/);
  assert.match(joined, /\[p\. 1\]/);
  assert.match(joined, /Related \[p\. 2\]: Cells use osmosis and diffusion/);
});

test("Study Hub runs local image OCR and PDF page OCR, saving results to the document store", async () => {
  const documents = memoryDocumentStore();
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  let terminatedCount = 0;

  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    confirmAction: () => true,
    createObjectUrl: () => "blob:local-pdf",
    revokeObjectUrl: () => {},
    loadPdfJsImpl: async () => ({
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 2,
          getPage: async () => ({ getViewport: ({ scale }) => ({ width: 500 * scale, height: 700 * scale }) }),
          destroy: async () => {}
        })
      })
    }),
    rasterizePdfPageImpl: async (_doc, pageNumber) => ({ canvas: { width: 500, height: 700 }, pageNumber }),
    createOcrWorkerImpl: async ({ language, onProgress }) => {
      onProgress?.({ status: "recognizing text", progress: 1 });
      return {
        recognize: async (input) => ({
          text: input?.name ? "Scanned notes from image." : "Scanned PDF page two text.",
          confidence: 88,
          language
        }),
        terminate: async () => { terminatedCount += 1; }
      };
    }
  });

  const imageInput = mount.findAll(node => node.getAttribute("aria-label") === "Choose an image for OCR")[0];
  assert.ok(imageInput, "OCR image input should be mounted");
  imageInput.files = [{ name: "board.png", type: "image/png", size: 1200 }];
  await Promise.all(imageInput.handlers.change.map(handler => handler()));

  let list = await documents.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "board.png (OCR)");
  const output = mount.findAll(node => node.getAttribute("aria-label") === "Extracted PDF text")[0];
  assert.equal(output.value, "Scanned notes from image.");

  const pdfInput = mount.findAll(node => node.getAttribute("aria-label") === "Choose a PDF file")[0];
  pdfInput.files = [{ name: "chapter.pdf", type: "application/pdf", size: 2400, lastModified: 1, arrayBuffer: async () => new ArrayBuffer(8) }];
  pdfInput.dispatchEvent("change");
  await new Promise(resolve => setTimeout(resolve, 0));

  const pageInput = mount.findAll(node => node.getAttribute("aria-label") === "PDF page number")[0];
  pageInput.value = "2";
  const ocrPdfBtn = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "OCR CURRENT PDF PAGE")[0];
  await Promise.all(ocrPdfBtn.handlers.click.map(handler => handler()));

  list = await documents.list();
  const pdfDoc = list.find(item => item.name === "chapter.pdf");
  assert.ok(pdfDoc, "PDF document record should store OCR page text");
  const savedPdf = await documents.get(pdfDoc.id);
  assert.equal(savedPdf.pages[0].pageNumber, 2);
  assert.equal(savedPdf.pages[0].text, "Scanned PDF page two text.");
  assert.ok(terminatedCount >= 2, "OCR worker must terminate after each job");
});

test("Study Hub creates a flashcard with document and page provenance from selected PDF text", async () => {
  const documents = memoryDocumentStore();
  const pages = [
    { pageNumber: 1, text: "Mitochondria produce cellular ATP through oxidative phosphorylation." },
    { pageNumber: 2, text: "Chloroplasts capture light energy for photosynthesis." }
  ];
  await documents.save({
    id: "doc-bio-flash",
    name: "cell-bio.pdf",
    fileType: "pdf",
    text: pages.map(p => p.text).join("\n\n"),
    pages,
    pageCount: 2,
    pagesExtracted: 2,
    complete: true
  });
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });
  await new Promise(resolve => setTimeout(resolve, 0));

  const open = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "OPEN SAVED TEXT")[0];
  await Promise.all(open.handlers.click.map(handler => handler()));

  const output = mount.findAll(node => node.getAttribute("aria-label") === "Extracted PDF text")[0];
  const selected = "Chloroplasts capture light energy for photosynthesis.";
  output.selectionStart = output.value.indexOf(selected);
  output.selectionEnd = output.selectionStart + selected.length;

  const makeCard = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "FLASHCARD FROM SELECTION")[0];
  assert.ok(makeCard, "FLASHCARD FROM SELECTION button should exist");
  await Promise.all(makeCard.handlers.click.map(handler => handler()));

  const cards = study.flashcards.list();
  assert.equal(cards.length, 1);
  assert.equal(cards[0].topic, "cell-bio.pdf");
  assert.match(cards[0].front, /\[cell-bio\.pdf · p\. 2\]/);
  assert.match(cards[0].back, /Chloroplasts capture light energy/);
});

test("Study Hub compares two saved documents by section locally", async () => {
  const documents = memoryDocumentStore();
  await documents.save({
    id: "doc-cmp-1",
    name: "thermo-a.pdf",
    fileType: "pdf",
    text: "Entropy measures thermal energy dispersal in isolated systems.",
    pages: [{ pageNumber: 1, text: "Entropy measures thermal energy dispersal in isolated systems." }],
    pageCount: 1,
    pagesExtracted: 1,
    complete: true
  });
  await documents.save({
    id: "doc-cmp-2",
    name: "thermo-b.md",
    fileType: "md",
    text: "Isolated systems experience rising entropy and thermal dispersal.",
    pages: [{ pageNumber: 1, text: "Isolated systems experience rising entropy and thermal dispersal." }],
    pageCount: 1,
    pagesExtracted: 1,
    complete: true
  });
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });
  await new Promise(resolve => setTimeout(resolve, 0));

  const compareBtn = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "COMPARE DOCUMENTS")[0];
  assert.ok(compareBtn, "COMPARE DOCUMENTS button should exist");
  await Promise.all(compareBtn.handlers.click.map(handler => handler()));

  const insights = mount.findAll(node => node.className === "study-document-insights")[0];
  const rows = insights.findAll(node => node.tagName === "LI").map(node => node.textContent).join(" | ");
  assert.match(rows, /Overall lexical overlap:/);
  assert.match(rows, /entropy/);
  assert.match(rows, /thermo-a\.pdf \(p\. 1\) ↔ thermo-b\.md \(section 1\)/);
});

test("Study Hub approves, searches, and revokes a read-only local folder", async () => {
  const { createApprovedFolderManager } = await import("../src/study/approved-folders.js");
  const folderManager = createApprovedFolderManager({ indexedDB: null });
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: memoryDocumentStore() });
  const mount = new FakeNode("div");
  const fakeDir = {
    kind: "directory",
    name: "Lectures",
    queryPermission: async () => "granted",
    values: async function* () {
      yield {
        kind: "file",
        name: "optics.md",
        getFile: async () => ({ name: "optics.md", size: 42, text: async () => "Snell law governs refraction across media." })
      };
    }
  };

  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    confirmAction: () => true,
    folderManager,
    showDirectoryPickerImpl: async () => fakeDir
  });

  const addBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "ADD APPROVED FOLDER")[0];
  await Promise.all(addBtn.handlers.click.map(h => h()));
  assert.equal((await folderManager.listFolders()).length, 1);

  const searchInput = mount.findAll(n => n.getAttribute("aria-label") === "Search approved folders")[0];
  searchInput.value = "refraction";
  const searchBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SEARCH FOLDERS")[0];
  await Promise.all(searchBtn.handlers.click.map(h => h()));

  const results = mount.findAll(n => n.className === "study-folder-results")[0];
  assert.match(results.children[0].textContent, /Lectures\/optics\.md \(content\)/);

  const revokeBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "REVOKE FOLDER")[0];
  await Promise.all(revokeBtn.handlers.click.map(h => h()));
  assert.equal((await folderManager.listFolders()).length, 0);
});

test("Study Hub shows streak stat, exports analytics CSV, imports timetable CSV, and reports backup migration", async () => {
  let nowMs = Date.UTC(2026, 11, 5, 9);
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => nowMs, documentStore: memoryDocumentStore(() => nowMs) });
  const t = study.tasks.add("Initial task");
  study.tasks.complete(t.id);
  const downloads = [];
  const mount = new FakeNode("div");

  mountStudyHubPanel({
    mount,
    study,
    documentRef: fakeDocument(),
    confirmAction: () => true,
    createObjectUrl: blob => {
      downloads.push(blob);
      return "blob:study-test-" + downloads.length;
    },
    revokeObjectUrl: () => {}
  });

  const streakCard = mount.findAll(n => n.className === "study-stat").find(card => card.children[0]?.textContent === "STREAK");
  assert.ok(streakCard);
  assert.equal(streakCard.children[1].textContent, "1d · best 1d");

  const exportCsvBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXPORT ANALYTICS CSV")[0];
  exportCsvBtn.click();
  assert.equal(downloads.length, 1);
  assert.match(await downloads[0].text(), /DAILY_SUMMARY/);

  const csvInput = mount.findAll(n => n.getAttribute("aria-label") === "Import timetable CSV")[0];
  csvInput.files = [{ text: async () => "Subject,Start,End\nOrganic Chemistry,2026-12-08T10:00:00Z,2026-12-08T11:30:00Z\n" }];
  await Promise.all(csvInput.handlers.change.map(h => h()));
  assert.equal(study.timetable.list().length, 1);
  assert.equal(study.timetable.list()[0].title, "Organic Chemistry");

  const restoreInput = mount.findAll(n => n.getAttribute("aria-label") === "Restore study backup")[0];
  restoreInput.files = [{ text: async () => JSON.stringify({ version: 1, collections: { tasks: [{ id: "t-v1", title: "Restored v1 task" }] } }) }];
  await Promise.all(restoreInput.handlers.change.map(h => h()));
  assert.equal(study.tasks.list()[0].title, "Restored v1 task");
  assert.ok(study.lastPreRestoreBackup());
  const snapshotBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "DOWNLOAD PRE-RESTORE SNAPSHOT")[0];
  assert.equal(snapshotBtn.hidden, false);
  snapshotBtn.click();
  assert.equal(downloads.length, 2);

  const quietStart = mount.findAll(n => n.getAttribute("aria-label") === "Quiet hours start")[0];
  const quietEnd = mount.findAll(n => n.getAttribute("aria-label") === "Quiet hours end")[0];
  const quietToggle = mount.findAll(n => n.getAttribute("aria-label") === "Enable reminder quiet hours")[0];
  const saveQuietBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "SAVE QUIET HOURS")[0];
  quietToggle.checked = true;
  quietStart.value = "21";
  quietEnd.value = "6";
  saveQuietBtn.click();
  assert.deepEqual(study.reminders.getQuietHours(), { enabled: true, startHour: 21, endHour: 6 });
});
test("Study Hub hides document comparison until at least two saved documents exist", async () => {
  const documents = memoryDocumentStore();
  await documents.save({
    id: "doc-only-1",
    name: "single.pdf",
    fileType: "pdf",
    text: "Only one saved document is available.",
    pages: [{ pageNumber: 1, text: "Only one saved document is available." }],
    pageCount: 1,
    pagesExtracted: 1,
    complete: true
  });
  const study = createStudyWorkspace({ storage: memoryStorage(), now: () => 1700000000000, documentStore: documents });
  const mount = new FakeNode("div");
  mountStudyHubPanel({ mount, study, documentRef: fakeDocument(), confirmAction: () => true });
  await new Promise(resolve => setTimeout(resolve, 0));

  const compareBtn = mount.findAll(node => node.tagName === "BUTTON" && node.textContent === "COMPARE DOCUMENTS")[0];
  assert.ok(compareBtn, "COMPARE DOCUMENTS button should exist");
  assert.equal(compareBtn.disabled, true);
  const compareRow = mount.findAll(node => node.className === "study-compare-row")[0];
  assert.ok(compareRow, "compare row should exist");
  assert.equal(compareRow.hidden, true);
});
