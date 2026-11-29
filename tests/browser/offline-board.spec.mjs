import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { copyFile, mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';

let standaloneDirectory, standaloneHtml;
test.beforeAll(async () => {
  standaloneDirectory = await mkdtemp(join(tmpdir(), 'chemboard-standalone-'));
  standaloneHtml = join(standaloneDirectory, 'ChemBoard.html');
  await copyFile(resolve('index.html'), standaloneHtml);
});
test.afterAll(async () => {
  if (standaloneHtml) await unlink(standaloneHtml);
  if (standaloneDirectory) await rmdir(standaloneDirectory);
});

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
  await page.goto(pathToFileURL(standaloneHtml).href);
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

async function openVisualSteps(page) {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem', { name: 'Passos…', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Passos' });
  await expect(panel).toBeVisible();
  return panel;
}

async function selectSolidFill(page) {
  await page.locator('[data-tool="shape"]').click();
  const solid = page.getByRole('button', { name: 'Sólido', exact: true });
  if (!(await solid.isVisible())) await page.getByRole('button', { name: 'Mais opções da ferramenta' }).click();
  await solid.click({ timeout: 5000 });
}

async function drawSolidRect(page, x, y) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 80, { steps: 8 });
  await page.mouse.up();
}

const canvasPixel = (page, x, y) => page.evaluate(({ x, y }) => {
  const cv = document.querySelector('#board');
  const scale = cv.width / innerWidth;
  return [...cv.getContext('2d').getImageData(x * scale, y * scale, 1, 1).data];
}, { x, y });

test('authors a show, motion and hide sequence visually and restores it from JSON', async ({ page }) => {
  await selectSolidFill(page);
  await drawSolidRect(page, 260, 300);
  await drawSolidRect(page, 600, 300);
  const initial = (await docState(page)).pages[0].objects;
  expect(initial).toHaveLength(2);
  const color = await canvasPixel(page, 305, 340);
  const background = await canvasPixel(page, 475, 340);
  expect(color).not.toEqual(background);

  const panel = await openVisualSteps(page);
  await page.mouse.click(305, 340);
  await panel.getByRole('button', { name: 'Aparecer', exact: true }).click();
  await page.keyboard.down('Shift');
  await page.mouse.click(645, 340);
  await page.keyboard.up('Shift');
  await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Passo da transformação' })).toHaveValue('2');
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await page.mouse.click(645, 340);
  await panel.getByRole('button', { name: 'Sumir', exact: true }).click();
  await expect(panel.getByRole('listitem')).toHaveText(['1 · Aparecer', '2 · Transformação', '3 · Sumir']);
  const authored = (await docState(page)).pages[0];
  expect(authored.script).toBeUndefined();
  expect(authored.motionLesson).toBeUndefined();
  expect(authored.objects[1].stMorph).toEqual({ from: initial[0].id });

  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await expect(panel).toBeHidden();
  const step = page.locator('#stepBar .sblab');
  await expect(step).toHaveText('0 / 3');
  await expect.poll(() => canvasPixel(page, 305, 340)).toEqual(background);
  await expect.poll(() => canvasPixel(page, 645, 340)).toEqual(background);
  await page.keyboard.press('PageDown');
  await expect(step).toHaveText('1 / 3');
  await expect.poll(() => canvasPixel(page, 305, 340)).toEqual(color);

  // Sample the canvas during the second click to verify actual geometric travel.
  await page.evaluate(bg => {
    const cv = document.querySelector('#board');
    const scale = cv.width / innerWidth;
    const context = cv.getContext('2d');
    window.visualStepsCrossedMiddle = new Promise(resolve => {
      const started = performance.now();
      function sample() {
        const middle = context.getImageData(475 * scale, 340 * scale, 1, 1).data;
        if (middle.some((value, index) => value !== bg[index])) return resolve(true);
        if (performance.now() - started > 2000) return resolve(false);
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  }, background);
  await page.keyboard.press('PageDown');
  await expect(step).toHaveText('2 / 3');
  expect(await page.evaluate(() => window.visualStepsCrossedMiddle)).toBe(true);
  await expect.poll(() => canvasPixel(page, 645, 340)).toEqual(color);
  await expect.poll(() => canvasPixel(page, 305, 340)).toEqual(background);
  await page.keyboard.press('PageDown');
  await expect(step).toHaveText('3 / 3');
  await expect.poll(() => canvasPixel(page, 645, 340)).toEqual(background);
  await page.keyboard.press('PageUp');
  await expect(step).toHaveText('2 / 3');
  await expect.poll(() => canvasPixel(page, 645, 340)).toEqual(color);
  await page.keyboard.press('Escape');

  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects).toEqual(authored.objects);
  await importBoard(page, saved);
  await page.getByRole('button', { name: 'Substituir o quadro atual', exact: true }).click();
  const reopened = await openVisualSteps(page);
  await expect(reopened.getByRole('listitem')).toHaveText(['1 · Aparecer', '2 · Transformação', '3 · Sumir']);
  await reopened.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await expect(step).toHaveText('0 / 3');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await expect(step).toHaveText('2 / 3');
  await expect.poll(() => canvasPixel(page, 645, 340)).toEqual(color);
});

test('reorders independent visual steps and undoes the new order', async ({ page }) => {
  await selectSolidFill(page);
  await drawSolidRect(page, 260, 300);
  await drawSolidRect(page, 600, 300);
  const panel = await openVisualSteps(page);
  for (const x of [305, 645]) {
    await page.mouse.click(x, 340);
    await panel.getByRole('button', { name: 'Aparecer', exact: true }).click();
  }
  await panel.getByRole('button', { name: 'Subir passo 2' }).click();
  const cues = async () => (await docState(page)).pages[0].objects.map(o => o.stIn);
  expect(await cues()).toEqual([[0, 2], [0, 1]]);
  await page.keyboard.press('Control+z');
  expect(await cues()).toEqual([[0, 1], [0, 2]]);
  await page.keyboard.press('Control+y');
  expect(await cues()).toEqual([[0, 2], [0, 1]]);
});

test('keeps existing scripted cues available to rehearse without offering visual edits', async ({ page }) => {
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const panel = await openVisualSteps(page);
  await expect(panel.getByText('Esta página tem um roteiro.', { exact: false })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Aparecer', exact: true })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' })).toBeEnabled();
});

