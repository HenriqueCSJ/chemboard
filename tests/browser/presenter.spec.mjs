import {test, expect} from '@playwright/test';
import {openOfflineBoard, importPages, rect, currentPage} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

const position = page => page.locator('#classPosition');
const control = (page, name) => page.locator('#classBar [data-action="' + name + '"]');
const state = page => page.evaluate(() => {
  const {doc, tool, sel} = window.lousaAnim.S;
  return {index:doc.cur, views:doc.pages.map(p => p.view), tool, selection:[...sel]};
});

test('remote traverses cues, static pages and stops and returns to the selection', async ({page}) => {
  await importPages(page, {objects:[rect('a'), rect('b',520,{stIn:[0,1]})]},
    {objects:[rect('static',-3000)]}, {objects:[rect('one'),rect('two',920)], stops:[[0,0,800,460],[800,0,1600,460]]});
  await page.mouse.click(345,290);
  const before = await state(page);
  expect(before.selection).toEqual(['a']);
  await page.getByRole('button',{name:'Apresentar',exact:true}).click();
  await expect(page.locator('#chrome')).toBeHidden();
  await expect(control(page,'previous')).toBeDisabled();
  const at = async (key, label) => {
    if (key) await page.keyboard.press(key);
    await expect(position(page)).toHaveText(label);
  };
  await at('PageUp','Página 1 / 3 Passo 1 / 2');
  await at('PageDown','Página 1 / 3 Passo 2 / 2');
  await at('ArrowRight','Página 2 / 3');
  await at('ArrowDown','Página 3 / 3 Passo 1 / 2');
  await at('Space','Página 3 / 3 Passo 2 / 2');
  await at('Enter','Página 3 / 3 Passo 2 / 2');
  await expect(control(page,'next')).toBeDisabled();
  await at('Backspace','Página 3 / 3 Passo 1 / 2');
  await at('ArrowLeft','Página 2 / 3');
  await at('PageUp','Página 1 / 3 Passo 2 / 2');
  await at('End','Página 3 / 3 Passo 2 / 2');
  await at('Home','Página 1 / 3 Passo 1 / 2');
  await at('n','Página 1 / 3 Passo 2 / 2');
  await at('p','Página 1 / 3 Passo 1 / 2');
  await page.keyboard.down('PageDown');
  await page.keyboard.down('PageDown');
  await page.keyboard.up('PageDown');
  await at(null,'Página 1 / 3 Passo 2 / 2');
  await at('PageDown','Página 2 / 3');
  await page.keyboard.press('Escape');
  await expect(page.locator('#classBar')).toHaveCount(0);
  await expect(page.locator('#chrome')).toBeVisible();
  expect(await state(page)).toEqual(before);
  await page.keyboard.press('ArrowRight');
  expect((await currentPage(page)).objects[0].x1).toBe(301);
});

