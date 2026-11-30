import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateStat } from '../src/calculator-stat.mjs';

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(typeof actual === 'number' && Math.abs(actual - expected) <= tolerance,
    actual + ' should be within ' + tolerance + ' of ' + expected);
}

test('STAT 1-VAR uses frequencies for the count, sums, mean, and both deviations', () => {
  const stats = calculateStat([1, 2, 3, 4, 5].map((x, i) => ({ x, frequency: [1, 2, 3, 2, 1][i] })));
  assert.equal(stats.n, 9);
  assert.equal(stats.sumX, 27);
  assert.equal(stats.sumX2, 93);
  near(stats.meanX, 3);
  near(stats.populationStdX, Math.sqrt(4 / 3));
  near(stats.sampleStdX, Math.sqrt(1.5));
  assert.equal(stats.minX, 1);
  assert.equal(stats.maxX, 5);
  assert.equal(stats.regression, null);
});

test('paired STAT exposes raw moments and estimates both directions of a weighted line', () => {
  const stats = calculateStat([
    { x: 0, y: 2, frequency: 2 }, { x: 1, y: 5 }, { x: 3, y: 11, frequency: 3 },
  ], 'linear');
  const { n, sumX, sumX2, sumY, sumY2, sumXY, sumX3, sumX4, sumX2Y, regression } = stats;
  assert.deepEqual([n, sumX, sumX2, sumY, sumY2, sumXY, sumX3, sumX4, sumX2Y],
    [6, 10, 28, 42, 396, 104, 82, 244, 302]);
  near(stats.meanY, 7);
  near(stats.populationStdY, 3 * stats.populationStdX);
  near(stats.sampleStdY, 3 * stats.sampleStdX);
  assert.equal(stats.minY, 2);
  assert.equal(stats.maxY, 11);
  near(regression.a, 2);
  near(regression.b, 3);
  near(regression.r, 1);
  near(regression.predictY(7), 23);
  near(regression.predictX(23)[0], 7);
});

test('quadratic STAT estimates both real roots and the repeated root at the vertex', () => {
  const data = [-3, -1, 0, 2, 4].map(x => ({ x, y: 2 - 3 * x + 2 * x ** 2 }));
  const { regression } = calculateStat(data, 'quadratic');
  near(regression.a, 2);
  near(regression.b, -3);
  near(regression.c, 2);
  assert.equal(regression.r, null);
  near(regression.predictY(3), 11);
  const [first, second] = regression.predictX(4);
  near(first, 2);
  near(second, -0.5);
  const vertex = regression.predictX(0.875);
  assert.equal(vertex.length, 2);
  vertex.forEach(root => near(root, 0.75, 1e-7));
  assert.throws(() => regression.predictX(-1), { name: 'RangeError' });
});

test('logarithmic, exponential, power, and inverse STAT fit their respective models', () => {
  const cases = [
    ['log', 2, 3, x => 2 + 3 * Math.log(x), [0.5, 1, 3, 8], 1],
    ['exp', 3, -0.25, x => 3 * Math.exp(-0.25 * x), [-3, -1, 0, 2, 4], -1],
    ['exp-base', 2, 1.5, x => 2 * 1.5 ** x, [-3, -1, 0, 2, 4], 1],
    ['power', 4, -2, x => 4 * x ** -2, [0.5, 1, 2, 6], -1],
    ['inverse', 2, 3, x => 2 + 3 / x, [-3, -1, 1, 4], 1],
  ];
  for (const [model, a, b, equation, xs, r] of cases) {
    const { regression } = calculateStat(xs.map(x => ({ x, y: equation(x) })), model);
    near(regression.a, a);
    near(regression.b, b);
    near(regression.r, r);
    near(regression.predictY(2.5), equation(2.5));
    near(regression.predictX(equation(2.5))[0], 2.5);
  }
});

test('STAT reproduces the Casio manual comparison between linear and logarithmic fitting', () => {
  const data = [[20, 3150], [110, 7310], [200, 8800], [290, 9310]].map(([x, y]) => ({ x, y }));
  const { regression: linear } = calculateStat(data, 'linear');
  const { regression: logarithmic } = calculateStat(data, 'log');
  assert.equal(linear.r.toFixed(3), '0.923');
  assert.equal(logarithmic.r.toFixed(3), '0.998');
  assert.equal(logarithmic.a.toFixed(3), '-3857.984');
  assert.equal(logarithmic.b.toFixed(3), '2357.532');
  assert.equal(logarithmic.predictX(-130)[0].toFixed(3), '4.861');
});

test('STAT keeps the raw summary available for singular or out-of-domain regressions', () => {
  assert.equal(calculateStat([{ x: 1, y: 2 }, { x: 1, y: 3 }], 'linear').regression, null);
  assert.equal(calculateStat([{ x: 1, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }], 'quadratic').regression, null);
  const invalidLog = calculateStat([{ x: 0, y: 2 }, { x: 2, y: 3 }], 'log');
  assert.equal(invalidLog.regression, null);
  assert.equal(invalidLog.sumX, 2);
  const { regression: constantY } = calculateStat([{ x: 1, y: 2 }, { x: 2, y: 2 }], 'linear');
  assert.equal(constantY.r, null);
  assert.equal(constantY.predictY(3), 2);
  assert.throws(() => constantY.predictX(2), { name: 'RangeError' });
  const { regression: validLog } = calculateStat([{ x: 1, y: 2 }, { x: 2, y: 3 }], 'log');
  assert.throws(() => validLog.predictY(0), { name: 'RangeError' });
  assert.throws(() => validLog.predictX(-1e5), { name: 'RangeError' });
  const { regression: inverse } = calculateStat([-3, -1, 1, 4].map(x => ({ x, y: 2 + 3 / x })), 'inverse');
  assert.throws(() => inverse.predictX(inverse.a), { name: 'RangeError' });
});

test('STAT ignores zero frequencies and rejects invalid or unrepresentable data counts', () => {
  const single = calculateStat([{ x: 500, frequency: 0 }, { x: 2 }]);
  assert.equal(single.n, 1);
  assert.equal(single.minX, 2);
  assert.equal(single.populationStdX, 0);
  assert.equal(single.sampleStdX, null);
  for (const rows of [[], [{ x: 1, frequency: 0 }], [{ x: 1, frequency: -1 }],
    [{ x: 1, frequency: 1.2 }], [{ x: Infinity }], [{ x: 1, frequency: Number.MAX_SAFE_INTEGER }, { x: 2 }]]) {
    assert.throws(() => calculateStat(rows), { name: 'RangeError' });
  }
});

test('centered STAT calculations retain variation near a large offset', () => {
  const offset = 1e14;
  const data = [0, 1, 2, 3].map(x => ({ x: offset + x, y: 3 * x + 5 }));
  const stats = calculateStat(data, 'linear');
  near(stats.populationStdX, Math.sqrt(1.25));
  near(stats.regression.predictY(offset + 5), 20);
  near(stats.regression.predictX(20)[0], offset + 5);
});
