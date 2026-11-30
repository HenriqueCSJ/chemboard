import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatorFractionRanges, exactCalculatorResult, naturalCalculatorExpression } from '../src/calculator-natural.mjs';

const caret = '<span class="caret"></span>';
const slot = '<span class="calc-in-placeholder" aria-hidden="true">□</span>';
const divide = (n, d) => '<span class="calc-in-fraction"><span>' + n + '</span><span>' + d + '</span></span>';
const power = body => '<sup class="calc-in-power">' + body + '</sup>';
const root = (sign, body) => '<span class="calc-in-radical"><span class="calc-in-radical-sign">' + sign +
  '</span><span class="calc-in-radicand">' + body + '</span></span>';

function linear(tokens, cursor) {
  const text = tokens.map(token => ({ frac: '⌟', '*': '×' })[token] ?? token);
  if (cursor >= 0) text.splice(cursor, 0, caret);
  return text.join('');
}

const render = (tokens, cursor = -1) => naturalCalculatorExpression(tokens, cursor, linear);

test('ordinary expressions use the complete linear formatter and preserve its caret', () => {
  const tokens = ['1', 'E', '-', '3', '+', 'sin(', '0', ')'];
  assert.equal(render(tokens, 4), linear(tokens, 4));
  assert.equal(render([]), '');
  assert.equal(render([], 0), caret);
});

test('recursively renders fractional, root and power templates in ordinary expressions', () => {
  const tokens = ['sin(', 'frac(', 'sqrt(', '4', ')', ',', '2', '^(', '3', ')', ')', ')', '+', 'cbrt(', '8', ')'];
  assert.equal(render(tokens), 'sin(' + divide(root('√', '4'), '2' + power('3')) + ')+' + root('∛', '8'));
});

test('keeps one caret in the intended fraction field or after the template', () => {
  const tokens = ['frac(', '1', ',', '2', ')'];
  const expected = [caret + divide('1', '2'), divide(caret + '1', '2'), divide('1' + caret, '2'),
    divide('1', caret + '2'), divide('1', '2' + caret), divide('1', '2') + caret];
  expected.forEach((html, i) => assert.equal(render(tokens, i), html));
});

test('renders placeholders and a single caret while entering an empty or unfinished template', () => {
  assert.equal(render(['frac(', ',', ')'], 1), divide(caret + slot, slot));
  assert.equal(render(['frac(', ',', ')'], 2), divide(slot, caret + slot));
  assert.equal(render(['frac(', '2', ','], 3), divide('2', caret + slot));
  assert.equal(render(['frac(', '2'], 2), divide('2' + caret, slot));
  assert.equal(render(['sqrt('], 1), root('√', caret + slot));
  assert.equal(render(['2', '^('], 2), '2' + power(caret + slot));
});

test('renders legacy infix fractions without capturing the adjacent expression', () => {
  const tokens = ['1', '+', '2', 'frac', '3', '^(', '2', ')', '*', '4'];
  assert.equal(render(tokens), '1+' + divide('2', '3' + power('2')) + '×4');
  assert.equal(render(tokens, 2), '1+' + divide(caret + '2', '3' + power('2')) + '×4');
  assert.equal(render(tokens, 8), '1+' + divide('2', '3' + power('2')) + caret + '×4');
  assert.equal(render(['1', 'E', '-', '2', 'frac', '3']), divide('1E-2', '3'));
  assert.equal(render(['1', 'frac', '2', 'frac', '3']), divide(divide('1', '2'), '3'));
  assert.equal(render(['1', 'frac'], 2), '1⌟' + caret);
});

test('reports absolute indices, including nested, partial and ordinary groups', () => {
  const tokens = ['sin(', 'frac(', '1', ',', 'frac(', '2', ',', '3', ')', ')', ')', '+', 'frac(', '4'];
  assert.deepEqual(calculatorFractionRanges(tokens), [
    { open: 1, separator: 3, close: 9 },
    { open: 4, separator: 6, close: 8 },
    { open: 12, separator: -1, close: -1 },
  ]);
  assert.deepEqual(calculatorFractionRanges(['1', 'frac', '2']), []);
  assert.deepEqual(calculatorFractionRanges(['frac(', 'log(', '1', ',', '2', ')', ',', '3', ')']),
    [{ open: 0, separator: 6, close: 8 }]);
});


test('describes common exact MathO radicals and multiples of π', () => {
  assert.deepEqual(exactCalculatorResult(['sqrt(', '1', '8', ')', '/', '2']),
    {sign:'',numerator:'3√2',denominator:2,prefix:'3',radicand:2});
  assert.deepEqual(exactCalculatorResult(['neg', '2', '*', 'pi', '/', '6']),
    {sign:'−',numerator:'π',denominator:3,prefix:'',radicand:null});
  assert.equal(exactCalculatorResult(['sqrt(', '2']).numerator,'√2');
  assert.equal(exactCalculatorResult(['sqrt(', '4', ')']),null);
  assert.equal(exactCalculatorResult(['sqrt(', '2', '/', '3']),null);
  assert.equal(exactCalculatorResult(['pi','+','1']),null);
});
