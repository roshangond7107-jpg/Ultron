import http from "node:http";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { jsonResponse } from "./util/json-response.js";

export const AGENT_VERSION = "0.1.0";
export const LOOPBACK_HOST = "127.0.0.1";

export function createAgentServer({ host = LOOPBACK_HOST, version = AGENT_VERSION } = {}) {
  if (host !== LOOPBACK_HOST) {
    throw new Error('The Windows helper may bind only to "127.0.0.1".');
  }

  return http.createServer((request, response) => {
    if (request.method === "GET" && request.url === "/health") {
      return jsonResponse(response, {
        status: 200,
        ok: true,
        code: "HEALTHY",
        message: "Windows helper is running.",
        data: { status: "ok", version }
      });
    }

    return jsonResponse(response, {
      status: 404,
      ok: false,
      code: "NOT_FOUND",
      message: "Route not found.",
      data: null
    });
  });
}

export async function startAgent({ config = null } = {}) {
  const settings = config ?? await loadConfig();
  const server = createAgentServer({ host: settings.host });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(settings.port, LOOPBACK_HOST, resolve);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startAgent().then(server => {
    const address = server.address();
    process.stdout.write(`Windows helper listening at http://127.0.0.1:${address.port}\n`);
  }).catch(error => {
    process.stderr.write(`Windows helper failed to start: ${error.message}\n`);
    process.exitCode = 1;
  });
}
