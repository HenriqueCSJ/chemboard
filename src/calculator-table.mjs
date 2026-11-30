const MAX_ROWS = 30n;
const ENDPOINT_PRECISION = 1_000_000_000_000_000n;

function decimalParts(value) {
  const [significand, exponent = '0'] = String(value).split('e');
  const [integer, fraction = ''] = significand.split('.');
  return { digits: BigInt(integer + fraction), exponent: Number(exponent) - fraction.length };
}

export function generateCalculatorTable({ start, end, step, evaluate }) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) ||
      start >= end || step <= 0 || typeof evaluate !== 'function') {
    return { ok: false, error: 'invalid-range' };
  }

  // Step in decimal units so coordinates such as 0.3 match the corresponding calculator literal.
  const decimals = [start, end, step].map(decimalParts);
  const exponent = Math.min(...decimals.map(value => value.exponent));
  const [first, last, increment] = decimals.map(value =>
    value.digits * 10n ** BigInt(value.exponent - exponent));
  const span = last - first;
  const wholeSteps = span / increment;
  const remainder = span % increment;

  // Bounds or steps can themselves come from a floating-point expression.
  const includeEnd = remainder > 0n &&
    (increment - remainder) * ENDPOINT_PRECISION <= increment * (wholeSteps + 1n);
  const lastIndex = wholeSteps + (includeEnd ? 1n : 0n);
  if (lastIndex >= MAX_ROWS) return { ok: false, error: 'too-many-rows' };

  const points = [start];
  let units = first;
  for (let index = 1n; index <= lastIndex; index++) {
    units += increment;
    const x = includeEnd && index === lastIndex ? end : Number(`${units}e${exponent}`);
    if (!Number.isFinite(x) || x <= points.at(-1) || x > end) {
      return { ok: false, error: 'invalid-range' };
    }
    points.push(x);
  }
  const rows = points.map(x => {
    try {
      const result = evaluate(x);
      return { x, value: Number.isFinite(result) ? result : null };
    } catch {
      return { x, value: null };
    }
  });
  return { ok: true, rows };
}