test('authors a native reaction transition after revealing the starting objects', async ({ page }) => {
  // Minimal geometry to exercise the native atom mapping from an arrow selection.
  const fixture = boardFixture();
  const first = fixture.doc.pages[0];
  delete first.scriptCues;
  first.objects = [
    { id: 'before', t: 'atom', el: 'H', x: 290, y: 340, q: 0, e: [], fs: 36 },
    { id: 'arrow', t: 'shape', s: 'arrow', c: 'p2', w: 3, fill: 'none', x1: 400, y1: 340, x2: 530, y2: 340 },
    { id: 'after', t: 'atom', el: 'H', x: 650, y: 340, q: 0, e: [], fs: 36 },
  ];
  await importBoard(page, fixture);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const panel = await openVisualSteps(page);
  await page.mouse.click(290, 340);
  await panel.getByRole('button', { name: 'Aparecer', exact: true }).click();
  await page.mouse.click(460, 340);
  await panel.getByRole('button', { name: 'Transformar reação' }).click();
  const [before, , after] = (await docState(page)).pages[0].objects;
  expect(before.stIn).toEqual([0, 1]);
  expect(before.stDim).toEqual([0, 2]);
  expect(after.stIn).toEqual([0, 2]);
  expect(after.mf).toBeTruthy();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await expect(page.locator('#stepBar .sblab')).toHaveText('2 / 2');
  await page.keyboard.press('PageUp');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 2');
});

test('assigns the next step to the current camera stop', async ({ page }) => {
  const fixture = boardFixture();
  const first = fixture.doc.pages[0];
  delete first.scriptCues;
  first.objects = first.objects.slice(0, 1);
  first.stops = [[0, 0, 1100, 720], [200, 100, 800, 600]];
  await importBoard(page, fixture);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const panel = await openVisualSteps(page);
  const { view: { s, ox, oy } } = (await docState(page)).pages[0];
  await page.mouse.click(360 * s + ox, 280 * s + oy);
  await page.keyboard.press('PageDown');
  await expect(panel.getByText('Próxima ação no passo 1 (parada 1)')).toBeVisible();
  await panel.getByRole('button', { name: 'Aparecer', exact: true }).click();
  expect((await docState(page)).pages[0].objects[0].stIn).toEqual([1, 1]);

  // An exit before its already authored entrance would hide the object for every step.
  await page.keyboard.press('PageUp');
  await expect(panel.getByText('Próxima ação no passo 1 (vista da página inteira)')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Sumir' })).toBeDisabled();
});

test('shows the labels of a compiled scene in the Steps panel', async ({ page }) => {
  const fixture = boardFixture();
  const first = fixture.doc.pages[0];
  delete first.scriptCues;
  first.motionLesson = { kind: 'scene', cues: ['Início', 'Abertura', 'Conclusão'] };
  await importBoard(page, fixture);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const panel = await openVisualSteps(page);
  await expect(panel.getByRole('listitem')).toHaveText(['0 · Início', '1 · Aparecer, Abertura', '2 · Sumir, Conclusão']);
});
