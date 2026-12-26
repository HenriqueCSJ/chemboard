import {expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';

const {version} = JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8'));
const html = process.env.CHEMBOARD_TEST_PACKAGE === '1' ? `dist/ChemBoard-v${version}.html` : 'index.html';

export async function openOfflineBoard({page, context}) {
  await context.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
  await page.goto(pathToFileURL(resolve(html)).href);
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const welcome = page.locator('.welcome-modal');
  if (await welcome.count()) {
    await welcome.getByRole('button', {name: 'Português (Brasil)', exact: true}).click();
    await welcome.getByRole('button', {name: 'Começar com o quadro vazio'}).click();
  }
  await expect(page.locator('#board')).toBeVisible();
}

export const currentPage = page => page.evaluate(() => {
  const doc = JSON.parse(window.lousaAnim.saveJSON());
  return doc.pages[doc.cur];
});

export function rect(id, x = 300, extra = {}) {
  return {id, t:'shape', s:'rect', x1:x, y1:240, x2:x+120, y2:350, w:3, c:'#008844', fill:'solid', ...extra};
}

export async function importPages(page, ...pages) {
  const doc = {v:1, cur:0, pages:pages.map((data,i) => ({
    id:'fixture-'+i, name:'Page '+(i+1), view:{s:1,ox:0,oy:0}, objects:[], ...data,
  }))};
  await page.locator('#openInput').setInputFiles({
    name:'stability.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({app:'lousa-quimica', v:2, doc, assets:{}})),
  });
  await expect.poll(async () => (await currentPage(page)).id).toBe(doc.pages[0].id);
  await page.locator('[data-tool="select"]').click();
}
