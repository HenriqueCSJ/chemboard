import {test, expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {MAX_BOARD_CUES, readBoardFile} from '../../src/board-file.mjs';
import {openOfflineBoard} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);

test('oversized combined ink boards save as reopenable parts with their own images', async ({page}) => {
  await page.evaluate(async () => {
    const image = document.createElement('canvas');
    image.width = image.height = 1;
    for (const part of ['a','b']) {
      const pages = Array.from({length:28}, (_,p) => ({
        id:part+p, name:part+p, view:{s:1,ox:0,oy:0},
        objects:Array.from({length:500}, (_,i) => ({
          id:'ink'+i, t:'ink', c:'#008844', w:2,
          pts:Array.from({length:32}, (_,j) => j%2 ? 100+i : 150+j)
        })),
      }));
      pages[0].objects.push({id:'pic', t:'img', x:20, y:20, w:40, h:40, asset:part});
      const assets = {[part]:{kind:'image', mime:'image/png', data:image.toDataURL()}};
      await window.lousaAnim.openBoardFile(JSON.stringify({doc:{v:1, cur:27, pages}, assets}),
        part === 'a' ? 'replace' : 'append');
    }
  });
  const original = await page.evaluate(() => window.lousaAnim.S.doc.pages.map(p => p.id));
  expect(original).toHaveLength(56);
  const downloads = [];
  page.on('download', file => downloads.push(file));
  await page.keyboard.press('Control+s');
  const dialog = page.getByRole('dialog', {name:'Salvar em partes'});
  await expect(dialog).toBeVisible();
  expect(downloads).toHaveLength(0);
  for (const [part, first] of [['a',0],['b',28]]) {
    const event = page.waitForEvent('download');
    await dialog.getByRole('button', {name:`Salvar páginas ${first+1}–${first+28}`}).click();
    const file = await event;
    const saved = readBoardFile(await readFile(await file.path(), 'utf8'));
    expect(saved.kind).toBe('board');
    expect(saved.doc.pages.map(p => p.id)).toEqual(original.slice(first, first+28));
    expect(saved.doc.pages[0].objects.at(-1).asset).toBe(part);
    expect(Object.keys(saved.assets)).toEqual([part]);
    expect(saved.doc.cur).toBeLessThan(28);
  }
  await expect(dialog).toHaveCount(0);
  expect(downloads).toHaveLength(2);
  expect(await page.evaluate(() => window.lousaAnim.S.doc.pages.map(p => p.id))).toEqual(original);
});

test('save identifies a page with too many cues without reporting a successful download', async ({page}) => {
  const downloads = [];
  page.on('download', file => downloads.push(file));
  await page.evaluate(step => { window.lousaAnim.page().scriptCues = [{at:[0,step]}]; }, MAX_BOARD_CUES);
  await page.keyboard.press('Control+s');
  await expect(page.locator('#toast')).toContainText('A página 1 tem passos demais');
  expect(downloads).toHaveLength(0);
});
