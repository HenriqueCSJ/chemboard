const abs = value => value < 0n ? -value : value;

function gcd(a, b) {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function pivotColumns(matrix, columnCount) {
  const pivots = [];
  for (let col = 0; col < columnCount && pivots.length < matrix.length; col++) {
    const row = pivots.length;
    const next = matrix.findIndex((values, i) => i >= row && values[col] !== 0n);
    if (next < 0) continue;

    [matrix[row], matrix[next]] = [matrix[next], matrix[row]];
    const pivot = matrix[row];
    for (let i = 0; i < matrix.length; i++) {
      const values = matrix[i];
      const factor = values[col];
      if (i === row || !factor) continue;

      const shared = gcd(pivot[col], factor);
      const scale = pivot[col] / shared;
      const subtract = factor / shared;
      const reduced = values.map((value, j) => scale * value - subtract * pivot[j]);
      const divisor = reduced.reduce(gcd, 0n);
      matrix[i] = divisor > 1n ? reduced.map(value => value / divisor) : reduced;
    }
    pivots.push(col);
  }
  return pivots;
}

function validSpecies({ counts, charge = 0 } = {}) {
  return counts instanceof Map && counts.size > 0 &&
    [...counts].every(([element, count]) => typeof element === 'string' && Number.isSafeInteger(count) && count > 0) &&
    Number.isSafeInteger(charge);
}

export function solveReactionCoefficients(left, right, max = 99) {
  const species = [...left, ...right];
  if (!left.length || !right.length || !species.every(validSpecies)) return { kind: 'impossible' };
  if (!Number.isSafeInteger(max) || max < 1) return { kind: 'limit' };

  const elements = side => new Set(side.flatMap(({ counts }) => [...counts.keys()]));
  const leftElements = elements(left);
  const rightElements = elements(right);
  const allElements = [...new Set([...leftElements, ...rightElements])].sort();
  const missing = allElements.filter(element => !leftElements.has(element) || !rightElements.has(element));
  if (missing.length) return { kind: 'missing', elements: missing };

  // The balance matrix has one column per species, with an opposite sign for the products.
  const conservationRow = quantity => species.map((entry, i) =>
    BigInt(quantity(entry)) * (i < left.length ? 1n : -1n));
  const matrix = allElements.map(element => conservationRow(({ counts }) => counts.get(element) ?? 0));
  if (species.some(({ charge }) => charge)) matrix.push(conservationRow(({ charge = 0 }) => charge));

  if (species.length > matrix.length + 1) return { kind: 'ambiguous' };
  const pivots = pivotColumns(matrix, species.length);
  if (pivots.length === species.length) return { kind: 'impossible' };
  if (pivots.length !== species.length - 1) return { kind: 'ambiguous' };

  const free = species.findIndex((_, i) => !pivots.includes(i));
  const commonDenominator = pivots.reduce((multiple, col, row) => {
    const denominator = abs(matrix[row][col]);
    return multiple * (denominator / gcd(multiple, denominator));
  }, 1n);
  const values = species.map(() => 0n);
  values[free] = commonDenominator;
  pivots.forEach((col, row) => {
    values[col] = -matrix[row][free] * commonDenominator / matrix[row][col];
  });
  if (values.some(value => value <= 0n)) return { kind: 'impossible' };

  const divisor = values.reduce(gcd, 0n);
  const primitive = values.map(value => value / divisor);
  if (primitive.some(value => value > BigInt(max))) return { kind: 'limit' };
  return { kind: 'unique', counts: primitive.map(Number) };
}