test('blank, wake, teach with temporary ink and exit without editing the board', async ({page}) => {
  await importPages(page, {objects:[rect('static')]},{});
  const before = await currentPage(page);
  await page.locator('#presentBtn').click();
  await page.keyboard.press('b');
  await expect(page.locator('#classBlank')).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect(page.locator('#classBlank')).toBeHidden();
  await expect(position(page)).toHaveText('Página 1 / 2');
  await control(page,'pen').click();
  await page.mouse.move(410,325);
  await page.mouse.down();
  await page.mouse.move(555,367,{steps:20});
  await page.mouse.up();
  await expect(control(page,'erase')).toBeEnabled();
  await page.keyboard.press('Control+z');
  await expect(control(page,'erase')).toBeDisabled();
  await page.keyboard.press('Control+y');
  await expect(control(page,'erase')).toBeEnabled();
  await control(page,'next').click();
  await expect(control(page,'erase')).toBeDisabled();
  await control(page,'previous').click();
  await expect(control(page,'erase')).toBeEnabled();
  await control(page,'erase').click();
  await expect(control(page,'erase')).toBeDisabled();
  await page.keyboard.press('.');
  await expect(page.locator('#classBlank')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#classBlank')).toHaveCount(0);
  expect(await currentPage(page)).toEqual(before);
});

test('setup previews keys, rejects conflicts and saves device shortcuts only for Present', async ({page}) => {
  await importPages(page, {}, {});
  await page.locator('#brandBtn').click();
  await page.getByText('Configurar passador…',{exact:true}).click();
  const result = page.locator('.clicker-setup [role=status]');
  await page.keyboard.press('PageDown');
  await expect(result).toContainText('Avançar');
  await page.locator('[data-bind=next]').click();
  await page.keyboard.press('b');
  await expect(result).toContainText('reservada');
  await page.keyboard.press('j');
  await page.locator('[data-bind=previous]').click();
  await page.keyboard.press('J');
  await expect(result).toContainText('outra direção');
  await page.keyboard.press('k');
  await page.locator('#modalBack').getByText('Salvar',{exact:true}).click();
  await page.reload();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.locator('#presentBtn').click();
  await page.keyboard.press('j');
  await expect(position(page)).toHaveText('Página 2 / 2');
  await page.keyboard.press('k');
  await expect(position(page)).toHaveText('Página 1 / 2');
  await page.keyboard.press('j');
  await page.reload();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.keyboard.press('p');
  expect((await state(page)).tool).toBe('pen');
});

test('example keeps the prepared order across scenes and returns to the starting cue', async ({page}) => {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Carregar exemplo',exact:true}).click();
  const info = () => page.evaluate(() => {
    const {S,STEP,stepTimeline} = window.lousaAnim;
    return [S.doc.cur, STEP.p, stepTimeline().n];
  });
  const [first,initial,length] = await info();
  const before = await state(page);
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Apresentar',exact:true}).click();
  for (let i = initial; i < length; i++) await page.keyboard.press('PageDown');
  expect((await info()).slice(0,2)).toEqual([first+1,0]);
  await page.keyboard.press('PageUp');
  expect(await info()).toEqual([first,length-1,length]);
  await page.keyboard.press('Escape');
  expect(await info()).toEqual([first,initial,length]);
  expect(await state(page)).toEqual(before);
});

test.describe('tablet presentation', () => {
  test.use({hasTouch:true, viewport:{width:768,height:1024}});
  test('navigation, refit and exit remain tappable after rotation and in split view', async ({page}) => {
    await importPages(page, {objects:[rect('a',-1200)]},{objects:[rect('b',1900,{stIn:[0,1]})]});
    await page.evaluate(() => window.lousaAnim.setLang('en'));
    await page.getByRole('button',{name:'Present',exact:true}).tap();
    await expect(position(page)).toHaveText('Page 1 / 2');
    await control(page,'next').tap();
    for (const [width,height] of [[1024,768],[510,920],[768,1024]]){
      await page.setViewportSize({width,height});
      await expect(page.locator('#classBar')).toBeInViewport({ratio:1});
      for (const action of ['next','previous','pen','fit','blank','exit']){
        const b = await control(page,action).boundingBox();
        expect(b.width).toBeGreaterThanOrEqual(44);
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.x+b.width).toBeLessThanOrEqual(width);
        expect(b.y+b.height).toBeLessThanOrEqual(height);
      }
      await control(page,'fit').tap();
      await control(page,'next').tap();
      await expect(position(page)).toHaveText('Page 2 / 2 Step 2 / 2');
      await control(page,'blank').tap();
      await page.locator('#classBlank').tap();
      await control(page,'previous').tap();
      await expect(position(page)).toHaveText('Page 2 / 2 Step 1 / 2');
    }
    await control(page,'exit').tap();
    await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  });
});

test('a clicker session inside rehearsal reopens the cue, then Steps with its selection', async ({page}) => {
  await importPages(page, {objects:[rect('answer',300,{stIn:[0,1]})]}, {});
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Passos…', exact:true}).click();
  const steps = page.locator('#visualStepsPanel');
  await page.mouse.click(350,280);
  const before = await state(page);
  expect(before.selection).toEqual(['answer']);
  await steps.getByRole('button',{name:'Ensaiar com PgDn / PgUp',exact:true}).click();
  await page.keyboard.press('PageDown');
  await page.locator('#presentBtn').click();
  await expect(position(page)).toHaveText('Página 1 / 2 Passo 2 / 2');
  await page.keyboard.press('PageDown');
  await expect(position(page)).toHaveText('Página 2 / 2');
  await page.keyboard.press('Escape');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 1');
  await page.keyboard.press('Escape');
  await expect(steps).toBeVisible();
  expect(await state(page)).toEqual(before);
});
