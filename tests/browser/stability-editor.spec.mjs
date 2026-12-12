import {test, expect} from '@playwright/test';
import {openOfflineBoard, currentPage, importPages, rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

const objects = async page => (await currentPage(page)).objects;
async function toolbarAction(page, title) {
  const button = page.getByTitle(title, {exact:true});
  if (!await button.isVisible()) await page.locator('#optbar .strip-more').click();
  await button.click();
}

const historySize = page => page.evaluate(() => {
  const {S, page} = window.lousaAnim;
  return S.undo[page().id]?.length ?? 0;
});

test('deleting two pen strokes restores both before undoing an earlier edit', async ({page}) => {
  await page.keyboard.press('p');
  for (const y of [300,450]) {
    await page.mouse.move(380,y);
    await page.mouse.down();
    await page.mouse.move(460,y+40,{steps:6});
    await page.mouse.up();
  }
  const before = await objects(page);
  expect(before).toHaveLength(2);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  expect(await objects(page)).toHaveLength(0);
  await page.keyboard.press('Control+z');
  expect(await objects(page)).toEqual(before);
  await page.keyboard.press('Control+z');
  expect(await objects(page)).toEqual(before.slice(0,1));
});

for (const command of ['Backspace','Control+x','toolbar','context menu','delete_objects']) {
  test(command+' removes an imported object in one undoable edit', async ({page}) => {
    await importPages(page, {objects:[rect('one')]});
    const before = await objects(page);
    if (command === 'context menu') {
      await page.mouse.click(350,300,{button:'right'});
      await page.getByRole('menuitem',{name:/^Apagar\b/}).click();
    } else if (command === 'delete_objects') {
      await page.evaluate(() => window.lousaAnim.call('delete_objects',{ids:['one']}));
    } else {
      await page.keyboard.press('Control+a');
      if (command === 'toolbar') await toolbarAction(page,'Apagar (Del)');
      else {
        if (command === 'Control+x') await page.evaluate(() =>
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async () => {}}}));
        await page.keyboard.press(command);
      }
    }
    expect(await objects(page)).toEqual([]);
    expect(await historySize(page)).toBe(1);
    await page.keyboard.press('Control+z');
    expect(await objects(page)).toEqual(before);
    await page.keyboard.press('Control+y');
    expect(await objects(page)).toEqual([]);
  });
}

test('deleting locked objects preserves both the board and the redo stack', async ({page}) => {
  await importPages(page, {objects:[rect('locked',300,{lock:true}), rect('free',550)]});
  const remove = id => page.evaluate(id => window.lousaAnim.call('delete_objects',{ids:[id]}),id);
  await remove('free');
  await page.keyboard.press('Control+z');
  await remove('locked');
  expect(await objects(page)).toHaveLength(2);
  expect(await historySize(page)).toBe(0);
  await page.keyboard.press('Control+y');
  expect((await objects(page)).map(o => o.id)).toEqual(['locked']);
});

test('layer changes preserve group order, undo once, and leave redo intact for a no-op', async ({page}) => {
  await importPages(page, {objects:[rect('a',250), rect('b',480), rect('c',710)]});
  const order = async () => (await objects(page)).map(o => o.id);
  await page.mouse.click(290,290);
  await page.keyboard.down('Shift');
  await page.mouse.click(530,290);
  await page.keyboard.up('Shift');
  await toolbarAction(page,'Trazer para frente');
  expect(await order()).toEqual(['c','a','b']);
  await page.keyboard.press('Control+z');
  expect(await order()).toEqual(['a','b','c']);
  const sendBack = async x => {
    await page.mouse.click(x,290,{button:'right'});
    await page.getByRole('menuitem',{name:'Enviar para trás',exact:true}).click();
  };
  await sendBack(290);
  expect(await historySize(page)).toBe(0);
  await page.keyboard.press('Control+y');
  expect(await order()).toEqual(['c','a','b']);
  await sendBack(530);
  expect(await order()).toEqual(['b','c','a']);
  await page.keyboard.press('Control+z');
  expect(await order()).toEqual(['c','a','b']);
});
