import test from "node:test";
import assert from "node:assert/strict";
import { ActionError, ACTION_ERROR_CODES, toUserFacingActionError } from "../agents/windows/src/actions/action-error.js";

test("action error codes each have a clear safe user message", () => {
  for (const code of ACTION_ERROR_CODES) {
    const error = new ActionError(code, "private internal detail");
    const shown = toUserFacingActionError(error);
    assert.equal(shown.code, code);
    assert.equal(shown.message.length > 8, true);
    assert.equal(shown.message.includes("private internal detail"), false);
    assert.equal(typeof shown.retryable, "boolean");
  }
});

test("common operating-system errors map to safe taxonomy codes", () => {
  assert.equal(toUserFacingActionError({ code: "ENOENT", message: "C:\\private\\file" }).code, "NOT_FOUND");
  assert.equal(toUserFacingActionError({ code: "EACCES", message: "secret path" }).code, "NOT_ALLOWED");
  assert.equal(toUserFacingActionError({ code: "ETIMEDOUT", message: "internal trace" }).code, "TIMEOUT");
});

test("unknown errors do not expose raw messages", () => {
  const result = toUserFacingActionError(new Error("token=secret-value"));
  assert.deepEqual(result, {
    code: "UNKNOWN",
    message: "The action could not be completed. Try again.",
    retryable: false
  });
});

test("retry guidance follows the stable code", () => {
  assert.equal(new ActionError("NETWORK").retryable, true);
  assert.equal(new ActionError("NOT_ALLOWED").retryable, false);
});
