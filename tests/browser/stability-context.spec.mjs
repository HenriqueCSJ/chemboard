import {test, expect} from '@playwright/test';
import {openOfflineBoard, currentPage, importPages, rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

const objects = async page => (await currentPage(page)).objects;
const selection = page => page.evaluate(() => [...window.lousaAnim.S.sel]);

async function overlap(page) {
  await importPages(page, {objects: [
    rect('base'),
    rect('future', 300, {c: '#ee2233', stIn: [0,1],
      fxDo: [{at: [0,1], k: 'mv', boardMove: true, dx: 300, dy: 0, t: 0, d: 1, ease: 'linear'}]}),
  ]});
}

test('right-click and touch menus cannot edit hidden or moving objects during rehearsal', async ({page}) => {
  await overlap(page);
  const before = await objects(page);
  await page.keyboard.press('PageDown');
  expect(await page.evaluate(() => window.lousaAnim.animDisplay().list.map(o => o.id))).toEqual(['base']);
  await page.mouse.click(360, 280, {button: 'right'});
  expect(await selection(page)).toEqual([]);
  await expect(page.getByRole('menu')).toHaveCount(0);

  await page.keyboard.press('PageDown');
  await page.locator('#board').dispatchEvent('contextmenu', {
    pointerType: 'touch', clientX: 360, clientY: 280, button: 2,
  });
  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await selection(page)).toEqual([]);
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 1');
  expect(await objects(page)).toEqual(before);

  await page.keyboard.press('Escape');
  await page.mouse.click(360, 280, {button: 'right'});
  await expect(page.getByRole('menuitem', {name: 'Travar', exact: true})).toBeVisible();
  expect(await selection(page)).toEqual(['future']);
});

test('entering playback dismisses an existing editing menu', async ({page}) => {
  await overlap(page);
  await page.mouse.click(360, 280, {button: 'right'});
  await expect(page.getByRole('menuitem', {name: 'Travar', exact: true})).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 1');
  expect(await page.getByRole('menu').count()).toBe(0);
  expect(await selection(page)).toEqual([]);
});

for (const gesture of ['move', 'resize', 'ink']) {
  test('the '+gesture+' gesture stops before the duplicate page opens', async ({page}) => {
    await importPages(page, {objects:[rect('same-id')]});
    await page.locator('#pgLabel').click();
    await page.getByRole('menuitem', {name:'Duplicar página', exact:true}).click();
    const duplicate = await currentPage(page);
    await page.keyboard.press('PageUp');
    const original = await currentPage(page);
    expect(original.id).not.toBe(duplicate.id);
    if (gesture === 'resize') await page.mouse.click(360, 280);
    if (gesture === 'ink') await page.keyboard.press('p');
    const [x,y] = gesture === 'resize' ? [429,359] : [360,280];
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+60,y+30,{steps:3});
    const inProgress = await currentPage(page);
    if (gesture === 'resize') {
      const {x1,x2} = inProgress.objects[0];
      expect(x2 - x1).toBeGreaterThan(120);
    }
    await page.keyboard.press('PageDown');
    await page.mouse.move(x+160,y+70,{steps:3});
    await page.mouse.up();
    expect(await currentPage(page)).toEqual(duplicate);
    await page.keyboard.press('PageUp');
    if (gesture !== 'ink') {
      expect(inProgress.objects).not.toEqual(original.objects);
      expect(await currentPage(page)).toEqual(inProgress);
      await page.keyboard.press('Control+z');
    }
    expect(await currentPage(page)).toEqual(original);
  });
}

for (const destination of ['static', 'next animation', 'previous static']) {
  test('Escape restores Steps after rehearsing to the '+destination+' page', async ({page}) => {
    await importPages(page,
      {view:{s:1.1,ox:10,oy:15}, objects:[rect('cue',300,{stIn:[0,1]})]},
      {objects:[rect('static')]}, {},
      {objects:[rect('later',300,{stIn:[0,1]})]});
    await page.locator('#brandBtn').click();
    await page.getByRole('menuitem', {name:'Passos…', exact:true}).click();
    const steps = page.locator('#visualStepsPanel');
    await page.mouse.click(380,330);
    const origin = await currentPage(page);
    expect(await selection(page)).toEqual(['cue']);
    await steps.getByRole('button', {name:'Ensaiar com PgDn / PgUp',exact:true}).click();
    await page.keyboard.press('PageDown');
    await page.keyboard.press('PageDown');
    expect((await currentPage(page)).id).toBe('fixture-1');
    await expect(page.locator('#stepBar .sblab')).toHaveText('Página 2');
    if (destination === 'static') {
      await page.mouse.click(360,280,{button:'right'});
      await expect(page.getByRole('menu')).toHaveCount(0);
      expect(await selection(page)).toEqual([]);
    }
    if (destination === 'previous static') {
      await page.locator('#pgNext').click();
      await page.keyboard.press('ArrowRight');
      expect((await currentPage(page)).id).toBe('fixture-3');
      await page.locator('#pgPrev').click();
      expect((await currentPage(page)).id).toBe('fixture-2');
    }
    if (destination === 'next animation') {
      await page.keyboard.press('PageDown');
      await page.keyboard.press('PageDown');
      expect((await currentPage(page)).id).toBe('fixture-3');
      await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 1');
    }
    await page.keyboard.press('Escape');
    expect(await currentPage(page)).toEqual(origin);
    await expect(steps).toBeVisible();
    expect(await selection(page)).toEqual(['cue']);
  });
}

test('ordinary page navigation keeps static pages editable outside Steps rehearsal', async ({page}) => {
  await importPages(page, {objects:[rect('cue',300,{stIn:[0,1]})]}, {objects:[rect('static')]});
  for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown');
  expect((await currentPage(page)).id).toBe('fixture-1');
  await expect(page.locator('#stepBar')).toBeHidden();
  await page.mouse.click(360,280,{button:'right'});
  await expect(page.getByRole('menuitem', {name:'Travar',exact:true})).toBeVisible();
  expect(await selection(page)).toEqual(['static']);
});
