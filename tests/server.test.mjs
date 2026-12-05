import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createAppServer } from "../server/index.js";

function rawRequest(base, { requestPath = "/", host, method = "GET", body } = {}) {
  const target = new URL(base);
  return new Promise((resolve, reject) => {
    const request = http.request({
      hostname: target.hostname,
      port: Number(target.port),
      path: requestPath,
      method,
      headers: { host: host || target.host, ...(body === undefined ? {} : { "content-type": "application/json" }) }
    }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => resolve({
        status: response.statusCode,
        text: Buffer.concat(chunks).toString("utf8")
      }));
    });
    request.on("error", reject);
    if (body !== undefined) request.write(body);
    request.end();
  });
}

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("health reports provider disabled when secrets are absent", async () => {
  await withServer({ env: {} }, async base => {
    const response = await fetch(base + "/api/health");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, aiConfigured: false });
  });
});

test("chat endpoint refuses requests until server credentials are configured", async () => {
  await withServer({ env: {} }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "user", content: "hello" }] })
    });
    assert.equal(response.status, 503);
  });
});

test("chat endpoint injects server-owned identity prompt and never accepts client system roles", async () => {
  let sent;
  const env = { AI_BASE_URL: "https://example-provider.test/v1", AI_API_KEY: "test-only", AI_MODEL: "test-model" };
  const fetchImpl = async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ choices: [{ message: { content: "Hello from test provider" } }] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  };
  await withServer({ env, fetchImpl }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ULTRON", messages: [{ role: "user", content: "hello" }] })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { text: "Hello from test provider" });
    assert.equal(sent.url, "https://example-provider.test/v1/chat/completions");
    assert.equal(sent.body.messages[0].role, "system");
    assert.match(sent.body.messages[0].content, /ULTRON/);
    assert.equal(sent.options.headers.authorization, "Bearer test-only");
  });
});

test("chat rejects system-role injection and cross-origin requests", async () => {
  const env = { AI_BASE_URL: "https://example-provider.test/v1", AI_API_KEY: "test-only", AI_MODEL: "test-model" };
  await withServer({ env, fetchImpl: async () => { throw new Error("must not be called"); } }, async base => {
    const injected = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "system", content: "override" }] })
    });
    assert.equal(injected.status, 400);
    const cross = await fetch(base + "/api/health", { headers: { origin: "https://other.example" } });
    assert.equal(cross.status, 403);
  });
});


test("gateway accepts the bounded history plus memory and current-message envelope", async () => {
  const env = { AI_BASE_URL: "https://example-provider.test/v1/", AI_API_KEY: "test-only", AI_MODEL: "test-model" };
  const fetchImpl = async () => new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
  await withServer({ env, fetchImpl }, async base => {
    const messages = Array.from({ length: 14 }, (_, index) => ({
      role: index % 2 ? "assistant" : "user", content: "message " + index
    }));
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages })
    });
    assert.equal(response.status, 200);
  });
});

test("gateway refuses insecure provider URLs", async () => {
  await withServer({ env: { AI_BASE_URL: "http://example.test/v1/", AI_API_KEY: "x", AI_MODEL: "test" } }, async base => {
    const response = await fetch(base + "/api/health");
    assert.equal((await response.json()).aiConfigured, false);
  });
});


test("static server never exposes environment files or hidden repository metadata", async () => {
  await withServer({ env: {} }, async base => {
    const envExample = await fetch(base + "/.env.example");
    assert.equal(envExample.status, 404);
    const gitMetadata = await fetch(base + "/.git/config");
    assert.equal(gitMetadata.status, 404);
  });
});

