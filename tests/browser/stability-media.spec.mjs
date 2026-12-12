import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openOfflineBoard } from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);

async function openImages(page, assets, names) {
  const objects = names.map((asset, i) => ({
    id: 'image-' + i, t: 'img', asset, x: 250 + i * 200, y: 250, w: 100, h: 100,
  }));
  const doc = { v: 1, cur: 0, pages: [{
    id: 'images', name: 'Images', view: { s: 1, ox: 0, oy: 0 }, objects,
  }] };
  await page.locator('#openInput').setInputFiles({
    name: 'images.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'lousa-quimica', v: 2, doc, assets })),
  });
  await expect.poll(() => imageNames(page)).toEqual(names);
}

const imageNames = page => page.evaluate(() => window.lousaAnim?.S.doc?.pages[0].objects.map(o => o.asset));

async function storedMedia(page) {
  return page.evaluate(async () => {
    const read = request => new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const db = await read(indexedDB.open('lousa-quimica'));
    const store = db.transaction('kv').objectStore('kv');
    const [doc, keys] = await Promise.all([read(store.get('doc')), read(store.getAllKeys())]);
    db.close();
    return { images: doc && JSON.parse(doc).pages[0].objects.map(o => o.asset),
      keys: keys.filter(key => key.startsWith('asset:')) };
  });
}

test('startup cleanup keeps an erased image recoverable through Undo, reload and JSON export', async ({ page }) => {
  const png = { kind: 'image', mime: 'image/png', data: 'data:image/png;base64,' + (await readFile('favicon.png')).toString('base64') };
  await page.clock.install();
  await openImages(page, { icon: png, unused: png }, ['icon', 'unused']);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.keyboard.press('e');
  await page.mouse.click(500, 300);
  await page.clock.fastForward(1000);
  await expect.poll(() => storedMedia(page)).toEqual({ images: ['icon'], keys: ['asset:icon', 'asset:unused'] });

  await page.reload();
  await expect.poll(() => imageNames(page)).toEqual(['icon']);
  await page.keyboard.press('e');
  await page.mouse.click(300, 300);
  await expect.poll(() => imageNames(page)).toEqual([]);
  // Cross the scheduled four-second cleanup with the icon held only in Undo.
  await page.clock.fastForward(4600);
  await expect.poll(() => storedMedia(page)).toEqual({ images: [], keys: ['asset:icon'] });
  await page.keyboard.press('Control+z');
  await page.clock.fastForward(1000);
  await expect.poll(() => storedMedia(page)).toEqual({ images: ['icon'], keys: ['asset:icon'] });
  await page.reload();
  await expect.poll(() => imageNames(page)).toEqual(['icon']);
  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const download = await downloadPromise;
  const saved = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(saved.assets.icon).toEqual(png);
});

test('saving a board with missing image data warns instead of downloading a broken file', async ({ page }) => {
  await openImages(page, {}, ['missing']);
  const downloads = [];
  page.on('download', file => downloads.push(file.suggestedFilename()));
  await page.keyboard.press('Control+s');
  await expect(page.locator('#toast')).toContainText('Faltam arquivos de mídia');
  expect(downloads).toEqual([]);
  expect(await imageNames(page)).toEqual(['missing']);
});
