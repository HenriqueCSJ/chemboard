import {test, expect} from '@playwright/test';
import {currentPage, importPages, openOfflineBoard, rect} from './stability-helpers.mjs';

test.use({hasTouch: true, viewport: {width: 1024, height: 768}});
test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

// Chromium assigns real pointer IDs and handles capture, including simultaneous pen + touch.
async function tablet(page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    finger: (type, id, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type, touchPoints: id == null ? [] : [{id, x, y}],
    }),
    pen: (type, x, y, force = 0.5) => cdp.send('Input.dispatchMouseEvent', {
      type: 'mouse' + type, pointerType: 'pen', button: 'left',
      buttons: type === 'Released' ? 0 : 1, x, y, force,
    }),
  };
}

async function writing(page) {
  await importPages(page, {});
  await page.locator('[data-tool="pen"]').click();
  await page.evaluate(() => {
    const {settings} = window.lousaAnim.S;
    settings.autoShape = false;
    settings.shapeDetection = 'off';
  });
  return tablet(page);
}

test('pinch uses the current finger position and hands off to a pan without leaving ink', async ({page}) => {
  const {finger} = await writing(page);
  await finger('Start', 1, 350, 300);
  await finger('Move', 1, 400, 300);
  await finger('Start', 2, 600, 300);
  await finger('Move', 2, 700, 300);
  // Chromium can acknowledge the touch command before it dispatches pointermove.
  await expect.poll(async () => (await currentPage(page)).view).toEqual({s: 1.5, ox: -200, oy: -150});

  await finger('End', 2, 700, 300);
  await finger('Move', 1, 440, 320);
  await finger('End');
  expect(await currentPage(page)).toMatchObject({objects: [], view: {s: 1.5, ox: -160, oy: -130}});
});

test('replacing a finger rebases the pinch and cancelling it leaves the pen tool ready', async ({page}) => {
  const {finger} = await writing(page);
  await finger('Start', 1, 300, 300);
  await finger('Start', 2, 500, 300);
  await finger('Start', 3, 700, 300);
  await finger('End', 2, 500, 300);
  await finger('Move', 3, 800, 300);
  await finger('Cancel');
  expect((await currentPage(page)).view).toEqual({s: 1.25, ox: -75, oy: -75});
  await page.touchscreen.tap(400, 300);
  expect((await currentPage(page)).objects).toMatchObject([{t: 'ink', pts: [380, 300]}]);
});

test('a resting hand cannot steal the pen and automatic pan respects the one-finger preference', async ({page}) => {
  const {finger, pen} = await writing(page);
  await finger('Start', 1, 340, 400);
  await pen('Pressed', 400, 300);
  await finger('Start', 2, 550, 400);
  await finger('Move', 2, 660, 400);
  await pen('Moved', 460, 300);
  await pen('Released', 500, 300);
  await finger('Move', 1, 410, 400);
  await finger('End', 2, 660, 400);
  await finger('End');
  expect(await currentPage(page)).toMatchObject({
    objects: [{t: 'ink', pts: [400, 300, 460, 300, 500, 300]}], view: {s: 1, ox: 0, oy: 0},
  });
  await finger('Start', 3, 400, 320);
  await finger('Move', 3, 435, 345);
  await finger('End');
  expect((await currentPage(page)).view).toEqual({s: 1, ox: 35, oy: 25});
  await page.evaluate(() => { window.lousaAnim.S.settings.ui.touch = 'draw'; });
  await page.touchscreen.tap(435, 345);
  expect((await currentPage(page)).objects).toMatchObject([{t: 'ink'}, {t: 'ink', pts: [400, 320]}]);
  await page.keyboard.press('Control+z');
  expect((await currentPage(page)).objects).toHaveLength(1);
});

test('the pen previews on contact and keeps intermediate pressure samples without duplicate points', async ({page}) => {
  const {pen} = await writing(page);
  await page.evaluate(() => {
    window.lousaAnim.S.settings.tools.pen.smooth = false;
    document.querySelector('#board').addEventListener('pointermove', e => {
      Object.defineProperty(e, 'getCoalescedEvents', {value: () => [
        {pointerType: 'pen', clientX: 420, clientY: 325, pressure: 0.4},
        {pointerType: 'pen', clientX: 460, clientY: 300, pressure: 0.8},
      ]});
    }, {capture: true, once: true});
  });
  await pen('Pressed', 400, 300, 0.2);
  expect(await page.evaluate(() => window.lousaAnim.S.preview?.pts)).toEqual([[400, 300]]);
  await pen('Moved', 460, 300, 0.8);
  await pen('Released', 490, 300);
  expect((await currentPage(page)).objects).toMatchObject([
    {t: 'ink', pts: [400, 300, 420, 325, 460, 300, 490, 300], pr: [0.2, 0.4, 0.8, 0.8]},
  ]);
});

for (const tool of ['select', 'eraser']) {
  test('starting a pinch over an object cancels ' + tool + ' and preserves redo', async ({page}) => {
    await importPages(page, {objects: [rect('base')]});
    await page.locator('[data-tool="pen"]').click();
    await page.touchscreen.tap(500, 400);
    await page.keyboard.press('Control+z');
    const before = (await currentPage(page)).objects;
    expect(before.map(o => o.id)).toEqual(['base']);
    await page.locator('[data-tool="' + tool + '"]').click();
    const {finger} = await tablet(page);
    await finger('Start', 1, 340, 300);
    await finger('Move', 1, 365, 300);
    await expect.poll(async () => (await currentPage(page)).objects).not.toEqual(before);
    await finger('Start', 2, 600, 300);
    await finger('Move', 2, 720, 300);
    await finger('End', 2, 720, 300);
    await finger('End');
    expect((await currentPage(page)).objects).toEqual(before);
    await page.keyboard.press('Control+y');
    expect((await currentPage(page)).objects.map(o => o.t)).toEqual(['shape', 'ink']);
  });
}

