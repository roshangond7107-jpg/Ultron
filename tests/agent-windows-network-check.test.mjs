import test from "node:test";
import assert from "node:assert/strict";
import { verifyNoNetworkClients } from "../agents/windows/src/util/verify-network-usage.js";

test("network verifier finds no outbound client APIs outside server.js", async () => {
  const result = await verifyNoNetworkClients();
  assert.equal(result.ok, true, JSON.stringify(result.violations));
  assert.ok(result.filesScanned >= 5);
});
