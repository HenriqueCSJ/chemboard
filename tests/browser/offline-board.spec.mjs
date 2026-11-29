import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

const appURL = pathToFileURL(resolve('index.html')).href;

// Synthetic geometry keeps this suite about editor behavior, with no scientific
// interpretation or external assets required. All imports use the actual file UI.
function boardFixture() {
  return {
    app: 'lousa-quimica', v: 2,
    doc: {
      v: 1, cur: 0,
      pages: [
        {
          id: 'browser-page-1', name: 'Offline cues',
          view: { s: 1, ox: 0, oy: 0 },
          scriptCues: [
            { at: [0, 0], label: 'Start' },
            { at: [0, 1], label: 'Enter' },
            { at: [0, 2], label: 'Exit' },
          ],
          objects: [
            { id: 'always', t: 'shape', s: 'rect', x1: 300, y1: 220,
              x2: 420, y2: 340, c: '#008844', w: 3, fill: 'solid' },
            { id: 'cue-shape', t: 'shape', s: 'rect', x1: 520, y1: 220,
              x2: 640, y2: 340, c: '#ee2233', w: 3, fill: 'solid',
              stIn: [0, 1], stOut: [0, 2] },
          ],
        },
        {
          id: 'browser-page-2', name: 'Second page',
          view: { s: 1, ox: 0, oy: 0 },
          objects: [{ id: 'second', t: 'shape', s: 'ellipse', x1: 300,
            y1: 220, x2: 420, y2: 340, c: '#3355cc', w: 3, fill: 'solid' }],
        },
      ],
    },
    assets: {},
  };
}

async function importBoard(page, data = boardFixture()) {
  await page.locator('#openInput').setInputFiles({
    name: 'offline-fixture.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
}

const docState = page => page.evaluate(() => JSON.parse(window.lousaAnim.saveJSON()));

async function saveBoard(page) {
  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^quadro-\d{8}\.json$/);
  const failure = await download.failure();
  expect(failure).toBeNull();
  return JSON.parse(await readFile(await download.path(), 'utf8'));
}

test.beforeEach(async ({ page, context }) => {
  // A file: navigation is the browser equivalent of opening index.html by
  // double click. Offline mode and explicit blocking enforce no server/CDN.
  await context.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
  await page.goto(appURL);
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const welcome = page.locator('.welcome-modal');
  if (await welcome.count()) {
    await welcome.getByRole('button', { name: 'Português (Brasil)', exact: true }).click();
    await welcome.getByRole('button', { name: 'Começar com o quadro vazio' }).click();
  }
  await expect(page.locator('#board')).toBeVisible();
});

test('opens locally offline, imports and exports a board through the browser UI', async ({ page }) => {
  expect(page.url()).toMatch(/^file:\/\//);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  expect((await docState(page)).pages[0].objects).toEqual(boardFixture().doc.pages[0].objects);

  const saved = await saveBoard(page);
  expect(saved.app).toBe('lousa-quimica');
  expect(saved.v).toBe(2);
  expect(saved.doc).toEqual(await docState(page));
  expect(saved.assets).toEqual({});

  // Exercise re-import of the downloaded content, and the explicit replace UI.
  await importBoard(page, saved);
  await page.getByRole('button', { name: 'Substituir o quadro atual', exact: true }).click();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  expect((await docState(page)).pages).toEqual(saved.doc.pages);
});

test('draws a pen stroke and reverses it with real undo and redo controls', async ({ page }) => {
  await page.locator('[data-tool="pen"]').click();
  const before = await docState(page);
  await page.mouse.move(350, 300);
  await page.mouse.down();
  await page.mouse.move(380, 330, { steps: 6 });
  await page.mouse.move(420, 305, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(1);
  const drawn = (await docState(page)).pages[0].objects;
  expect(drawn[0].t).toBe('ink');
  expect(drawn[0].pts.length).toBeGreaterThan(4);
  await page.locator('#b-undo').click();
  expect((await docState(page)).pages[0].objects).toEqual(before.pages[0].objects);
  await page.keyboard.press('Control+y');
  expect((await docState(page)).pages[0].objects).toEqual(drawn);
  await page.keyboard.press('Control+z');
  expect((await docState(page)).pages[0].objects).toEqual(before.pages[0].objects);
});

test('navigates pages, appends imported pages and rejects malformed input without replacing content', async ({ page }) => {
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.locator('#pgNext').click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  expect((await docState(page)).pages[(await docState(page)).cur].name).toBe('Second page');
  await page.locator('#pgPrev').click();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await importBoard(page);
  await page.getByRole('button', { name: 'Adicionar ao quadro atual', exact: true }).click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 4');
  const appended = await docState(page);
  expect(new Set(appended.pages.map(pg => pg.id)).size).toBe(4);
  const beforeInvalid = await docState(page);
  await importBoard(page, { doc: { pages: [{ objects: 'invalid' }] } });
  await expect(page.locator('#toast')).toContainText('Arquivo de quadro inválido');
  expect(await docState(page)).toEqual(beforeInvalid);
});

test('plays cues forward and backward without changing authored objects', async ({ page }) => {
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const authored = (await docState(page)).pages[0].objects;
  await page.locator('#stepBar .sbstart').click();
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 2');
  const cuePixel = () => page.evaluate(() => {
    const cv = document.querySelector('#board');
    const scale = cv.width / innerWidth;
    return [...cv.getContext('2d').getImageData(580 * scale, 280 * scale, 1, 1).data];
  });
  await expect.poll(cuePixel).not.toEqual([238, 34, 51, 255]);
  const hiddenPixel = await cuePixel();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 2');
  await expect.poll(cuePixel).toEqual([238, 34, 51, 255]);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#stepBar .sblab')).toHaveText('2 / 2');
  await expect.poll(cuePixel).toEqual(hiddenPixel);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 2');
  await expect.poll(cuePixel).toEqual([238, 34, 51, 255]);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 2');
  await expect.poll(cuePixel).toEqual(hiddenPixel);
  expect((await docState(page)).pages[0].objects).toEqual(authored);
  await page.keyboard.press('Escape');
  await expect(page.locator('#stepBar .sbstart')).toBeVisible();
  await expect.poll(cuePixel).toEqual([238, 34, 51, 255]);
  expect((await docState(page)).pages[0].objects).toEqual(authored);
});
