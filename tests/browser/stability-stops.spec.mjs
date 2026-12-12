import {test, expect} from '@playwright/test';
import {openOfflineBoard, currentPage, importPages, rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

const stops = [[0,0,1200,680], [100,100,800,570]];
async function removeStops(page) {
  await page.mouse.click(890,460,{button:'right'});
  await page.getByRole('menuitem',{name:'Apagar as paradas desta página',exact:true}).click();
}

test('removing camera stops preserves cue order and supports full-page undo and redo', async ({page}) => {
  await importPages(page,{stops,objects:[
    rect('a',200,{stIn:[0,1],stOut:[1,1]}),rect('b',450,{stIn:[1,1]}),
  ]});
  const original = await currentPage(page);
  await removeStops(page);
  const flat = await currentPage(page);
  expect(flat.stops).toBeUndefined();
  expect(flat.objects[0].stOut).toEqual([0,3]);
  expect(flat.objects[1].stIn).toEqual([0,3]);
  await page.keyboard.press('Control+z');
  expect(await currentPage(page)).toEqual(original);
  await page.keyboard.press('Control+y');
  expect(await currentPage(page)).toEqual(flat);

  for (const ids of [[],['a'],['a'],['b']]) {
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => {
      const {ACLK,STEP} = window.lousaAnim;
      return ACLK.t - STEP.t0 >= STEP.dur;
    });
    expect(await page.evaluate(() => window.lousaAnim.animDisplay().list.map(o => o.id))).toEqual(ids);
  }
});

test('removing stops remaps labels, effects, later visibility and native actions together', async ({page}) => {
  const fxDo = [{k:'mv',at:[1,1],t:0.2,d:0.4,dx:100,dy:0}];
  await importPages(page,{stops,fxCam:1,fxStops:1,scriptOmitted:true,
    scPageOwned:{v:1,base:{name:'Before',stops},applied:{name:{v:'After'},fxCam:{v:1},stops:{v:stops}}},
    scriptCues:[{at:[1,0],label:'Second view'}],
    objects:[rect('actor',200,{stIn:[0,2],stDim:[1,0],stPlay:[1,1],fxDo,
      scOwned:{v:1,base:{stDim:[1,1]},applied:{stDim:{v:[1,0]},fxDo:{v:fxDo}}},
      fxLife:[{at:[1,2],enter:false}]})]});
  // A compiled page opens in playback. Leave playback to edit the camera stops.
  await page.keyboard.press('Escape');
  const before = await currentPage(page);
  await removeStops(page);
  const flat = await currentPage(page);
  for (const key of ['stops','fxStops','fxCam']) expect(flat).not.toHaveProperty(key);
  expect(flat.scriptCues).toEqual([{at:[0,3],label:'Second view'}]);
  expect(flat.scPageOwned).toEqual({v:1,base:{name:'Before'},applied:{name:{v:'After'}}});
  expect(flat.objects[0].scOwned).toEqual({v:1,base:{stDim:[0,4]},
    applied:{stDim:{v:[0,3]},fxDo:{v:[{...fxDo[0],at:[0,4]}]}}});
  expect(flat.objects[0]).toMatchObject({stIn:[0,2],stDim:[0,3],stPlay:[0,4],
    fxDo:[{...fxDo[0],at:[0,4]}],fxLife:[{at:[0,5],enter:false}]});
  await page.keyboard.press('Control+z');
  expect(await currentPage(page)).toEqual(before);
});

test('removal keeps the original stops if flattening would exceed the limit for a cue label', async ({page}) => {
  await importPages(page,{stops,scriptCues:[{at:[0,1023],label:'First'}, {at:[1,1],label:'Last'}]});
  const before = await currentPage(page);
  await removeStops(page);
  await expect(page.locator('#toast')).toContainText('Divida os passos entre páginas');
  expect(await currentPage(page)).toEqual(before);
});

test('camera stops owned by an editable script cannot be silently detached', async ({page}) => {
  const script = 'frame 1200 680\nrect r from 200 220 to 350 370 color blue\ncamera r margin 50';
  await page.evaluate(script => window.lousaAnim.call('set_page_script',{script}),script);
  const before = await currentPage(page);
  expect(before.stops.length).toBeGreaterThan(1);
  await removeStops(page);
  expect(await currentPage(page)).toEqual(before);
  await expect(page.locator('#toast')).toContainText('roteiro');
});
