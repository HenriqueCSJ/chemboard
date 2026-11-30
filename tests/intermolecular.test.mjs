import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleIntermolecularInteraction } from '../src/intermolecular.mjs';

test('permanent dipole reverses the direction of both cloud displacements', () => {
  const positive = sampleIntermolecularInteraction();
  const negative = sampleIntermolecularInteraction({ orientation: -1 }, 0.2);
  assert.deepEqual(positive, { sourceDisplacement: 0.56, inducedDisplacement: 0.56, relativeEnergy: 1 });
  assert.deepEqual(negative, { sourceDisplacement: -0.56, inducedDisplacement: -0.56, relativeEnergy: 1 });
});

test('doubling separation attenuates the displacement by eight and energy by sixty-four', () => {
  for (const mode of ['induction', 'london']) {
    const close = sampleIntermolecularInteraction({ mode, distance: 1 }, 0.2);
    const far = sampleIntermolecularInteraction({ mode, distance: 2 }, 0.2);
    assert.equal(far.sourceDisplacement, close.sourceDisplacement);
    assert.equal(far.inducedDisplacement, close.inducedDisplacement / 8);
    assert.equal(far.relativeEnergy, close.relativeEnergy / 64);
  }
});

test('zero polarizability removes the response and increasing it doubles both proxies', () => {
  const neutral = sampleIntermolecularInteraction({ polarizability: 0 });
  const normal = sampleIntermolecularInteraction({ polarizability: 1 });
  const twice = sampleIntermolecularInteraction({ polarizability: 2 });
  assert.equal(neutral.sourceDisplacement, normal.sourceDisplacement);
  assert.equal(neutral.inducedDisplacement, 0);
  assert.equal(neutral.relativeEnergy, 0);
  assert.equal(twice.inducedDisplacement, 2 * normal.inducedDisplacement);
  assert.equal(twice.relativeEnergy, 2 * normal.relativeEnergy);
});

test('the London cycle gives correlated displacements of both signs and a fixed energy proxy', () => {
  const model = { mode: 'london', distance: 1.5, polarizability: 0.8 };
  const zero = sampleIntermolecularInteraction(model);
  const positive = sampleIntermolecularInteraction(model, 0.25);
  const negative = sampleIntermolecularInteraction(model, 0.75);
  assert.equal(zero.sourceDisplacement, 0);
  assert.equal(zero.inducedDisplacement, 0);
  assert.ok(positive.inducedDisplacement > 0);
  assert.equal(negative.sourceDisplacement, -positive.sourceDisplacement);
  assert.equal(negative.inducedDisplacement, -positive.inducedDisplacement);
  assert.equal(negative.relativeEnergy, positive.relativeEnergy);
  assert.equal(zero.relativeEnergy, positive.relativeEnergy);
  assert.deepEqual(sampleIntermolecularInteraction(model, 1.25), positive);
});

test('bounds controls on objects loaded with invalid parameters', () => {
  const fallback = sampleIntermolecularInteraction();
  assert.deepEqual(sampleIntermolecularInteraction({ distance: NaN, polarizability: Infinity }), fallback);
  assert.deepEqual(sampleIntermolecularInteraction({ distance: -1, polarizability: -1 }),
    sampleIntermolecularInteraction({ distance: 1, polarizability: 0 }));
  assert.deepEqual(sampleIntermolecularInteraction({ distance: 3, polarizability: 3 }),
    sampleIntermolecularInteraction({ distance: 2.5, polarizability: 2 }));
});
