const abs = value => value < 0n ? -value : value;

function gcd(a, b) {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function pivotAt(matrix, row, col) {
  // Keep every basic coefficient positive. Eliminate with integer row operations
  // so the same pivot is usable for rank, signs and the final coefficient ratio.
  if (matrix[row][col] < 0n) matrix[row] = matrix[row].map(value => -value);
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
}

function pivotColumns(matrix, columnCount) {
  const pivots = [];
  for (let col = 0; col < columnCount && pivots.length < matrix.length; col++) {
    const row = pivots.length;
    const next = matrix.findIndex((values, i) => i >= row && values[col] !== 0n);
    if (next < 0) continue;

    [matrix[row], matrix[next]] = [matrix[next], matrix[row]];
    pivotAt(matrix, row, col);
    pivots.push(col);
  }
  return pivots;
}

// Ax = 0 has a strictly positive solution iff we can scale it to x >= 1.
// Set x = 1 + y. In each reduced row the RHS for y is minus its row sum.
// Dual simplex with a zero objective uses the lowest-index eligible variables
// (Bland's rule). Once all RHSs are nonnegative, y >= 0 is feasible. With at
// least two free variables a positive point admits multiple positive ratios.
function positiveBalanceKind(matrix, pivots, budget) {
  for (;;) {
    let row = -1;
    for (let i = 0; i < pivots.length; i++) {
      if (row >= 0 && pivots[i] > pivots[row]) continue;
      if (matrix[i].reduce((sum, value) => sum + value, 0n) > 0n) row = i;
    }
    if (row < 0) return 'ambiguous';
    const entering = matrix[row].findIndex(value => value < 0n);
    if (entering < 0) return 'impossible';
    if (budget-- <= 0) return 'undetermined';
    pivotAt(matrix, row, entering);
    pivots[row] = entering;
  }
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

  // Budget the additional feasibility check in matrix entries visited.
  const pivotBudget = Math.floor(1_000_000 / (matrix.length * species.length));
  if (species.length > matrix.length + 1 && pivotBudget < matrix.length) return { kind: 'undetermined' };
  const pivots = pivotColumns(matrix, species.length);
  if (pivots.length === species.length) return { kind: 'impossible' };
  if (pivots.length !== species.length - 1) {
    return { kind: positiveBalanceKind(matrix, pivots, pivotBudget - pivots.length) };
  }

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