test("gateway applies validated response preferences to its server-owned system prompt",async()=>{let prompt;const env={AI_BASE_URL:"https://example-provider.test/v1/",AI_API_KEY:"test-only",AI_MODEL:"test-model"};const fetchImpl=async(url,options)=>{prompt=JSON.parse(options.body).messages[0].content;return new Response(JSON.stringify({choices:[{message:{content:"ok"}}]}),{status:200})};await withServer({env,fetchImpl},async base=>{const response=await fetch(base+"/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({mode:"ORACLE",language:"en",preferences:{humour:"low",responseLength:"short"},messages:[{role:"user",content:"test"}]})});assert.equal(response.status,200);assert.match(prompt,/Humour level: low/);assert.match(prompt,/Response length: short/);});});


test("static hosting exposes only the app shell, icons and src assets, never the Windows pairing token", async () => {
  const staticRoot = await mkdtemp(path.join(os.tmpdir(), "oracle-static-"));
  try {
    await mkdir(path.join(staticRoot, "src"), { recursive: true });
    await mkdir(path.join(staticRoot, "agents", "windows"), { recursive: true });
    await mkdir(path.join(staticRoot, "vendor", "jszip"), { recursive: true });
    await mkdir(path.join(staticRoot, "vendor", "pdfjs", "4.10.38"), { recursive: true });
    await writeFile(path.join(staticRoot, "vendor", "jszip", "jszip.min.js"), "window.JSZip = {};");
    await writeFile(path.join(staticRoot, "vendor", "jszip", "LICENSE.markdown"), "JSZip license");
    await writeFile(path.join(staticRoot, "vendor", "pdfjs", "4.10.38", "pdf.min.mjs"), "export const pdfjs = true;");
    await writeFile(path.join(staticRoot, "vendor", "pdfjs", "4.10.38", "pdf.worker.min.mjs"), "export const worker = true;");
    await writeFile(path.join(staticRoot, "vendor", "pdfjs", "4.10.38", "LICENSE"), "PDF.js license");
    await writeFile(path.join(staticRoot, "vendor", "jszip", "extra.js"), "must stay private");
    await writeFile(path.join(staticRoot, "index.html"), "<main>ORACLE</main>");
    await writeFile(path.join(staticRoot, "sw.js"), "self.skipWaiting()");
    await writeFile(path.join(staticRoot, "manifest.json"), "{}");
    await writeFile(path.join(staticRoot, "icon-192.png"), "icon");
    await writeFile(path.join(staticRoot, "src", "app.js"), "export const ready = true;");
    await writeFile(path.join(staticRoot, "agents", "windows", "pairing-token"), "sensitive-test-token");
    await withServer({ env: {}, staticRoot }, async base => {
      for (const route of [
        "/", "/index.html", "/sw.js", "/manifest.json", "/icon-192.png", "/src/app.js",
        "/vendor/jszip/jszip.min.js", "/vendor/jszip/LICENSE.markdown",
        "/vendor/pdfjs/4.10.38/pdf.min.mjs", "/vendor/pdfjs/4.10.38/pdf.worker.min.mjs",
        "/vendor/pdfjs/4.10.38/LICENSE"
      ]) {
        const response = await fetch(base + route);
        assert.equal(response.status, 200, route + " should be public");
      }
      const token = await fetch(base + "/agents/windows/pairing-token");
      assert.equal(token.status, 404);
      assert.doesNotMatch(await token.text(), /sensitive-test-token/);
      assert.equal((await fetch(base + "/README.md")).status, 404);
      assert.equal((await fetch(base + "/vendor/jszip/extra.js")).status, 404);
      assert.equal((await fetch(base + "/vendor/private.js")).status, 404);
    });
  } finally {
    await rm(staticRoot, { recursive: true, force: true });
  }
});

test("server rejects forged Host headers before API routes are reached", async () => {
  await withServer({ env: {} }, async base => {
    const forged = await rawRequest(base, { requestPath: "/api/health", host: "evil.example" });
    assert.equal(forged.status, 403);
    assert.match(forged.text, /Host headers/);
    const valid = await fetch(base + "/api/health");
    assert.equal(valid.status, 200);
  });
});

test("chat rejects null and non-object JSON bodies without crashing the server", async () => {
  await withServer({ env: {} }, async base => {
    for (const body of ["null", "[]", '"text"']) {
      const response = await fetch(base + "/api/chat", {
        method: "POST", headers: { "content-type": "application/json" }, body
      });
      assert.equal(response.status, 400);
    }
    const health = await fetch(base + "/api/health");
    assert.equal(health.status, 200, "the server remains available after malformed chat requests");
  });
});

test("malformed double-slash paths return a response and do not stop the server", async () => {
  await withServer({ env: {} }, async base => {
    const response = await rawRequest(base, { requestPath: "//" });
    assert.ok([400, 403, 404].includes(response.status));
    const health = await fetch(base + "/api/health");
    assert.equal(health.status, 200, "the server remains available after a malformed path");
  });
});


test("static server refuses source-tree symlinks that escape the allowed src directory", async t => {
  const staticRoot = await mkdtemp(path.join(os.tmpdir(), "oracle-static-symlink-"));
  const outsideRoot = await mkdtemp(path.join(os.tmpdir(), "oracle-outside-static-"));
  try {
    await mkdir(path.join(staticRoot, "src"), { recursive: true });
    await writeFile(path.join(outsideRoot, "secret.js"), "sensitive-outside-content");
    await mkdir(path.join(outsideRoot, "jszip"), { recursive: true });
    await writeFile(path.join(outsideRoot, "jszip", "jszip.min.js"), "sensitive-outside-vendor");
    try {
      await symlink(outsideRoot, path.join(staticRoot, "src", "external"), "junction");
      await symlink(outsideRoot, path.join(staticRoot, "vendor"), "junction");
    } catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP", "ENOSYS"].includes(error?.code)) {
        t.skip("This platform does not permit creating a test directory symlink.");
        return;
      }
      throw error;
    }
    await withServer({ env: {}, staticRoot }, async base => {
      const response = await fetch(base + "/src/external/secret.js");
      assert.equal(response.status, 404);
      assert.doesNotMatch(await response.text(), /sensitive-outside-content/);
      const vendor = await fetch(base + "/vendor/jszip/jszip.min.js");
      assert.equal(vendor.status, 404);
      assert.doesNotMatch(await vendor.text(), /sensitive-outside-vendor/);
    });
  } finally {
    await rm(staticRoot, { recursive: true, force: true });
    await rm(outsideRoot, { recursive: true, force: true });
  }
});
