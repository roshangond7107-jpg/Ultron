function safeCalculate(source){
  if (typeof source !== 'string' || source.length > 160) throw new Error('Invalid expression');
  const s = source.replace(/\s+/g, '');
  let i = 0, operations = 0;
  const fail = () => { throw new Error('Invalid expression'); };
  const number = () => {
    const start = i;
    let dots = 0;
    while (i < s.length && /[\d.]/.test(s[i])) {
      if (s[i] === '.') dots++;
      if (dots > 1) fail();
      i++;
    }
    if (start === i || s.slice(start, i) === '.') fail();
    const n = Number(s.slice(start, i));
    if (!Number.isFinite(n)) fail();
    return n;
  };
  const factor = () => {
    if (++operations > 200) fail();
    if (s[i] === '+') { i++; return factor(); }
    if (s[i] === '-') { i++; return -factor(); }
    if (s[i] === '(') {
      i++;
      const v = expression();
      if (s[i++] !== ')') fail();
      return v;
    }
    return number();
  };
  const term = () => {
    let v = factor();
    while (s[i] === '*' || s[i] === '/') {
      const op = s[i++];
      const rhs = factor();
      if (op === '/' && rhs === 0) fail();
      v = op === '*' ? v * rhs : v / rhs;
      if (!Number.isFinite(v)) fail();
    }
    return v;
  };
  const expression = () => {
    let v = term();
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++];
      const rhs = term();
      v = op === '+' ? v + rhs : v - rhs;
      if (!Number.isFinite(v)) fail();
    }
    return v;
  };
  if (!s) fail();
  const result = expression();
  if (i !== s.length || !Number.isFinite(result)) fail();
  return result;
}
const assert = require('assert');
const cases = [
  ['12*8', 96], ['(2+3)*4', 20], ['10/2+7', 12],
  ['-3+5', 2], ['1.5*4', 6], ['2+3*4', 14]
];
for (const [input, expected] of cases) assert.strictEqual(safeCalculate(input), expected);
for (const input of ['1/0', '2**8', 'alert(1)', '1+process.exit()', '1..2', '', '2+']) {
  assert.throws(() => safeCalculate(input), undefined, input);
}
process.stdout.write('Safe calculator tests passed: 6 valid, 7 rejected.\\n');
