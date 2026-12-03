export function jsonResponse(response, { status = 200, ok = true, code = "OK", message = "Success", data = null } = {}) {
  const body = JSON.stringify({ ok, code, message, data });
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store"
  });
  response.end(body);
}
