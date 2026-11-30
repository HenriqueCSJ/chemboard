import assert from 'node:assert/strict';
import test from 'node:test';
import { solveReactionCoefficients } from '../src/reaction-balance.mjs';

const species = (counts, charge = 0) => ({ counts: new Map(Object.entries(counts)), charge });
const H2 = species({ H: 2 });
const O2 = species({ O: 2 });
const H2O = species({ H: 2, O: 1 });
const H2O2 = species({ H: 2, O: 2 });
const benzeneCombustion = [
  [species({ C: 6, H: 6 }), O2],
  [species({ C: 1, O: 2 }), H2O],
];

test('autobalances benzene combustion with the smallest whole-number coefficients', () => {
  assert.deepEqual(solveReactionCoefficients(...benzeneCombustion), {
    kind: 'unique', counts: [2, 15, 12, 6],
  });
});

test('reports missing elements on either side of the arrow', () => {
  assert.deepEqual(solveReactionCoefficients([H2, species({ Cl: 2 })], [H2O]), {
    kind: 'missing', elements: ['Cl', 'O'],
  });
});

test('identifies when the structures do not determine one coefficient ratio', () => {
  assert.deepEqual(solveReactionCoefficients([H2, O2], [H2O, H2O2]), { kind: 'ambiguous' });
});

test('rejects unique ratios that require negative or zero coefficients and full-rank systems', () => {
  assert.deepEqual(solveReactionCoefficients([H2, H2O], [H2O2]), { kind: 'impossible' });
  assert.deepEqual(solveReactionCoefficients([H2, H2O], [H2O]), { kind: 'impossible' });
  assert.deepEqual(solveReactionCoefficients([H2O], [H2O2]), { kind: 'impossible' });
});

test('conserves net charge in addition to elements', () => {
  assert.deepEqual(solveReactionCoefficients([species({ H: 1 }, 1), species({ H: 1 }, -1)], [H2]), {
    kind: 'unique', counts: [1, 1, 1],
  });
  assert.deepEqual(solveReactionCoefficients([species({ H: 1 }, 1)], [species({ H: 1 })]), {
    kind: 'impossible',
  });
});

test('honors the maximum coefficient after reducing to smallest terms', () => {
  assert.deepEqual(solveReactionCoefficients(...benzeneCombustion, 14), { kind: 'limit' });
  assert.deepEqual(solveReactionCoefficients(...benzeneCombustion, 15), {
    kind: 'unique', counts: [2, 15, 12, 6],
  });
});

test('keeps integer elimination exact beyond floating-point precision', () => {
  const left = [
    species({ C: 100000001, H: 100000003 }),
    species({ C: 100000003, H: 100000001 }),
  ];
  const right = [species({ C: 100000002, H: 100000002 })];
  assert.deepEqual(solveReactionCoefficients(left, right), { kind: 'unique', counts: [1, 1, 2] });
});
