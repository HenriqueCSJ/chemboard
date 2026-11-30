const identity = value => value;
const reciprocal = value => 1 / value;
const positiveExp = value => Math.exp(value) || NaN;
const transforms = {
  linear: { predictor: identity, response: identity, invertPredictor: identity, invertResponse: identity },
  log: { predictor: Math.log, response: identity, invertPredictor: positiveExp, invertResponse: identity },
  exp: { predictor: identity, response: Math.log, invertPredictor: identity, invertResponse: positiveExp },
  'exp-base': { predictor: identity, response: Math.log, invertPredictor: identity, invertResponse: positiveExp },
  power: { predictor: Math.log, response: Math.log, invertPredictor: positiveExp, invertResponse: positiveExp },
  inverse: { predictor: reciprocal, response: identity, invertPredictor: reciprocal, invertResponse: identity },
};

const finiteOrNull = value => Number.isFinite(value) ? value : null;

function finitePrediction(value) {
  if (!Number.isFinite(value)) throw new RangeError('The estimate is outside the regression domain.');
  return value;
}

function compensatedSum(terms) {
  let sum = 0;
  let correction = 0;
  for (const term of terms) {
    const next = sum + term;
    if (!Number.isFinite(next)) return next;
    correction += Math.abs(sum) >= Math.abs(term) ? (sum - next) + term : (term - next) + sum;
    sum = next;
  }
  return sum + correction;
}

function centeredAxis(values, average) {
  let origin = values[0];
  let scale = values.reduce((largest, value) => Math.max(largest, Math.abs(value - origin)), 0);
  if (!Number.isFinite(scale)) {
    origin = 0;
    scale = values.reduce((largest, value) => Math.max(largest, Math.abs(value)), 0);
  }
  scale ||= 1;
  const offsets = values.map(value => (value - origin) / scale);
  const offsetMean = average(i => offsets[i]);
  const centered = offsets.map(offset => offset - offsetMean);
  const variance = average(i => centered[i] ** 2);
  return {
    scale,
    centered,
    variance,
    normalize: value => (value - origin) / scale - offsetMean,
    restore: value => origin + (value + offsetMean) * scale,
  };
}

function describeAxis(data, axis, n, average) {
  const centered = centeredAxis(data, average);
  const populationStd = centered.scale * Math.sqrt(centered.variance);
  return {
    ['mean' + axis]: finiteOrNull(centered.restore(0)),
    ['populationStd' + axis]: finiteOrNull(populationStd),
    ['sampleStd' + axis]: n > 1 ? finiteOrNull(populationStd * Math.sqrt(n / (n - 1))) : null,
    ['min' + axis]: data.reduce((a, b) => Math.min(a, b), Infinity),
    ['max' + axis]: data.reduce((a, b) => Math.max(a, b), -Infinity),
  };
}

function linearRegression(x, y, model, average) {
  const { predictor, response, invertPredictor, invertResponse } = transforms[model];
  const transformedX = x.map(predictor);
  const transformedY = y.map(response);
  if (!transformedX.every(Number.isFinite) || !transformedY.every(Number.isFinite)) return null;

  const input = centeredAxis(transformedX, average);
  const output = centeredAxis(transformedY, average);
  if (!input.variance) return null;
  const covariance = average(i => input.centered[i] * output.centered[i]);
  const normalizedSlope = covariance / input.variance;
  const intercept = output.restore(normalizedSlope * input.normalize(0));
  const slope = normalizedSlope * (output.scale / input.scale);
  const a = invertResponse(intercept);
  const b = model === 'exp-base' ? positiveExp(slope) : slope;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const r = output.variance
    ? Math.max(-1, Math.min(1, covariance / Math.sqrt(input.variance * output.variance)))
    : null;
  return {
    a,
    b,
    r,
    predictY(value) {
      const inputValue = finitePrediction(predictor(finitePrediction(value)));
      return finitePrediction(invertResponse(output.restore(normalizedSlope * input.normalize(inputValue))));
    },
    predictX(value) {
      if (!normalizedSlope) throw new RangeError('The regression has no unique inverse.');
      if (model === 'inverse' && value === a) throw new RangeError('The estimate is outside the regression domain.');
      const outputValue = finitePrediction(response(finitePrediction(value)));
      return [finitePrediction(invertPredictor(input.restore(output.normalize(outputValue) / normalizedSlope)))];
    },
  };
}

