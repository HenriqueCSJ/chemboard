import { test, expect } from '@playwright/test';
import { currentPage, openOfflineBoard } from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);

async function calculator(page) {
  await page.getByRole('button', { name: 'Calculadora (C)', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Calculadora científica' });
  const key = name => panel.getByRole('button', { name, exact: true }).click();
  async function enter(...keys) {
    await key('AC');
    for (const token of keys) {
      if (token === ',') {
        // The keyboard comma is a decimal point. The argument separator is Shift + ).
        await key('SHIFT');
        await key(')');
      } else if (/^[0-9.()+*/^=-]+$/.test(token)) {
        await panel.focus();
        await page.keyboard.type(token);
      } else await key(token);
    }
  }
  return { enter, key, expression: panel.locator('#lexpr'), value: panel.locator('#lres'),
    send: panel.getByRole('button', { name: 'Levar para o quadro', exact: true }) };
}

test('calculator rejects extra arguments and unmatched closing parentheses before sending', async ({ page }) => {
  const { enter, expression, send, value } = await calculator(page);
  for (const keys of [
    ['sin', '30', ',', '90)'], ['ln', '1', ',', '5)'], ['log', '2', ',', '8', ',', '4)'],
    ['Pol', '1)'], ['√□', '9))'], ['1+2)'], ['Pol', '3', ',', '4))'],
  ]) {
    await enter(...keys);
    await send.click();
    await expect(expression).toHaveText('Syntax ERROR');
    await expect(send).toBeDisabled();
  }
  expect((await currentPage(page)).objects).toEqual([]);
  // A rejected Pol expression must not change the stored X coordinate.
  await enter('ALPHA', ')=');
  await expect(value).toHaveText('0');
});

test('calculator keeps base logarithms, coordinate pairs and natural fractions valid', async ({ page }) => {
  const { enter, value, send } = await calculator(page);
  await enter('log', '2', ',', '8)=');
  await expect(value).toHaveText('3');
  await send.click();
  expect((await currentPage(page)).objects[0].s).toBe('log(2,8) = 3');
  await enter('Pol', '3', ',', '4)=');
  await expect(value).toHaveText(/^r=5, θ=53/);
  await enter('ALPHA', ')=');
  await expect(value).toHaveText('5');
  await enter('SHIFT', 'Pol', '2', ',', '0)=');
  await expect(value).toHaveText('X=2, Y=0');
  await enter('ALPHA', 'S⇔D', '=');
  await expect(value).toHaveText('0');
  await enter('□⁄□', '1', '▼', '2=');
  await expect(value.locator('.frac span')).toHaveText(['1', '2']);
});

test('negative radicands use the same real domain for powers and indexed roots', async ({ page }) => {
  const { enter, expression, value, send } = await calculator(page);
  await enter('2.5', 'SHIFT', 'x^□', '-32)=');
  await expect(value).toHaveText('4');
  await send.click();
  expect((await currentPage(page)).objects[0].s).toBe('2.5ˣ√(−32) = 4');
  await enter('(-32)^2/5)=');
  await expect(value).toHaveText('4');
  await enter('3', 'SHIFT', 'x^□', '-27)=');
  await expect(value).toHaveText('−3');
  await enter('(-8)^-1/3)=');
  await expect(value).toHaveText(/^−0[.,]5$/);
  for (const index of ['2', '3.2', '3.0000000001', '0']) {
    await enter(index, 'SHIFT', 'x^□', '-32)=');
    await expect(expression).toHaveText('Math ERROR');
    await expect(send).toBeDisabled();
  }
});

test('Send to board closes exactly the groups accepted at end of input, including recalled expressions', async ({ page }) => {
  const { enter, key, send } = await calculator(page);
  for (const keys of [['log', '100='], ['√□', '9)'], ['2^3='], ['√□', '(', '7+', 'log', '100=']]) {
    await enter(...keys);
    await send.click();
  }
  await key('▲');
  await key('▲');
  await send.click();
  expect((await currentPage(page)).objects.map(o => o.s)).toEqual([
    'log(100) = 2', '√(9) = 3', '2^(3) = 8', '√((7+log(100))) = 3', '2^(3) = 8',
  ]);
});