test('palm contact and pinch leave rehearsal running and annotations temporary', async ({page}) => {
  await importPages(page, {objects: [rect('base', 300, {stIn: [0, 1]})]});
  const before = (await currentPage(page)).objects;
  await page.keyboard.press('PageDown');
  const step = page.locator('#stepBar .sblab');
  await expect(step).toHaveText('0 / 1');
  await page.keyboard.press('p');
  const {finger, pen} = await tablet(page);
  await pen('Pressed', 450, 300);
  await finger('Start', 1, 300, 440);
  await pen('Moved', 500, 350);
  await pen('Released', 512, 380);
  await finger('End');
  const clear = page.locator('#stepBar [title*="Limpar as anotações"]');
  await expect(clear).toBeEnabled();
  await finger('Start', 1, 350, 300);
  await finger('Start', 2, 550, 300);
  await finger('Move', 2, 600, 300);
  await finger('Cancel');
  await expect(step).toHaveText('0 / 1');
  await page.keyboard.press('Control+z');
  await expect(clear).toBeDisabled();
  expect((await currentPage(page)).objects).toEqual(before);
});

test('smoothing the live tail gives the same curve as the saved pressure stroke', async ({page}) => {
  const {pen} = await writing(page);
  await page.evaluate(() => { window.lousaAnim.S.settings.tools.pen.smooth = true; });
  await pen('Pressed', 300, 300, 0.2);
  for (let i = 1; i <= 24; i++) {
    await pen('Moved', 300 + 12 * i, 300 + (i % 3) * 10, 0.75);
    if (i % 6 === 0) {
      await page.waitForFunction(x => window.lousaAnim.S.preview?.flat?.at(-2) === x, 300 + 12 * i);
    }
  }
  const points = await page.evaluate(() => window.lousaAnim.S.preview.flat.map(x => +x.toFixed(1)));
  await pen('Released', 588, 300);
  const [stroke] = (await currentPage(page)).objects;
  expect(stroke.pts).toEqual(points);
  expect(stroke.pr).toHaveLength(points.length / 2);
});

test('the text tool opens the keyboard target for a tap and leaves a pinch alone', async ({page}) => {
  await importPages(page, {});
  await page.locator('[data-tool="text"]').tap();
  const {finger} = await tablet(page);
  await finger('Start', 1, 360, 300);
  await finger('Start', 2, 600, 300);
  await finger('Move', 2, 660, 300);
  await finger('End');
  await expect(page.locator('textarea.textedit')).toHaveCount(0);
  expect((await currentPage(page)).view.s).toBe(1.25);
  await page.touchscreen.tap(460, 400);
  await expect(page.locator('textarea.textedit')).toBeFocused();
});

test('a completed one-finger move and erase each undo as one edit', async ({page}) => {
  await importPages(page, {objects: [rect('base')]});
  const {finger} = await tablet(page);
  const before = (await currentPage(page)).objects;
  await finger('Start', 1, 360, 300);
  await finger('Move', 1, 410, 300);
  await finger('Move', 1, 460, 300);
  await finger('End');
  const moved = (await currentPage(page)).objects;
  expect(moved).not.toEqual(before);
  await page.locator('[data-tool="eraser"]').click();
  await page.touchscreen.tap(460, 300);
  expect((await currentPage(page)).objects).toEqual([]);
  await page.keyboard.press('Control+z');
  expect((await currentPage(page)).objects).toEqual(moved);
  await page.keyboard.press('Control+z');
  expect((await currentPage(page)).objects).toEqual(before);
});

test('Present accepts touch controls, pinch and pen without changing the saved page', async ({page}) => {
  await importPages(page, {objects: [rect('base')]}, {});
  const before = await currentPage(page);
  const {finger, pen} = await tablet(page);
  await page.locator('#presentBtn').tap();
  const position = page.locator('#classPosition');
  await expect(position).toHaveText('Página 1 / 2');
  await finger('Start', 1, 350, 300);
  await finger('Start', 2, 550, 300);
  await finger('Move', 2, 600, 300);
  await finger('Cancel');
  await page.locator('#classBar [data-action="pen"]').tap();
  await pen('Pressed', 420, 320);
  await finger('Start', 1, 380, 450);
  await pen('Moved', 510, 325);
  await pen('Released', 540, 330);
  await finger('End');
  const clear = page.locator('#classBar [data-action="erase"]');
  await expect(clear).toBeEnabled();
  await expect(position).toHaveText('Página 1 / 2');
  await pen('Pressed', 420, 400);
  await pen('Moved', 480, 425);
  await page.keyboard.press('PageDown');
  await pen('Released', 520, 440);
  await expect(position).toHaveText('Página 2 / 2');
  await expect(clear).toBeDisabled();
  await page.locator('#classBar [data-action="exit"]').tap();
  expect(await currentPage(page)).toEqual(before);
});

test('a reload while the finger is still down recovers the last committed edit', async ({page}) => {
  await importPages(page, {objects:[rect('saved')]});
  const before = (await currentPage(page)).objects;
  const {finger} = await tablet(page);
  await finger('Start', 1, 340, 300);
  await finger('Move', 1, 415, 300);
  await expect.poll(async () => (await currentPage(page)).objects).not.toEqual(before);
  await page.reload();
  await expect(page.locator('#board')).toBeVisible();
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  expect((await currentPage(page)).objects).toEqual(before);
});
