import assert from 'node:assert/strict';
import test from 'node:test';
import { generateCalculatorTable } from '../src/calculator-table.mjs';

test('generates the Casio example from Start, End, and Step', () => {
  const result = generateCalculatorTable({
    start: -1, end: 1, step: 0.5, evaluate: x => x ** 2 + 0.5,
  });
  assert.deepEqual(result, {
    ok: true,
    rows: [
      { x: -1, value: 1.5 },
      { x: -0.5, value: 0.75 },
      { x: 0, value: 0.5 },
      { x: 0.5, value: 0.75 },
      { x: 1, value: 1.5 },
    ],
  });
});

test('steps by decimal coordinates and includes a roundoff-close endpoint', () => {
  const result = generateCalculatorTable({
    start: 0, end: 0.6, step: 0.1, evaluate: x => 1 / (x - 0.3),
  });
  assert.deepEqual(result.rows.map(row => row.x), [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]);
  assert.equal(result.rows[3].value, null);
  assert.deepEqual(generateCalculatorTable({
    start: 0.1 + 0.2, end: 0.6, step: 0.1, evaluate: x => x,
  }).rows.map(row => row.x), [0.30000000000000004, 0.4, 0.5, 0.6]);
});

test('leaves an endpoint out when the step does not reach it', () => {
  assert.deepEqual(generateCalculatorTable({
    start: 0.1, end: 0.4, step: 0.2, evaluate: x => x,
  }).rows.map(row => row.x), [0.1, 0.3]);
});

test('caps a numerical table at 30 rows before evaluating f(x)', () => {
  const evaluate = x => x;
  assert.equal(generateCalculatorTable({ start: 1, end: 30, step: 1, evaluate }).rows.length, 30);

  let calls = 0;
  const result = generateCalculatorTable({ start: 0, end: 3, step: 0.1, evaluate: () => ++calls });
  assert.deepEqual(result, { ok: false, error: 'too-many-rows' });
  assert.equal(calls, 0);
});

test('rejects invalid Start, End, or Step values and indistinguishable coordinates', () => {
  for (const [start, end, step] of [
    [1, 1, 1], [2, 1, 1], [0, 1, 0], [0, 1, -1], [Infinity, 1, 1],
    [0, NaN, 1], [0, 1, Infinity], [1e16, 1e16 + 4, 1],
  ]) {
    assert.deepEqual(generateCalculatorTable({ start, end, step, evaluate: x => x }),
      { ok: false, error: 'invalid-range' });
  }
});

test('keeps valid rows when evaluation throws or a value is undefined', () => {
  const result = generateCalculatorTable({
    start: -1, end: 2, step: 1, evaluate: x => {
      if (x < 0) throw new RangeError('domain');
      return x === 2 ? undefined : 1 / x;
    },
  });
  assert.deepEqual(result, {
    ok: true,
    rows: [{ x: -1, value: null }, { x: 0, value: null }, { x: 1, value: 1 }, { x: 2, value: null }],
  });
});
