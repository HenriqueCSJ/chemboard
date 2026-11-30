const placeholder = '<span class="calc-in-placeholder" aria-hidden="true">□</span>';
const groupStart = token => typeof token === 'string' && token.endsWith('(');
const digit = token => /^[0-9]$/.test(token || '');
const signed = token => ['neg', '-', '+'].includes(token);
const postfix = new Set(['sq', 'cube', 'inv', '!', '%']);
const structured = new Set(['frac(', '^(', 'sqrt(', 'cbrt(']);

function scanGroups(tokens) {
  const groups = new Map(), open = [];
  tokens.forEach((token, index) => {
    if (groupStart(token)) {
      const group = { open: index, separator: -1, close: -1 };
      groups.set(index, group);
      open.push(group);
    } else if (token === ')') {
      const group = open.pop();
      if (group) group.close = index;
    } else if (token === ',') {
      const group = open.at(-1);
      if (group && group.separator === -1) group.separator = index;
    }
  });
  return groups;
}

export function calculatorFractionRanges(tokens) {
  return [...scanGroups(tokens).values()].filter(({ open }) => tokens[open] === 'frac(');
}

function numberEnd(tokens, start, end) {
  let next = start;
  while (next < end && (digit(tokens[next]) || tokens[next] === '.')) next++;
  if (next < end && tokens[next] === 'E') {
    next++;
    if (next < end && signed(tokens[next])) next++;
    const exponent = next;
    while (next < end && digit(tokens[next])) next++;
    if (next === exponent) return -1;
  }
  return next > start ? next : -1;
}

// Legacy linear fractions can be shown naturally when their operands can be read
// without making structural assumptions about an unfinished expression.
function operandEnd(tokens, groups, start, end, allowSign = false) {
  let next = start;
  if (allowSign) while (next < end && signed(tokens[next])) next++;
  if (next >= end) return -1;
  const group = groups.get(next);
  if (group) {
    if (['^(', 'xroot('].includes(tokens[next]) || group.close < 0 || group.close >= end) return -1;
    next = group.close + 1;
  } else if (['pi', 'e', 'Ans', 'Ran#'].includes(tokens[next]) || /^v[A-FXYM]$/.test(tokens[next])) {
    next++;
  } else {
    next = numberEnd(tokens, next, end);
    if (next < 0) return -1;
  }
  while (next < end) {
    if (postfix.has(tokens[next])) {
      next++;
    } else if (['^(', 'xroot('].includes(tokens[next])) {
      const tail = groups.get(next);
      if (!tail || tail.close < 0 || tail.close >= end) return -1;
      next = tail.close + 1;
    } else {
      break;
    }
  }
  return next;
}

function fraction(numerator, denominator) {
  return '<span class="calc-in-fraction"><span>' + numerator + '</span><span>' +
    denominator + '</span></span>';
}

export function naturalCalculatorExpression(tokens, cursor, renderLinear) {
  const groups = scanGroups(tokens), hasInfix = tokens.includes('frac');

  function linear(start, end, includeEnd) {
    const here = cursor >= start && (cursor < end || includeEnd && cursor === end);
    return renderLinear(tokens.slice(start, end), here ? cursor - start : -1);
  }

  function field(start, end, includeEnd = true) {
    const html = sequence(start, end, includeEnd);
    return start === end ? html + placeholder : html;
  }

  function sequence(start, end, includeEnd = true) {
    let html = '', pending = start;
    for (let index = start; index < end;) {
      const token = tokens[index];
      const numeratorEnd = hasInfix ? operandEnd(tokens, groups, index, end) : -1;
      const denominators = [];
      let next = numeratorEnd;
      while (next >= 0 && next < end && tokens[next] === 'frac') {
        const denominatorStart = next + 1;
        const denominatorEnd = operandEnd(tokens, groups, denominatorStart, end, true);
        if (denominatorEnd < 0) break;
        denominators.push([denominatorStart, denominatorEnd]);
        next = denominatorEnd;
      }
      if (denominators.length) {
        html += linear(pending, index, false);
        let part = field(index, numeratorEnd);
        denominators.forEach(([from, to], i) => {
          part = fraction(part, field(from, to, i + 1 < denominators.length));
        });
        html += part;
        pending = index = next;
        continue;
      }
      if (!structured.has(token)) {
        index++;
        continue;
      }
      const group = groups.get(index);
      const closed = group.close >= 0 && group.close < end;
      const innerEnd = closed ? group.close : end;
      const tail = closed || includeEnd;
      html += linear(pending, index, true);
      if (token === 'frac(') {
        const separator = group.separator;
        const divided = separator >= 0 && separator < innerEnd;
        html += fraction(
          field(index + 1, divided ? separator : innerEnd, divided || tail),
          divided ? field(separator + 1, innerEnd, tail) : placeholder,
        );
      } else {
        const body = field(index + 1, innerEnd, tail);
        if (token === '^(') html += '<sup class="calc-in-power">' + body + '</sup>';
        else {
          const symbol = token === 'cbrt(' ? '∛' : '√';
          html += '<span class="calc-in-radical"><span class="calc-in-radical-sign">' + symbol +
            '</span><span class="calc-in-radicand">' + body + '</span></span>';
        }
      }
      if (!closed) return html;
      pending = index = innerEnd + 1;
    }
    return html + linear(pending, end, includeEnd);
  }

  return sequence(0, tokens.length);
}


export function exactCalculatorResult(tokens) {
  const source = tokens.map(token => token === 'neg' ? '-' : token).join('');
  const pi = /^([+-]?)(?:(\d+)\*?)?pi(?:\/(\d+))?$/.exec(source);
  const root = /^([+-]?)(?:(\d+)\*?)?sqrt\((\d+)(?:\)(?:\/(\d+))?)?$/.exec(source);
  if (!pi && !root) return null;

  const [, signText, explicitMultiplier] = pi || root;
  let multiplier = Number(explicitMultiplier ?? 1);
  let denominator = Number((pi ? pi[3] : root[4]) ?? 1);
  if (!Number.isSafeInteger(multiplier) || !Number.isSafeInteger(denominator) || !multiplier || !denominator) return null;
  let radicand = root ? Number(root[3]) : null;
  if (root) {
    if (!Number.isSafeInteger(radicand) || radicand < 2 || radicand > 1e8) return null;
    for (let divisor = Math.floor(Math.sqrt(radicand)); divisor >= 2; divisor--) {
      if (radicand % (divisor * divisor) !== 0) continue;
      multiplier *= divisor;
      radicand /= divisor * divisor;
      break;
    }
    if (radicand === 1 || !Number.isSafeInteger(multiplier)) return null;
  }
  let a = multiplier, b = denominator;
  while (b) [a, b] = [b, a % b];
  multiplier /= a;
  denominator /= a;
  const prefix = multiplier === 1 ? '' : String(multiplier);
  const numerator = prefix + (pi ? 'π' : '√' + radicand);
  if (numerator.length + String(denominator).length > 16) return null;
  return {sign: signText === '-' ? '−' : '', numerator, denominator, prefix, radicand};
}
