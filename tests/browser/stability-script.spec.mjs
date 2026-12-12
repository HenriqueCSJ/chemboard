import {test, expect} from '@playwright/test';
import {openOfflineBoard, currentPage, importPages, rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

async function applyScript(page, source) {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Roteiro da página…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Roteiro da página',exact:true});
  if (source) await dialog.getByRole('textbox',{name:'Roteiro da página',exact:true}).fill(source);
  await dialog.getByRole('button',{name:'Aplicar',exact:true}).click();
  await expect(dialog).toHaveCount(0);
}

test('manual duplicates survive page script reapplication with independent names, IDs and morph targets', async ({page}) => {
  await applyScript(page, [
    'frame 1200 700',
    'rect seed from 200 220 to 350 370 color blue',
    'rect marker from 600 220 to 850 370 color red',
    'step "first"', 'appear seed',
    'step "second"', 'transform seed into marker',
  ].join('\n'));
  const original = (await currentPage(page)).objects;
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+d');
  const copies = (await currentPage(page)).objects.slice(original.length);
  expect(copies).toHaveLength(2);
  await applyScript(page);
  const reapplied = (await currentPage(page)).objects;
  expect(reapplied).toHaveLength(4);
  for (const obj of [...original,...copies]) expect(reapplied).toContainEqual(obj);
  expect(new Set(reapplied.map(o => o.nm)).size).toBe(4);
  expect(copies[1].fxIn.from).toBe(copies[0].nm);
  for (const copy of copies) {
    for (const key of ['sc','scMember','scAuthored','scOwned']) expect(copy).not.toHaveProperty(key);
  }
});

test('copying a named group preserves its internal bonds and avoids existing group names', async ({page}) => {
  const atom = (id,x) => ({id,t:'atom',x,y:300,el:'H',q:0,e:[],fs:36});
  const group = [atom('a',270),atom('b',340),{id:'ab',t:'bond',a:'a',b:'b',o:1,k:'cov'}]
    .map(o => ({...o, nm:'pairA', sc:1, scMember:o.id, scOwned:{}}));
  await importPages(page,{objects:[...group,rect('keep',650,{nm:'pairA_copy'})]});
  await page.evaluate(() => window.lousaAnim.call('select',{ids:['a','b']}));
  await page.keyboard.press('Control+d');
  const copies = (await currentPage(page)).objects.slice(4);
  expect(copies).toHaveLength(3);
  expect(new Set(copies.map(o=>o.nm)).size).toBe(1);
  expect(copies[0].nm).toBeTruthy();
  expect(['pairA','pairA_copy']).not.toContain(copies[0].nm);
  expect(copies.every(o=>!o.sc && !o.scOwned && !o.scMember)).toBe(true);
  expect(copies[2]).toMatchObject({a:copies[0].id,b:copies[1].id});
});

test('bad hex colors reject the whole script and API edit, including fill and border animations', async ({page}) => {
  await importPages(page,{objects:[rect('keep')]});
  const before = (await currentPage(page)).objects;
  const call = (name,args) => page.evaluate(async ({name,args}) => {
    try { await window.lousaAnim.call(name,args); return null; }
    catch (error) { return error.message; }
  },{name,args});
  const sample = 'rect sample from 200 220 to 350 370 filled color #aBc bordercolor #4567 fillcolor #12345678';
  for (const [prop,color] of [['bordercolor','#12345'],['fillcolor','#1234567']]) {
    const script = [sample,'step "change"',prop+' sample '+color].join('\n');
    expect(await call('set_page_script',{script})).toMatch(/^line 3:/);
    expect(await call('set_color',{ids:['keep'],color})).toContain('unknown color');
    expect((await currentPage(page)).objects).toEqual(before);
  }
  expect(await call('set_page_script',{script:sample})).toBeNull();
  expect((await currentPage(page)).objects.find(o=>o.nm==='sample')).toMatchObject({bc:'#4567',fc:'#12345678'});
});
