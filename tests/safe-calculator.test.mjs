import test from "node:test";
import assert from "node:assert/strict";
import { safeCalculate } from "../src/app/safe-calculator.js";

test("safe calculator evaluates bounded arithmetic and rejects executable syntax", () => {
  const cases = [
    ["12*8", 96], ["(2+3)*4", 20], ["10/2+7", 12],
    ["-3+5", 2], ["1.5*4", 6], ["2+3*4", 14]
  ];
  for (const [input, expected] of cases) assert.equal(safeCalculate(input), expected);
  for (const input of ["1/0", "2**8", "alert(1)", "1+process.exit()", "1..2", "", "2+"]) {
    assert.throws(() => safeCalculate(input), undefined, input);
  }
});