function quadraticRoots(constant, linear, quadratic) {
  if (!quadratic) {
    if (!linear) throw new RangeError('The regression has no unique inverse.');
    return [-constant / linear];
  }

  const scale = Math.max(Math.abs(constant), Math.abs(linear), Math.abs(quadratic));
  const a = quadratic / scale, b = linear / scale, c = constant / scale;
  const discriminant = b * b - 4 * a * c;
  const tolerance = 8 * Number.EPSILON * (b * b + Math.abs(4 * a * c));
  if (discriminant < -tolerance) throw new RangeError('The regression has no real estimate for this value.');
  if (discriminant <= tolerance) return [-b / (2 * a), -b / (2 * a)];

  // Compute the root without cancellation first, then get the other from their product.
  const stable = -(b + (b < 0 ? -1 : 1) * Math.sqrt(discriminant)) / 2;
  return b < 0 ? [stable / a, c / stable] : [c / stable, stable / a];
}

function quadraticRegression(x, y, average) {
  const input = centeredAxis(x, average);
  const output = centeredAxis(y, average);
  if (!input.variance) return null;

  // Fit to a centered, orthogonal pair of predictors before converting to A + BX + CX².
  const cross = average(i => input.centered[i] ** 3) / input.variance;
  const squared = input.centered.map(value => value * value - input.variance - cross * value);
  const squaredVariance = average(i => squared[i] ** 2);
  if (squaredVariance <= 16 * Number.EPSILON ** 2) return null;

  const quadratic = average(i => squared[i] * output.centered[i]) / squaredVariance;
  const linear = average(i => input.centered[i] * output.centered[i]) / input.variance - quadratic * cross;
  const constant = -quadratic * input.variance;
  const polynomial = value => constant + value * (linear + quadratic * value);
  const zero = input.normalize(0);
  const a = output.restore(polynomial(zero));
  const b = (linear + 2 * quadratic * zero) * (output.scale / input.scale);
  const c = quadratic * (output.scale / input.scale) / input.scale;
  if (![a, b, c].every(Number.isFinite)) return null;

  return {
    a,
    b,
    c,
    r: null,
    predictY(value) {
      return finitePrediction(output.restore(polynomial(input.normalize(finitePrediction(value)))));
    },
    predictX(value) {
      const target = finitePrediction(output.normalize(finitePrediction(value)));
      return quadraticRoots(constant - target, linear, quadratic).map(root => finitePrediction(input.restore(root)));
    },
  };
}

export function calculateStat(rows, model = '1-var') {
  const paired = model !== '1-var';
  if (paired && model !== 'quadratic' && !Object.hasOwn(transforms, model)) {
    throw new RangeError('Unknown statistical model.');
  }

  const data = [];
  let n = 0;
  for (const { x, y, frequency = 1 } of rows) {
    if (!Number.isSafeInteger(frequency) || frequency < 0) throw new RangeError('Frequency must be a nonnegative whole number.');
    if (!frequency) continue;
    if (!Number.isFinite(x) || (paired && !Number.isFinite(y))) throw new RangeError('Enter a number in each sample cell.');
    n += frequency;
    if (!Number.isSafeInteger(n)) throw new RangeError('Total frequency exceeds the supported count.');
    data.push({ x, y, frequency });
  }
  if (!n) throw new RangeError('Enter at least one observation.');

  const x = data.map(row => row.x);
  const average = term => compensatedSum(data.map(({ frequency }, i) => term(i) * (frequency / n)));
  const sum = term => finiteOrNull(compensatedSum(data.map(row => term(row) * row.frequency)));
  const result = {
    n,
    sumX: sum(row => row.x),
    sumX2: sum(row => row.x ** 2),
    ...describeAxis(x, 'X', n, average),
    regression: null,
  };
  if (!paired) return result;
  const y = data.map(row => row.y);
  return {
    ...result,
    sumY: sum(row => row.y),
    sumY2: sum(row => row.y ** 2),
    sumXY: sum(row => row.x * row.y),
    sumX3: sum(row => row.x ** 3),
    sumX4: sum(row => row.x ** 4),
    sumX2Y: sum(row => row.x ** 2 * row.y),
    ...describeAxis(y, 'Y', n, average),
    regression: model === 'quadratic' ? quadraticRegression(x, y, average) : linearRegression(x, y, model, average),
  };
}
