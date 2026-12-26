import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { copyFile, mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';

const { version } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
let standaloneDirectory, standaloneHtml;
test.beforeAll(async () => {
  standaloneDirectory = await mkdtemp(join(tmpdir(), 'chemboard-standalone-'));
  standaloneHtml = join(standaloneDirectory, 'ChemBoard.html');
  const source = process.env.CHEMBOARD_TEST_PACKAGE === '1' ? `dist/ChemBoard-v${version}.html` : 'index.html';
  await copyFile(resolve(source), standaloneHtml);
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

test('tool switches toggle twice in place, including inside the narrow toolbar overflow', async ({page}) => {
  await page.setViewportSize({width:460,height:760});
  await page.locator('[data-tool="shape"]').click();
  const more = page.locator('#optbar .strip-more');
  await expect(more).toBeVisible();
  await more.click();
  const dash = page.locator('#optbar-more').getByRole('button',{name:'Tracejado',exact:true});
  const initial = await dash.getAttribute('aria-pressed');
  await dash.click();
  await expect(page.locator('#optbar .strip-more')).toHaveAttribute('aria-expanded','true');
  await expect(dash).toHaveAttribute('aria-pressed',initial === 'true' ? 'false' : 'true');
  await expect(dash).toBeFocused();
  await dash.click();
  await expect(dash).toHaveAttribute('aria-pressed',initial);
  await page.mouse.click(240,500);
  await expect(page.locator('#optbar-more')).toHaveCount(0);
});

test('laser and spotlight leave the previous tool available on a second click', async ({page}) => {
  const pen = page.locator('[data-tool="pen"]');
  await pen.click();
  const laser = page.locator('[data-tool="laser"]');
  const spot = page.locator('[data-tool="spot"]');
  await laser.click();
  await expect(laser).toHaveAttribute('aria-pressed','true');
  await laser.click();
  await expect(laser).toHaveAttribute('aria-pressed','false');
  await expect(pen).toHaveClass(/\bon\b/);
  await laser.press('Space');
  await spot.click();
  await expect(laser).toHaveAttribute('aria-pressed','false');
  await expect(spot).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('KeyO');
  await expect(spot).toHaveAttribute('aria-pressed','false');
  await expect(pen).toHaveClass(/\bon\b/);
});

test('the same toolbar button opens and closes its menu, including from overflow', async ({ page }) => {
  const popup = page.getByRole('menu');
  for (const [selector, item] of [
    ['#brandBtn', 'Novo quadro'],
    ['#pgLabel', 'Renomear página'],
    ['#b-theme', 'Quadro branco'],
    ['#b-grid', 'Sem grade'],
    ['#rb-plus', 'Outros modelos…'],
  ]){
    const button = page.locator(selector);
    await button.click();
    await expect(popup.getByRole('menuitem',{name:item,exact:true})).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded','true');
    await button.click();
    await expect(popup).toHaveCount(0);
    await expect(button).toHaveAttribute('aria-expanded','false');
  }
  const insert = page.locator('#rb-plus');
  await insert.click();
  await popup.getByRole('menuitem',{name:'Outros modelos…',exact:true}).click();
  await expect(popup.getByRole('menuitem',{name:'Nuvem eletrônica',exact:true})).toBeVisible();
  await insert.click();
  await expect(popup).toHaveCount(0);

  await page.setViewportSize({width:260,height:800});
  const more = page.locator('#topright .strip-more');
  const grid = page.locator('#b-grid');
  await expect(grid).toBeHidden();
  await more.click();
  await grid.click();
  await expect(popup.getByRole('menuitem',{name:'Sem grade',exact:true})).toBeVisible();
  await expect(grid).toBeVisible();
  await expect(more).toHaveAttribute('aria-expanded','true');
  await grid.click();
  await expect(popup).toHaveCount(0);
  await expect(grid).toHaveAttribute('aria-expanded','false');
  await expect(more).toHaveAttribute('aria-expanded','true');
  await grid.click();
  await more.click();
  await expect(popup).toHaveCount(0);
  await expect(more).toHaveAttribute('aria-expanded','false');
});

test('calculator, constants, periodic table and its pin toggle with the same controls', async ({ page }) => {
  const calc = page.locator('#rb-calc'), calcPanel = page.locator('#calcPanel');
  const constants = calcPanel.getByRole('button',{name:'Constantes',exact:true});
  await calc.click();
  await expect(calc).toHaveAttribute('aria-expanded','true');
  await expect(calcPanel).toBeVisible();
  await constants.click();
  await expect(constants).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#calcConstants')).toBeVisible();
  await constants.click();
  await expect(constants).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#calcConstants')).toBeHidden();
  await calc.click();
  await expect(calcPanel).toBeHidden();
  await expect(calc).toHaveAttribute('aria-expanded','false');

  const table = page.locator('#rb-table'), tablePanel = page.locator('#ptPanel'), pin = page.locator('#ptPin');
  await table.click();
  await expect(table).toHaveAttribute('aria-expanded','true');
  await expect(tablePanel).toBeVisible();
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed','true');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed','false');
  await table.click();
  await expect(tablePanel).toBeHidden();
  await expect(table).toHaveAttribute('aria-expanded','false');
});

test('a context-menu switch updates the object and stays available for the second click', async ({page}) => {
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.locator('[data-tool="select"]').click();
  await page.mouse.click(360,280,{button:'right'});
  const highlight = page.getByRole('menuitemcheckbox',{name:'Destacar',exact:true});
  await expect(highlight).toHaveAttribute('aria-checked','false');
  await highlight.click();
  await expect(highlight).toHaveAttribute('aria-checked','true');
  expect((await docState(page)).pages[0].objects.find(o => o.id === 'always').glow).toBeTruthy();
  await highlight.click();
  await expect(highlight).toHaveAttribute('aria-checked','false');
  expect((await docState(page)).pages[0].objects.find(o => o.id === 'always').glow).toBeNull();
  await page.keyboard.press('Control+z');
  await expect(highlight).toHaveCount(0);
  expect((await docState(page)).pages[0].objects.find(o => o.id === 'always').glow).toBeTruthy();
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

test('shows version, author and contact and opens GitHub in a new tab from the offline About dialog', async ({ page, context }) => {
  expect(version).toMatch(/^\d+\.\d+\.\d+/);
  await expect(page.locator('meta[name="chemboard-version"]')).toHaveAttribute('content', version);
  const email = 'henriquecsj@ufrrjj.br';
  const brandMenu = page.locator('#brandBtn');
  const repo = 'https://github.com/HenriqueCSJ/chemboard';
  await context.route(repo, route => route.fulfill({contentType:'text/html',body:'<title>Repository</title>'}));
  const expectAbout = async (title, closeLabel, channel, repoLabel) => {
    await brandMenu.click();
    await page.getByRole('menuitem', { name: title + '…', exact: true }).click();
    const about = page.getByRole('dialog', { name: title, exact: true });
    await expect(about).toBeVisible();
    await expect(about.getByRole('button', { name: closeLabel, exact: true })).toBeFocused();
    await expect(about.getByText(version, {exact:true})).toBeVisible();
    await expect(about.getByText(channel, {exact:true})).toBeVisible();
    await expect(about.getByText('Henrique C. S. Junior', { exact: true })).toBeVisible();
    const contact = about.getByRole('link', { name: email, exact: true });
    await expect(contact).toBeVisible();
    await expect(contact).toHaveAttribute('href', 'mailto:' + email);
    const link = about.getByRole('link', { name: repoLabel, exact: true });
    await expect(link).toHaveAttribute('href', repo);
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const popup = page.waitForEvent('popup');
    await link.click();
    const tab = await popup;
    await expect(tab).toHaveURL(repo);
    expect(await tab.evaluate(() => window.opener === null)).toBe(true);
    await tab.close();
    await expect(about).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(about).toBeHidden();
  };
  const rc = /-rc\.\d+$/.test(version);
  const preview = version.includes('-');
  await expectAbout('Sobre o ChemBoard', 'Fechar', rc ? 'Candidata a lançamento' : preview ? 'Pré-lançamento' : 'Lançamento', 'ChemBoard no GitHub');

  await brandMenu.click();
  await page.getByRole('menuitem', { name: 'English', exact: true }).click();
  await expectAbout('About ChemBoard', 'Close', rc ? 'Release candidate' : preview ? 'Pre-release' : 'Release', 'ChemBoard on GitHub');
});

test('Carregar exemplo opens the offline showcase and reuses it without replacing board work', async ({ page }) => {
  await importBoard(page);
  const pageLabel = page.locator('#pgLabel');
  await expect(pageLabel).toHaveText('1 / 2');
  const before = await docState(page);
  const openExample = async () => {
    await page.locator('#brandBtn').click();
    await page.getByRole('menuitem', { name: 'Carregar exemplo', exact: true }).click();
  };

  await openExample();
  await expect(pageLabel).toHaveText('2 / 9');
  const after = await docState(page);
  const showcase = after.pages.slice(1, -1);
  expect(showcase).toHaveLength(7);
  expect(showcase[0].name).toBe('Química em movimento');
  expect(showcase.reduce((total, scene) => total + scene.scriptCues.length, 0)).toBe(22);
  expect(showcase[0].motionLesson.source).toContain('scene "Química em movimento"');
  const reaction = showcase[1].objects;
  const reactionBonds = reaction.filter(o => o.t === 'bond');
  expect(reactionBonds).toHaveLength(7);
  for (const bond of reactionBonds) {
    expect(bond.c).toMatch(/^#[0-9a-f]{6}$/i);
    expect(bond.c).toBe(reaction.find(o => o.id === bond.a).c);
  }
  expect([after.pages[0].objects, after.pages.at(-1).objects]).toEqual(before.pages.map(p => p.objects));

  const cue = page.locator('#stepBar .sblab');
  await expect(cue).toHaveText('0 / 1');
  await page.keyboard.press('PageDown');
  await expect(cue).toHaveText('1 / 1');
  await expect(cue).toHaveAttribute('title', 'Abra a sequência seguindo o ponto');

  await page.locator('#pgPrev').click();
  await expect(pageLabel).toHaveText('1 / 9');
  await openExample();
  const existing = page.getByRole('dialog', { name: 'Esta aula já está no quadro', exact: true });
  await existing.getByRole('button', { name: 'Ir para a aula', exact: true }).click();
  await expect(pageLabel).toHaveText('2 / 9');
  await expect(cue).toHaveText('0 / 1');
  expect((await docState(page)).pages.map(p => p.id)).toEqual(after.pages.map(p => p.id));
});

test('Abrir um exemplo in the welcome dialog starts the offline showcase', async ({ browser }) => {
  const context = await browser.newContext({ offline: true });
  try {
    await context.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
    const page = await context.newPage();
    await page.goto(pathToFileURL(standaloneHtml).href);
    const welcome = page.locator('.welcome-modal');
    await welcome.getByRole('button', { name: 'Português (Brasil)', exact: true }).click();
    await welcome.getByRole('button', { name: 'Abrir um exemplo', exact: true }).click();
    await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 1');
    const { pages, cur } = await docState(page);
    expect(pages[cur].name).toBe('Química em movimento');
    expect(pages.filter(p => p.lec === 'quimica-em-movimento')).toHaveLength(7);
  } finally {
    await context.close();
  }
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

test('rejects oversized board input before reading and sparse timelines before replacing the board', async ({ page }) => {
  await importBoard(page);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  const before = await docState(page);
  // Simulate an out-of-budget file without allocating its content in the test.
  await page.locator('#openInput').evaluate(input => {
    const file = {size:64*1024*1024+1,text:async () => { window.oversizeRead = true; return '{}'; }};
    Object.defineProperty(input,'files',{value:[file],configurable:true});
    input.dispatchEvent(new Event('change',{bubbles:true}));
    delete input.files;
  });
  await expect(page.locator('#toast')).toHaveText('O arquivo do quadro excede 64 MiB.');
  expect(await page.evaluate(() => Boolean(window.oversizeRead))).toBe(false);
  await importBoard(page,manualFixture([{t:'text',s:'Sparse cue',stIn:[0,1000000000]}]));
  await expect(page.locator('#toast')).toHaveText('O quadro tem passos demais em uma página.');
  expect(await docState(page)).toEqual(before);
  await importBoard(page,manualFixture([{id:'ok',t:'text',s:'Ordinary page',x:180,y:200,fs:30,c:'p0'}]));
  await page.getByRole('button',{name:'Substituir o quadro atual',exact:true}).click();
  await expect.poll(async () => (await docState(page)).pages[0].objects[0]?.id).toBe('ok');
});

test('evicts older undo snapshots across pages while keeping recent undo and redo', async ({ page }) => {
  const board = manualFixture([]);
  const rect = {t:'shape',s:'rect',id:'large-shape',x1:240,y1:240,x2:400,y2:360,c:'p1',w:3,fill:'solid'};
  const large = 'z'.repeat(600000);
  const first = {...board.doc.pages[0],id:'history-first',objects:[{...rect,extra:large}]};
  const second = {...first,id:'history-second',objects:[{...rect,id:'second-shape',extra:large}]};
  board.doc.pages = [first,second];
  await importBoard(page,board);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.locator('[data-tool="select"]').click();
  for (let i=0;i<2;i++) {
    if (i) await page.locator('#pgNext').click();
    await page.mouse.click(320,300);
    for (let n=0;n<12;n++) await page.keyboard.press('ArrowRight');
  }
  const stats = () => page.evaluate(() => {
    const {doc,undo,redo} = window.lousaAnim.S;
    const all = Object.values(undo).concat(Object.values(redo)).flat();
    return {bytes:all.reduce((n,r) => n+2*r.state.length,0),old:undo[doc.pages[0].id]?.length || 0,
      recent:undo[doc.pages[1].id]?.length || 0,x:doc.pages[1].objects[0].x1};
  });
  const initial = await stats();
  expect(initial).toMatchObject({recent:12,x:252});
  expect(initial.old).toBeLessThan(12);
  expect(initial.bytes).toBeLessThanOrEqual(24*1024*1024);
  await page.keyboard.press('Control+z');
  expect((await stats()).x).toBe(251);
  await page.keyboard.press('Control+y');
  expect((await stats()).x).toBe(252);

  await page.locator('#pgPrev').click();
  await page.locator('#pgLabel').click();
  await page.getByRole('menuitem',{name:'Excluir página',exact:true}).click();
  await page.getByRole('button',{name:'Excluir página',exact:true}).click();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 1');
  expect(await page.evaluate(() => Object.hasOwn(window.lousaAnim.S.undo,'history-first'))).toBe(false);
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
  const panel = page.getByRole('complementary', { name: 'Passos' });
  if (!(await panel.isVisible())) {
    await page.locator('#brandBtn').click();
    await page.getByRole('menuitem', { name: 'Passos…', exact: true }).click();
  }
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
  expect(authored.objects[1].stMorph).toMatchObject({ from: initial[0].id, t: 0, ease: 'smooth', visualAction: expect.any(String) });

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

function manualFixture(objects, assets = {}) {
  return {
    app: 'lousa-quimica', v: 2,
    doc: { v: 1, cur: 0, pages: [{
      id: 'visual-object-types', name: 'Object types', view: { s: 1, ox: 0, oy: 0 }, objects
    }] },
    assets
  };
}

async function timeEraserInput(page) {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.evaluate(() => {
    const board = document.querySelector('#board');
    // Keep native mouse events and pointer capture while controlling their timing.
    function rebaseTime(event) {
      const timestamp = performance.now();
      const offset = timestamp - event.timeStamp;
      const samples = event.getCoalescedEvents?.() || [];
      for (const sample of samples) {
        if (sample === event) continue;
        Object.defineProperty(sample, 'timeStamp', { value: sample.timeStamp + offset });
      }
      Object.defineProperty(event, 'timeStamp', { value: timestamp });
    }
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      board.addEventListener(type, rebaseTime, { capture: true });
    }
  });
}

async function moveEraser(page, points, milliseconds) {
  for (const [x, y] of points) {
    await page.clock.runFor(milliseconds);
    await page.mouse.move(x, y);
  }
  await page.clock.runFor(20);
}

function eraserPreviewRadius(page, x, y) {
  return page.evaluate(({ x, y }) => {
    const cv = document.querySelector('#board');
    const scale = cv.width / innerWidth;
    const width = Math.round(105 * scale);
    const pixels = cv.getContext('2d').getImageData(
      Math.round(x * scale), Math.round(y * scale), width, 1
    ).data;
    const background = pixels.slice(-4, -1);
    for (let i = width - 2; i > 0; i--) {
      if (background.some((value, channel) => Math.abs(value - pixels[i * 4 + channel]) > 24)) {
        return i / scale;
      }
    }
    return 0;
  }, { x, y });
}

function eraserInk(id, x, y) {
  return { id, t: 'ink', pts: [x, y, x + 20, y], w: 3, c: '#202020' };
}

test('eraser sizes have four distinct icons and select the matching radius', async ({ page }) => {
  await page.locator('[data-tool="eraser"]').click();
  const sizes = page.locator('#optbar .sizes button');
  await expect(sizes).toHaveCount(4);
  const buttons = await sizes.evaluateAll(elements => elements.map(button => {
    const { width, height } = button.querySelector('.dot').getBoundingClientRect();
    return { label: button.title, width, height };
  }));
  expect(buttons.map(button => button.label)).toEqual(['10 px', '18 px', '30 px', '48 px']);
  for (const [i, button] of buttons.entries()){
    expect(button.width).toBeCloseTo(button.height);
    if (i > 0) expect(button.width - buttons[i - 1].width).toBeGreaterThanOrEqual(3);
  }

  const x = 430, y = 350;
  for (const radius of [10, 18, 30, 48]){
    const button = page.getByTitle(`${radius} px`, { exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#optbar .sizes button[aria-pressed="true"]')).toHaveCount(1);
    await page.mouse.move(x, y);
    await expect.poll(async () => Math.abs(await eraserPreviewRadius(page, x, y) - radius)).toBeLessThan(3);
  }
});

test('shake eraser keeps the selected radius during fast regular wiping', async ({ page }) => {
  const x = 245, y = 350;
  const circleCenter = [340, 570];
  const objects = [
    eraserInk('inside-selected-radius', x + 150, y + 20),
    eraserInk('outside-selected-radius', x + 180, y + 42),
    eraserInk('outside-circular-wipe', circleCenter[0], circleCenter[1] + 52)
  ];
  await importBoard(page, manualFixture(objects));
  const ids = async () => (await docState(page)).pages[0].objects.map(o => o.id);
  await expect.poll(ids).toEqual(objects.map(o => o.id));
  await page.locator('[data-tool="eraser"]').click();
  await page.getByTitle('30 px', { exact: true }).click();
  await timeEraserInput(page);
  await page.mouse.move(x, y);
  await page.clock.runFor(20);
  const selected = await eraserPreviewRadius(page, x, y);
  expect(selected).toBeGreaterThan(26);
  expect(selected).toBeLessThan(34);

  await page.mouse.down();
  await moveEraser(page, [36, 72, 108, 144, 180, 216].map(dx => [x + dx, y]), 16);
  expect(await eraserPreviewRadius(page, x + 216, y)).toBeCloseTo(selected, 0);
  await moveEraser(page, [[x + 189, y + 6], [x + 162, y + 6]], 16);
  expect(await eraserPreviewRadius(page, x + 162, y + 6)).toBeCloseTo(selected, 0);
  await page.mouse.up();
  await page.clock.runFor(20);
  expect(await ids()).toEqual(['outside-selected-radius', 'outside-circular-wipe']);

  const corner = [340, 470];
  await page.mouse.move(...corner);
  await page.mouse.down();
  const square = [[370, 470], [370, 500], [340, 500], corner];
  await moveEraser(page, [...square, ...square], 16);
  expect(await eraserPreviewRadius(page, ...corner)).toBeCloseTo(selected, 0);
  await page.mouse.up();

  const circularPath = Array.from({ length: 61 }, (_, i) => {
    const angle = i * 2 * Math.PI / 15;
    return [circleCenter[0] + 9 * Math.cos(angle), circleCenter[1] + 9 * Math.sin(angle)];
  });
  await page.mouse.move(...circularPath[0]);
  await page.mouse.down();
  await moveEraser(page, circularPath.slice(1), 10);
  expect(await eraserPreviewRadius(page, ...circularPath[0])).toBeCloseTo(selected, 0);
  await page.mouse.up();
  expect(await ids()).toEqual(['outside-selected-radius', 'outside-circular-wipe']);
});

test('shake eraser widens during a quick oscillation and undoes the erase in one step', async ({ page }) => {
  const x = 350, y = 350;
  const objects = [
    eraserInk('inside-selected-radius', x + 12, y + 8),
    eraserInk('inside-shaken-radius', x + 6, y + 33),
    eraserInk('inside-follow-through', x + 86, y + 33),
    eraserInk('outside-shaken-radius', x + 6, y + 100)
  ];
  const oscillation = [[x + 36, y + 3], [x + 7, y - 2], [x + 39, y + 5], [x, y]];
  await importBoard(page, manualFixture(objects));
  const ids = async () => (await docState(page)).pages[0].objects.map(o => o.id);
  await expect.poll(ids).toEqual(objects.map(o => o.id));
  await page.locator('[data-tool="eraser"]').click();
  await timeEraserInput(page);
  await page.mouse.move(x, y);
  await page.clock.runFor(20);
  const selected = await eraserPreviewRadius(page, x, y);
  expect(selected).toBeGreaterThan(14);
  expect(selected).toBeLessThan(23);

  await page.mouse.down();
  await moveEraser(page, oscillation, 155);
  expect(await eraserPreviewRadius(page, x, y)).toBeCloseTo(selected, 0);
  expect(await ids()).toEqual(['inside-shaken-radius', 'inside-follow-through', 'outside-shaken-radius']);
  await page.clock.runFor(740);
  // Re-anchor the first fast leg after the pause, a few pixels from the starting point.
  await moveEraser(page, [[x + 1, y], ...oscillation], 35);
  expect(await eraserPreviewRadius(page, x, y)).toBeGreaterThan(selected + 12);
  expect(await ids()).toEqual(['inside-follow-through', 'outside-shaken-radius']);
  await moveEraser(page, [[x + 45, y], [x + 90, y]], 180);
  expect(await eraserPreviewRadius(page, x + 90, y)).toBeGreaterThan(selected + 12);
  expect(await ids()).toEqual(['outside-shaken-radius']);

  await page.mouse.up();
  await page.clock.runFor(20);
  expect(await eraserPreviewRadius(page, x + 90, y)).toBeCloseTo(selected, 0);
  await page.keyboard.press('Control+z');
  await expect.poll(ids).toEqual(objects.map(o => o.id));
});

test('shake eraser primes one press when shaken in hover and leaves ink intact until pressing', async ({ page }) => {
  const x = 390, y = 350;
  const ink = eraserInk('hover-target', x + 4, y + 33);
  const oscillation = [[x + 1, y], [x + 36, y], [x + 4, y], [x + 35, y], [x, y]];
  // Two rounded 4 Hz oscillations. The pointer slows naturally at each end.
  const roundedShake = [[x + 1, y], ...Array.from({ length: 50 }, (_, i) => [
    x + 15 * Math.sin((i + 1) * 2 * Math.PI / 25), y
  ])];
  await importBoard(page, manualFixture([ink]));
  const ids = async () => (await docState(page)).pages[0].objects.map(o => o.id);
  await expect.poll(ids).toEqual([ink.id]);
  await page.locator('[data-tool="eraser"]').click();
  await timeEraserInput(page);
  await page.mouse.move(x - 144, y);
  await page.clock.runFor(20);
  const selected = await eraserPreviewRadius(page, x - 144, y);
  expect(selected).toBeGreaterThan(14);
  expect(selected).toBeLessThan(23);

  await moveEraser(page, [108, 72, 36, 0].map(dx => [x - dx, y]), 16);
  expect(await ids()).toEqual([ink.id]);
  expect(await eraserPreviewRadius(page, x, y)).toBeCloseTo(selected, 0);
  await page.clock.runFor(740);
  await moveEraser(page, oscillation, 35);
  expect(await eraserPreviewRadius(page, x, y)).toBeGreaterThan(selected + 12);
  await page.clock.runFor(1700);
  expect(await eraserPreviewRadius(page, x, y)).toBeCloseTo(selected, 0);
  expect(await ids()).toEqual([ink.id]);

  await moveEraser(page, roundedShake, 10);
  expect(await eraserPreviewRadius(page, x, y)).toBeGreaterThan(selected + 12);
  expect(await ids()).toEqual([ink.id]);

  await page.mouse.down();
  await page.clock.runFor(20);
  expect(await eraserPreviewRadius(page, x, y)).toBeGreaterThan(selected + 12);
  await page.mouse.up();
  await page.clock.runFor(20);
  expect(await ids()).toEqual([]);
  expect(await eraserPreviewRadius(page, x, y)).toBeCloseTo(selected, 0);
});

async function moveSelectionTo(page, panel, x, y) {
  await panel.getByRole('button', { name: 'Mover seleção…', exact: true }).click();
  await expect(panel.getByText('Clique no destino', { exact: false })).toBeVisible();
  await page.mouse.click(x, y);
}

async function renderedObjects(page) {
  return page.evaluate(() => window.lousaAnim.animDisplay()?.list || []);
}

const atomGlyph = (id, x, y) => ({ id, t: 'atom', el: 'C', x, y, e: [], q: 0, fs: 36 });

test('moves a connected 2D structure and two pressure-sensitive strokes as one selection', async ({ page }) => {
  const ink = (id, y) => ({ id, t: 'ink', pts: [270, y, 320, y, 365, y + 10], pr: [.25, .8, .5], w: 5, c: 'p2' });
  const objects = [
    atomGlyph('a', 260, 230), atomGlyph('b', 360, 230),
    { id: 'bond', t: 'bond', k: 'cov', o: 1, a: 'a', b: 'b' },
    ink('p', 310), ink('q', 370)
  ];
  await importBoard(page, manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(5);
  const panel = await openVisualSteps(page);
  await page.mouse.click(260, 230);
  await page.keyboard.down('Shift');
  await page.mouse.click(320, 310);
  await page.mouse.click(320, 370);
  await page.keyboard.up('Shift');
  await moveSelectionTo(page, panel, 630, 330);
  await expect(panel.getByRole('listitem')).toHaveText(['1 · Mover']);
  const savedObjects = (await docState(page)).pages[0].objects;
  const shift = savedObjects[0].fxDo[0];
  expect(shift.dx).toBeGreaterThan(250);
  expect(savedObjects[1].fxDo).toEqual([shift]);
  expect(savedObjects.slice(3).map(o => o.fxDo)).toEqual([[shift], [shift]]);
  expect(savedObjects[2]).toEqual(objects[2]);
  expect(savedObjects[3].pts).toEqual(objects[3].pts);

  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  const x = async () => (await renderedObjects(page)).find(o => o.id === 'a')?.x;
  await expect.poll(x).toBeCloseTo(260 + shift.dx, 2);
  const [a, b, bond, p, q] = await renderedObjects(page);
  expect(b.x - a.x).toBeCloseTo(100, 8);
  expect(bond).toEqual(objects[2]);
  expect(p.pts[0]).toBeCloseTo(objects[3].pts[0] + shift.dx);
  expect(q.pts[1]).toBeCloseTo(objects[4].pts[1] + shift.dy);
  expect(p.pr).toEqual(objects[3].pr);

  await page.keyboard.press('PageUp');
  await expect.poll(async () => {
    const current = await x();
    return current > 265 && current < 255 + shift.dx;
  }).toBe(true);
  await expect.poll(x).toBeCloseTo(260, 2);
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects).toEqual(savedObjects);
  await importBoard(page, saved);
  await page.getByRole('button', { name: 'Substituir o quadro atual' }).click();
  await expect((await openVisualSteps(page)).getByRole('listitem')).toHaveText(['1 · Mover']);
});

async function imageAsset() {
  const image = await readFile(resolve('favicon.png'));
  return { kind: 'image', mime: 'image/png', data: 'data:image/png;base64,' + image.toString('base64') };
}
const imageObject = (id, x, y) => ({ id, t: 'img', asset: 'icon', x, y, w: 100, h: 100 });

test('image toggles refresh their active state on both clicks', async ({ page }) => {
  const data = boardFixture();
  const image = imageObject('toggle-image',300,300);
  data.doc.pages[0].objects = [image];
  data.assets = {icon:await imageAsset()};
  await importBoard(page,data);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.keyboard.press('v');
  await page.mouse.click(350,350);
  for (const [label,key] of [['Sem fundo','nobg'],['Inverter','inv']]){
    const chip = page.getByRole('button',{name:label,exact:true});
    if (!await chip.isVisible()) await page.locator('#optbar .strip-more').click();
    await chip.click();
    await expect(chip).toHaveClass(/\bon\b/);
    expect((await docState(page)).pages[0].objects[0][key]).toBe(true);
    await chip.click();
    await expect(chip).not.toHaveClass(/\bon\b/);
    expect((await docState(page)).pages[0].objects[0][key]).toBeUndefined();
  }
  await page.mouse.click(350,350,{button:'right'});
  const flip = page.getByRole('menuitemcheckbox',{name:'Espelhar',exact:true});
  await flip.click();
  await expect(flip).toHaveAttribute('aria-checked','true');
  expect((await docState(page)).pages[0].objects[0].fx).toBe(true);
  await flip.click();
  await expect(flip).toHaveAttribute('aria-checked','false');
  expect((await docState(page)).pages[0].objects[0].fx).toBeUndefined();
});

test('boolean table formatting stays open for a second click', async ({ page }) => {
  const data = boardFixture();
  data.doc.pages[0].objects = [{id:'toggle-table',t:'table',x:300,y:300,fs:24,rows:[['A','B'],['1','2']],head:true,c:'p0',ac:'p1'}];
  await importBoard(page,data);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 2');
  await page.keyboard.press('v');
  await page.mouse.click(318,320,{button:'right'});
  const all = page.getByRole('menu');
  for (const [label,key,initial] of [['Primeira linha é cabeçalho','head',true],['Linhas alternadas','zebra',false]]){
    const toggle = all.getByRole('menuitemcheckbox',{name:label,exact:true});
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked',String(!initial));
    await expect(toggle).toBeFocused();
    expect((await docState(page)).pages[0].objects[0][key]).toBe(!initial);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked',String(initial));
    expect((await docState(page)).pages[0].objects[0][key]).toBe(initial);
  }
});

const liveModel = (id, x, y, camera) => ({
  id, t: 'spatial', x, y, w: 150, h: 150, unit: 29, c: 'p0', style3d: 'bs', camera,
  sites: [
    { id: 'u', el: 'C', p: [-1, 0, 0], c: '#fa4030', r3: .46 },
    { id: 'v', el: 'C', p: [1, 0, 0], c: '#1d55f2', r3: .51 },
    { id: 'w', el: 'C', p: [0, 1, 1], c: '#4aba43', r3: .35 }
  ],
  edges: [['u', 'v', { kind: 'cov', order: 1 }], ['v', 'w', { kind: 'cov', order: 1 }]]
});

test('moves a real image and a live model and keeps the model interactive at its destination', async ({ page }) => {
  const asset = await imageAsset();
  await importBoard(page, manualFixture([imageObject('photo', 220, 220), liveModel('model', 220, 460, [0, 0])], { icon: asset }));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await openVisualSteps(page);
  await page.mouse.click(270, 270);
  await moveSelectionTo(page, panel, 675, 260);
  await page.mouse.click(290, 535);
  await moveSelectionTo(page, panel, 690, 490);
  await expect(panel.getByRole('listitem')).toHaveText(['1 · Mover', '2 · Mover']);
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  const coordinates = async () => (await renderedObjects(page)).map(({ x, y }) => [Math.round(x), Math.round(y)]);
  await expect.poll(coordinates).toEqual([[625, 210], [615, 415]]);
  const imagePixel = await canvasPixel(page, 675, 260);
  const background = await canvasPixel(page, 270, 270);
  expect(imagePixel).not.toEqual(background);
  const modelPixels = () => page.evaluate(() => {
    const canvas = document.querySelector('#board');
    const scale = canvas.width / innerWidth;
    return Array.from(canvas.getContext('2d').getImageData(650 * scale, 448 * scale, 80 * scale, 80 * scale).data);
  });
  const beforeOrbit = await modelPixels();
  await page.locator('[data-tool="hand"]').click();
  await page.mouse.move(690, 490);
  await page.mouse.down();
  await page.mouse.move(735, 505, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => {
    const afterOrbit = await modelPixels();
    return afterOrbit.reduce((changed, value, i) => changed + (Math.abs(value - beforeOrbit[i]) > 25), 0);
  }).toBeGreaterThan(400);
  await page.keyboard.press('PageUp');
  await expect.poll(coordinates).toEqual([[625, 210], [220, 460]]);
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  expect(saved.assets.icon.data).toEqual(asset.data);
  expect(saved.doc.pages[0].objects.map(o => [o.x, o.y])).toEqual([[220, 220], [220, 460]]);
});

test('animates between two poses of a matching image and two orientations of a matching live model', async ({ page }) => {
  const asset = await imageAsset();
  await importBoard(page, manualFixture([
    imageObject('photo-a', 220, 220), imageObject('photo-b', 660, 220),
    liveModel('model-a', 220, 460, [0, 0]), liveModel('model-b', 620, 460, [85, 30])
  ], { icon: asset }));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(4);
  const panel = await openVisualSteps(page);
  for (const [from, to] of [[[270, 270], [710, 270]], [[290, 535], [690, 535]]]) {
    await page.mouse.click(...from);
    await page.keyboard.down('Shift');
    await page.mouse.click(...to);
    await page.keyboard.up('Shift');
    await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
    await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  }
  await expect(panel.getByRole('listitem')).toHaveText(['1 · Transformação', '2 · Transformação']);
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  const intermediate = (id, predicate) => expect.poll(async () => {
    const frame = (await renderedObjects(page)).find(o => o.id === id);
    return !!frame && predicate(frame);
  }).toBe(true);
  await intermediate('photo-b', o => o.x > 250 && o.x < 630);
  await page.keyboard.press('PageDown');
  await intermediate('model-b', o => o._spCamera?.[0] > 5 && o._spCamera?.[0] < 80);
  await intermediate('model-b', o => o.x === 620 && o.camera?.[0] === 85);
});

test('animates between two copies of a pressure-sensitive stroke', async ({ page }) => {
  const stroke = { t: 'ink', pts: [260, 300, 330, 300, 360, 325], pr: [.25, .8, .5], w: 5, c: 'p2' };
  const target = { ...stroke, id: 'target', pts: [600, 300, 670, 300, 700, 325] };
  await importBoard(page, manualFixture([{ ...stroke, id: 'start' }, target]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await openVisualSteps(page);
  await page.mouse.click(320, 300);
  await page.keyboard.down('Shift');
  await page.mouse.click(660, 300);
  await page.keyboard.up('Shift');
  await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const stroke = (await renderedObjects(page)).find(o => o.id === 'target');
    return stroke?.pts[0] > 270 && stroke.pts[0] < 590 && stroke.pr[1] === .8;
  }).toBe(true);
});

test('morphs a rectangle into an ellipse by deforming the contour', async ({ page }) => {
  await selectSolidFill(page);
  await drawSolidRect(page, 270, 260);
  await page.getByTitle('Elipse', { exact: true }).click();
  await page.mouse.move(590, 260);
  await page.mouse.down();
  await page.mouse.move(690, 360, { steps: 8 });
  await page.mouse.up();
  const objects = (await docState(page)).pages[0].objects;
  expect(objects.map(o => o.s)).toEqual(['rect', 'ellipse']);

  const panel = await openVisualSteps(page);
  await page.mouse.click(315, 300);
  await page.keyboard.down('Shift');
  await page.mouse.click(640, 310);
  await page.keyboard.up('Shift');
  await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  // Capture the short midpoint in the browser rather than between remote calls.
  await page.evaluate(id => {
    window.contourMidpoint = new Promise(resolve => {
      const deadline = performance.now()+4000;
      function sample(now) {
        const frame = window.lousaAnim.animDisplay()?.list.find(o => o.id === id);
        if (frame?._presentContour?.s === 'poly') {
          const {pts} = frame._presentContour;
          const area = Math.abs(pts.reduce((sum,[x,y],i) => {
            const [nx,ny] = pts[(i+1)%pts.length];
            return sum+x*ny-y*nx;
          },0))/2;
          const fraction = area/((frame.x2-frame.x1)*(frame.y2-frame.y1));
          if (fraction > .815 && fraction < .97) return resolve(true);
        }
        if (now >= deadline) return resolve(false);
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  },objects[1].id);
  await page.keyboard.press('PageDown');
  expect(await page.evaluate(() => window.contourMidpoint)).toBe(true);
  await expect.poll(async () => {
    const settled = (await renderedObjects(page)).find(o => o.id === objects[1].id);
    return settled?.s === 'ellipse' && settled.x1 === objects[1].x1 && !settled._presentContour;
  }).toBe(true);
  expect(await canvasPixel(page, 640, 310)).not.toEqual(await canvasPixel(page, 594, 264));
});

test('morphs two independently sampled freehand loops with different directions and pressure', async ({ page }) => {
  const square = { id: 'square', t: 'ink', pts: [230, 245, 330, 245, 330, 345, 230, 345, 230, 245],
    pr: [.3, .82, .58, .49, .3], w: 6, c: 'p2' };
  const circle = { id: 'circle', t: 'ink', pts: Array.from({length: 25}, (_, i) => {
    const angle = Math.PI / 4 - Math.PI * 2 * i / 24;
    return [650 + 55 * Math.cos(angle), 300 + 55 * Math.sin(angle)];
  }).flat(), w: 7, c: 'p2' };
  await importBoard(page, manualFixture([square, circle]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await openVisualSteps(page);
  await page.mouse.click(230, 275);
  await page.keyboard.down('Shift');
  await page.mouse.click(circle.pts[0], circle.pts[1]);
  await page.keyboard.up('Shift');
  await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');

  const circleFrame = async () => (await renderedObjects(page)).find(o => o.id === 'circle');
  await expect.poll(async () => {
    const frame = await circleFrame();
    if (!frame?.pr || frame.pts.length < 80) return false;
    const { pts, pr } = frame;
    return pts[0] > 260 && pts[0] < 640 && pts[0] === pts.at(-2) && pts[1] === pts.at(-1) &&
      pr.length * 2 === pts.length && pr[0] === pr.at(-1) && Math.max(...pr) - Math.min(...pr) > .025;
  }).toBe(true);
  await expect.poll(async () => (await circleFrame())?.pts).toEqual(circle.pts);
  expect((await circleFrame()).pr).toBeUndefined();
  await page.keyboard.press('PageUp');
  await expect.poll(async () => (await renderedObjects(page)).find(o => o.id === 'square')?.pr).toEqual(square.pr);
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects[0].pts).toEqual(square.pts);
  expect(saved.doc.pages[0].objects[1].pts).toEqual(circle.pts);
  expect(saved.doc.pages[0].objects[1].stMorph).toMatchObject({ from: 'square', t: 0, ease: 'smooth', visualAction: expect.any(String) });
});

async function createVisualMorph(page, from, to) {
  const panel = await openVisualSteps(page);
  await page.mouse.click(...from);
  await page.keyboard.down('Shift');
  await page.mouse.click(...to);
  await page.keyboard.up('Shift');
  await panel.getByRole('button', { name: 'Mover entre passos…', exact: true }).click();
  return panel;
}

test('morphs a pen outline into a filled native shape with a gradual fill', async ({ page }) => {
  const drawing = { id: 'sketch', t: 'ink', pts: [235, 245, 330, 255, 324, 348, 239, 337, 235, 245],
    pr: [.33, .61, .75, .48, .33], c: 'p2', w: 5 };
  const shape = { id: 'native', t: 'shape', s: 'ellipse', x1: 600, x2: 730, y1: 250, y2: 380,
    c: 'p2', w: 6, fill: 'solid' };
  await importBoard(page, manualFixture([drawing, shape]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await createVisualMorph(page, [238, 280], [665, 315]);
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  const observeBetween = () => page.evaluate(() => {
    window.fillMidpoint = new Promise(resolve => {
      const deadline = performance.now()+4000;
      function sample(now) {
        const frame = window.lousaAnim.animDisplay()?.list || [];
        const contour = frame.find(o => o.id === 'native' && o.t === 'ink');
        const fill = frame.find(o => o.id === 'morph-fill~native');
        if (contour && fill && contour.pts[0] > 300 && contour.pts[0] < 620 &&
            fill._alpha > .12 && fill._alpha < .9 && contour._alpha === 1) return resolve(true);
        if (now >= deadline) return resolve(false);
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  });
  await observeBetween();
  await page.keyboard.press('PageDown');
  expect(await page.evaluate(() => window.fillMidpoint)).toBe(true);
  await expect.poll(async () => (await renderedObjects(page)).some(o => o.id === 'native' && o.s === 'ellipse')).toBe(true);
  await observeBetween();
  await page.keyboard.press('PageUp');
  expect(await page.evaluate(() => window.fillMidpoint)).toBe(true);
  await expect.poll(async () => (await renderedObjects(page)).find(o => o.id === 'sketch')?.pts).toEqual(drawing.pts);
});

const motionText = (id, x, s, math = false) => ({ id, t: 'text', x, y: 240, s, fs: 58, c: '#e11946', font: 'sans', math });

async function observeGlyphsCrossing(page) {
  await page.evaluate(() => {
    const canvas = document.querySelector('#board');
    const s = canvas.width / innerWidth;
    const ctx = canvas.getContext('2d');
    window.glyphsCrossed = new Promise(resolve => {
      const started = performance.now();
      function sample() {
        const pixels = ctx.getImageData(345*s,225*s,200*s,110*s).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 160 && pixels[i+1] < 100 && pixels[i+2] < 130) count++;
        }
        if (count > 40) return resolve(true);
        if (performance.now() - started > 2200) return resolve(false);
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
  });
  await page.keyboard.press('PageDown');
  expect(await page.evaluate(() => window.glyphsCrossed)).toBe(true);
}

test('moves shared glyphs from a plain label into a formula', async ({ page }) => {
  await importBoard(page, manualFixture([motionText('plain', 215, 'x+1'), motionText('formula', 655, 'x+1', true)]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await createVisualMorph(page, [240, 263], [688, 263]);
  await expect(page.getByText('Os caracteres em comum acompanham', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await observeGlyphsCrossing(page);
});

test('automatically matches formula terms and accepts a morph without manual pairs', async ({ page }) => {
  await importBoard(page, manualFixture([motionText('left', 215, 'x+1', true), motionText('right', 655, 'x+2', true)]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await createVisualMorph(page, [240, 263], [685, 263]);
  await expect(page.getByText('Os termos em comum são associados automaticamente', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  expect((await docState(page)).pages[0].objects[1].stMorph).toMatchObject({ from: 'left', t: 0, ease: 'smooth', visualAction: expect.any(String) });
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await observeGlyphsCrossing(page);
});

test('aligns an embedded image and a live model during a labeled dissolve', async ({ page }) => {
  const asset = await imageAsset();
  await importBoard(page, manualFixture([imageObject('source', 220, 230),liveModel('target', 640, 260, [32, 15])], { icon:asset }));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(2);
  const panel = await createVisualMorph(page, [265, 275], [700, 335]);
  await expect(page.getByText('Os objetos se alinham e o destino', { exact:false })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [source,target] = await renderedObjects(page);
    return source?.t === 'img' && target?.t === 'spatial' && target._alpha > .1 && target._alpha < .9 &&
      Math.abs(source.x+source.w/2-target.x-target.w/2) < 1e-8 &&
      Math.abs(source.y+source.h/2-target.y-target.h/2) < 1e-8 &&
      Math.abs(source._alpha+target._alpha-1) < 1e-8;
  }).toBe(true);
  await expect.poll(async () => (await renderedObjects(page)).map(o => o.id)).toEqual(['target']);
});

test('replaces the entire connected 2D structure with a live 3D model and reopens the animation', async ({ page }) => {
  const objects = [
    atomGlyph('left', 240, 305), atomGlyph('right', 340, 305),
    { id:'bond', t:'bond', k:'cov', o:1, a:'left', b:'right' },
    liveModel('target', 625, 240, [35, 5])
  ];
  await importBoard(page, manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(4);
  const panel = await createVisualMorph(page, [240,305], [690,320]);
  await page.getByRole('button', { name: 'Aplicar ao passo' }).click();
  await expect(panel.getByRole('listitem')).toHaveText(['1 · Transformação']);
  const tags = (await docState(page)).pages[0].objects;
  expect(tags.slice(0,3).map(o => o.stOut)).toEqual([[0,1],[0,1],[0,1]]);
  expect(new Set(tags[3].stMorph.fromGroup)).toEqual(new Set(['left','right','bond']));
  await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const frame = await renderedObjects(page);
    const atom = frame.find(o => o.id === 'left'), bond = frame.find(o => o.id === 'bond');
    const live = frame.find(o => o.id === 'target');
    return atom?.x > 255 && atom?._alpha > .1 && atom._alpha < .9 &&
      bond?._alpha === atom._alpha && live?._alpha > .1 && live._alpha < .9;
  }).toBe(true);
  await expect.poll(async () => (await renderedObjects(page)).map(o => o.id)).toEqual(['target']);
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  await importBoard(page,saved);
  await page.getByRole('button', { name:'Substituir o quadro atual' }).click();
  const reopened = await openVisualSteps(page);
  await reopened.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
  await page.keyboard.press('PageDown');
  await expect.poll(async () => (await renderedObjects(page)).map(o => o.id)).toEqual(['target']);
  await page.keyboard.press('PageUp');
  await expect.poll(async () => (await renderedObjects(page)).map(o => o.id).sort()).toEqual(['bond','left','right']);
});

function objectPositions(group) {
  return group.map(o => ({ id:o.id, t:o.t, x:o.x, y:o.y }));
}

async function observeMoleculeFrames(page,key) {
  await page.evaluate(() => {
    const read = () => {
      const { STEP, animDisplay } = window.lousaAnim;
      const list = animDisplay()?.list || [];
      const frame = list.find(o => o.t === 'fxg' && o.geometry?.dots);
      if (!frame) return null;
      const plan = [...STEP.motion.targets.values()].find(move => move.molecule)?.molecule;
      const a = frame.geometry.dots.map(dot => frame.view.point(dot.p).slice(0,3));
      if (a.length !== plan.atoms.length || !frame.geometry.rods.length) return null;
      const x0 = plan.atoms[0].source.x, x1 = plan.atoms[0].target[0];
      const k = (a[0][0]-x0)/(x1-x0);
      const error = a.reduce((max,p,i) => {
        const {source,target} = plan.atoms[i], start = [source.x,source.y,0];
        return Math.max(max,...p.map((v,j) => Math.abs(v-(start[j]+(target[j]-start[j])*k))));
      },0);
      const rodError = frame.geometry.rods.length === plan.rods.length ? Math.max(...frame.geometry.rods.map((rod,i) => {
        const ref = plan.rods[i], p = frame.view.point(rod.p), q = frame.view.point(rod.q);
        return Math.max(...ref.from.map((v,j) => Math.abs(p[j]-(v+(ref.a[j]-v)*k))),
          ...ref.to.map((v,j) => Math.abs(q[j]-(v+(ref.b[j]-v)*k))));
      })) : Infinity;
      const canvas = document.querySelector('#board'), scale = canvas.width / innerWidth;
      const [x,y] = a[0];
      const sample = canvas.getContext('2d').getImageData(x*scale,y*scale,1,1).data;
      const corner = canvas.getContext('2d').getImageData(1140*scale,450*scale,1,1).data;
      return {k,error,rodError,atoms:a.length,rods:frame.geometry.rods.length,items:list.length,
        painted:Math.hypot(sample[0]-corner[0],sample[1]-corner[1],sample[2]-corner[2])>25};
    };
    window.moleculeFrames = new Promise(resolve => {
      const frames = [];
      const start = performance.now();
      const sample = () => {
        const frame = read();
        if (frame) frames.push(frame);
        if (performance.now()-start > 2200) return resolve(frames);
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  });
  await page.keyboard.press(key);
  return page.evaluate(() => window.moleculeFrames);
}

test('tracks all atoms and bonds from Lewis to a model inserted with the actual 3D tool', async ({ page }) => {
  const oxygen = {...atomGlyph('oxygen',285,290),el:'O'};
  const h1 = {...atomGlyph('first-h',222,351),el:'H'};
  const h2 = {...atomGlyph('second-h',372,332),el:'H'};
  const objects = [oxygen,h1,h2,
    {id:'bond-1',t:'bond',a:oxygen.id,b:h1.id,k:'cov',o:1},
    {id:'bond-2',t:'bond',a:oxygen.id,b:h2.id,k:'cov',o:1}];
  await importBoard(page,manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(5);
  await page.locator('[data-tool="select"]').click();
  await page.mouse.click(oxygen.x,oxygen.y);
  await page.locator('#rb-cube').click();
  await page.getByRole('button',{name:'Inserir modelo 3D',exact:true}).click();
  const model = (await docState(page)).pages[0].objects.find(o => o.t === 'spatial');
  expect(new Set(model.sites.map(s => s.sourceAtomId))).toEqual(new Set([oxygen.id,h1.id,h2.id]));
  const panel = await createVisualMorph(page,[oxygen.x,oxygen.y],[model.x+model.w*.2,model.y+model.h*.5]);
  await expect(page.getByText('Cada átomo e ligação se move', {exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Aplicar ao passo'}).click();
  const plan = (await docState(page)).pages[0].objects.find(o => o.id === model.id).stMorph;
  expect(new Map(plan.atomPairs)).toEqual(new Map(model.sites.map(site => [site.sourceAtomId,site.id])));
  await panel.getByRole('button',{name:'Ensaiar com PgDn / PgUp'}).click();
  const forward = await observeMoleculeFrames(page,'PageDown');
  expect(forward.some(frame => frame.k>.27 && frame.k<.85 && frame.items===1 && frame.atoms===3 &&
    frame.rods===4 && frame.error<1e-6 && frame.rodError<1e-6 && frame.painted)).toBe(true);
  await expect.poll(async () => (await renderedObjects(page)).map(o => o.t)).toEqual(['spatial']);
  const [landed] = await renderedObjects(page);
  expect({x:landed.x,y:landed.y,camera:landed.camera,sites:landed.sites,edges:landed.edges}).toEqual(
    {x:model.x,y:model.y,camera:model.camera,sites:model.sites,edges:model.edges});
  const targetProjection = () => page.evaluate(() =>
    [...window.lousaAnim.STEP.motion.targets.values()][0].molecule.atoms.map(a => a.target));
  const beforeOrbit = await targetProjection();
  await page.locator('[data-tool="hand"]').click();
  await page.mouse.move(model.x+model.w*.4,model.y+model.h*.5);
  await page.mouse.down();
  await page.mouse.move(model.x+model.w*.4+55,model.y+model.h*.5+16,{steps:6});
  await page.mouse.up();
  const backward = await observeMoleculeFrames(page,'PageUp');
  const afterOrbit = await targetProjection();
  expect(Math.max(...afterOrbit.map((p,i) => Math.hypot(p[0]-beforeOrbit[i][0],p[1]-beforeOrbit[i][1])))).toBeGreaterThan(5);
  expect(backward.some(frame => frame.k>.1 && frame.k<.9 && frame.items===1)).toBe(true);
  await expect.poll(async () => objectPositions(await renderedObjects(page))).toEqual(objectPositions(objects));
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  await importBoard(page,saved);
  await page.getByRole('button',{name:'Substituir o quadro atual'}).click();
  const reopened = await openVisualSteps(page);
  await reopened.getByRole('button',{name:'Ensaiar com PgDn / PgUp'}).click();
  const replay = await observeMoleculeFrames(page,'PageDown');
  expect(replay.some(frame => frame.atoms===3 && frame.rods===4)).toBe(true);
});

function legacyDoubleBondModel() {
  return {...liveModel('legacy',650,235,[37,24]),unit:45,
    sites:[
      {id:'O1',el:'O',p:[1.2,0,0],c:'#ff2929',r3:.42},
      {id:'C1',el:'C',p:[-1.2,0,0],c:'#36324a',r3:.52}
    ],
    edges:[['C1','O1',{kind:'cov',order:2,side:[0,1,0]}]]
  };
}
const doubleBondSource = order => [
  atomGlyph('carbon',245,290), {...atomGlyph('oxygen',390,301),el:'O'},
  {id:'bond',t:'bond',a:'carbon',b:'oxygen',k:'cov',o:order}
];

test('matches an older model and keeps both tracks of its double bond in Canvas fallback', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind,...args) {
      return /^webgl/.test(kind) ? null : original.call(this,kind,...args);
    };
  });
  await page.reload();
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const model=legacyDoubleBondModel();
  await importBoard(page,manualFixture([...doubleBondSource(2),model]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(4);
  const panel = await createVisualMorph(page,[245,290],[720,305]);
  await expect(page.getByText('Cada átomo e ligação se move',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Aplicar ao passo'}).click();
  const target = (await docState(page)).pages[0].objects.at(-1);
  expect(new Map(target.stMorph.atomPairs)).toEqual(new Map([['carbon','C1'],['oxygen','O1']]));
  await panel.getByRole('button',{name:'Ensaiar com PgDn / PgUp'}).click();
  const frames = await observeMoleculeFrames(page,'PageDown');
  expect(frames.some(frame => frame.atoms===2 && frame.rods===4 && frame.k>.27 && frame.k<.86 &&
    frame.rodError<1e-6 && frame.painted)).toBe(true);
});

test('uses the dissolve when the elements match but the bond order differs', async ({ page }) => {
  await importBoard(page,manualFixture([...doubleBondSource(1),legacyDoubleBondModel()]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(4);
  await createVisualMorph(page,[245,290],[720,305]);
  await expect(page.getByText('Os objetos se alinham e o destino',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Aplicar ao passo'}).click();
  expect((await docState(page)).pages[0].objects.at(-1).stMorph.atomPairs).toBeUndefined();
});

function combustionFixture(expanded) {
  const objects = [];
  const add = (kind, x, y, key) => {
    const atoms = [], bonds = [];
    // Compact drawings may intentionally use very different sizes for each species.
    const largeBenzene = expanded === false && kind === 'benzene';
    const scale = largeBenzene ? 1.5 : 1;
    const atom = (el, x0, y0) => {
      const id = key+'-a'+atoms.length;
      atoms.push({t:'atom',id,el,x:x+scale*x0,y:y+scale*y0,q:0,e:[],fs:largeBenzene ? 28 : 19});
      return id;
    };
    const bond = (a,b,o=1) => bonds.push({t:'bond',id:key+'-b'+bonds.length,a,b,k:'cov',o});
    if (kind === 'benzene') {
      const carbons = [], hydrogens = [];
      for (let i=0; i<6; i++) {
        const a = i*Math.PI/3;
        carbons.push(atom('C',28*Math.cos(a),28*Math.sin(a)));
        hydrogens.push(atom('H',56*Math.cos(a),56*Math.sin(a)));
      }
      carbons.forEach((id,i) => { bond(id,carbons[(i+1)%6],i%2+1); bond(id,hydrogens[i]); });
    } else if (kind === 'oxygen') {
      bond(atom('O',-23,0),atom('O',23,0),2);
    } else if (kind === 'carbon dioxide') {
      const c = atom('C',0,0);
      bond(c,atom('O',-37,0),2);
      bond(c,atom('O',37,0),2);
    } else {
      const o = atom('O',0,-10);
      bond(o,atom('H',-28,18));
      bond(o,atom('H',28,18));
    }
    objects.push(...atoms,...bonds);
  };
  if (expanded === 'screenshot') {
    // The user's compounds form four columns of different heights around a short arrow.
    add('benzene',167,304,'r-benzene-0');
    add('benzene',167,555,'r-benzene-1');
    for (let i=0; i<15; i++) add('oxygen',386.5,85+55.7*i,'r-oxygen-'+i);
    for (let i=0; i<12; i++) add('carbon dioxide',861.5,250+45*i,'p-co2-'+i);
    for (let i=0; i<6; i++) add('water',1093.3,344+51.3*i,'p-water-'+i);
  } else if (expanded === 'partial') {
    add('benzene',240,350,'r-benzene');
    for (let i=0; i<3; i++) add('oxygen',430,270+i*78,'r-oxygen-'+i);
    for (let i=0; i<5; i++) add('carbon dioxide',750+(i%2)*118,270+Math.floor(i/2)*70,'p-co2-'+i);
    for (let i=0; i<4; i++) add('water',985+(i%2)*102,310+Math.floor(i/2)*72,'p-water-'+i);
  } else if (expanded) {
    for (let i=0; i<2; i++) add('benzene',260+i*155,130,'r-benzene-'+i);
    for (let i=0; i<15; i++) add('oxygen',190+(i%4)*112,245+Math.floor(i/4)*109,'r-oxygen-'+i);
    for (let i=0; i<12; i++) add('carbon dioxide',750+(i%4)*118,136+Math.floor(i/4)*109,'p-co2-'+i);
    for (let i=0; i<6; i++) add('water',750+(i%4)*118,463+Math.floor(i/4)*109,'p-water-'+i);
  } else {
    add('benzene',240,350,'r-benzene');
    add('oxygen',430,350,'r-oxygen');
    add('carbon dioxide',785,350,'p-co2');
    add('water',940,350,'p-water');
  }
  const [x1,x2,y] = expanded === 'screenshot' ? [555,672,467] : [560,670,350];
  objects.push({t:'shape',id:'reaction-arrow',s:'arrow',x1,x2,y1:y,y2:y,c:'p1',w:4,fill:'none'});
  const fixture = manualFixture(objects);
  if (expanded === 'screenshot') fixture.doc.pages[0].view = {s:.72,ox:60,oy:30};
  return fixture;
}

function checkCombustionMapping(objects) {
  const atoms = new Map(objects.filter(o => o.t === 'atom').map(o => [o.id,o]));
  const reactants = [...atoms.values()].filter(o => o.stOut);
  const products = [...atoms.values()].filter(o => o.stIn);
  expect(reactants).toHaveLength(54);
  expect(products).toHaveLength(54);
  expect(new Set(products.map(o => o.mf))).toEqual(new Set(reactants.map(o => o.id)));
  expect(products.every(o => atoms.get(o.mf)?.el === o.el)).toBe(true);
  expect(objects.filter(o => o.t === 'bond' && o.stOut)).toHaveLength(39);
  expect(objects.filter(o => o.t === 'bond' && o.stIn)).toHaveLength(36);
  return {reactants,products};
}

async function observeReaction(page,key) {
  await page.evaluate(() => {
    window.reactionFrames = new Promise(resolve => {
      const frames = [];
      const start = performance.now();
      const read = () => {
        const { STEP, animDisplay } = window.lousaAnim;
        const visible = animDisplay()?.list || [];
        const mapped = visible.filter(o => o.t === 'atom' && Number.isFinite(o._f));
        if (mapped.length && STEP.dur) {
          frames.push({mapped:mapped.length,moving:mapped.filter(o => o._f>.08 && o._f<.92).length,
            visible:visible.filter(o => o.t === 'atom').length});
        }
        if (performance.now()-start > 1650) return resolve(frames);
        requestAnimationFrame(read);
      };
      requestAnimationFrame(read);
    });
  });
  await page.keyboard.press(key);
  return page.evaluate(() => window.reactionFrames);
}

test('includes all selected rows and maps all 54 combustion atoms in staggered waves', async ({ page }) => {
  const fixture = combustionFixture(true);
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(fixture.doc.pages[0].objects.length);
  const panel = await openVisualSteps(page);
  await page.keyboard.press('Control+a');
  await expect(panel.getByText('54 → 54 · C₁₂H₁₂O₃₀ → C₁₂H₁₂O₃₀',{exact:false})).toBeVisible();
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();
  const {reactants,products} = checkCombustionMapping((await docState(page)).pages[0].objects);
  await panel.getByRole('button',{name:'Ensaiar com PgDn / PgUp'}).click();
  const visibleIds = async () => (await renderedObjects(page)).filter(o => o.t === 'atom').map(o => o.id).sort();
  const ids = atoms => atoms.map(o => o.id).sort();
  await expect.poll(visibleIds).toEqual(ids(reactants));
  // The speed control changes rehearsal speed without changing wave membership.
  await page.evaluate(() => { window.lousaAnim.ACLK.speed = 3; });
  const forward = await observeReaction(page,'PageDown');
  expect(forward.some(f => f.mapped===54 && f.moving>=8)).toBe(true);
  expect(Math.max(...forward.map(f => f.moving))).toBeLessThanOrEqual(24);
  expect(forward.every(f => f.visible===54)).toBe(true);
  await expect.poll(visibleIds,{timeout:10000}).toEqual(ids(products));
  const backward = await observeReaction(page,'PageUp');
  expect(backward.some(f => f.mapped===54 && f.moving>0)).toBe(true);
  await expect.poll(visibleIds,{timeout:10000}).toEqual(ids(reactants));
});

async function expectCombustionCoefficients(dialog) {
  await expect(dialog.getByRole('spinbutton')).toHaveCount(4);
  for (const [name,count] of [['Reagentes C₆H₆','2'],['Reagentes O₂','15'],['Produtos CO₂','12'],['Produtos H₂O','6']])
    await expect(dialog.getByRole('spinbutton',{name})).toHaveValue(count);
  await expect(dialog.getByText('54 = 54 · C₁₂H₁₂O₃₀',{exact:false})).toBeVisible();
}

function moleculeCoordinates(objects, center) {
  const bonds = objects.filter(o => o.t === 'bond');
  const ids = new Set([center.id]);
  for (const id of ids) {
    for (const {a,b} of bonds) {
      if (a === id) ids.add(b);
      if (b === id) ids.add(a);
    }
  }
  const atoms = objects.filter(o => o.t === 'atom' && ids.has(o.id));
  const left = Math.min(...atoms.map(o => o.x)), top = Math.min(...atoms.map(o => o.y));
  return atoms.map(({el,x,y,fs}) => [el,(x-left).toFixed(6),(y-top).toFixed(6),fs]).sort();
}

test('calculates compact combustion coefficients and preserves each species scale on the expanded page', async ({ page }) => {
  const fixture = combustionFixture(false);
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(fixture.doc.pages[0].objects.length);
  const before = (await docState(page)).pages[0];
  const panel = await openVisualSteps(page);
  await page.mouse.click(615,350);
  await expect(panel.getByText('14 → 6',{exact:false})).toBeVisible();
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Coeficientes da reação'});
  const create = dialog.getByRole('button',{name:'Criar página da reação'});
  await expectCombustionCoefficients(dialog);
  await expect(create).toBeEnabled();
  await create.click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  const [original,expanded] = (await docState(page)).pages;
  expect(original).toEqual(before);
  expect(expanded.stops).toHaveLength(1);
  const {reactants,products} = checkCombustionMapping(expanded.objects);
  const benzene = original.objects.find(o => o.id === 'r-benzene-a0');
  const co2 = original.objects.find(o => o.id === 'p-co2-a0');
  expect(moleculeCoordinates(expanded.objects,reactants.find(o => o.el === 'C')))
    .toEqual(moleculeCoordinates(original.objects,benzene));
  expect(moleculeCoordinates(expanded.objects,products.find(o => o.el === 'C')))
    .toEqual(moleculeCoordinates(original.objects,co2));
  await panel.getByRole('button',{name:'Ensaiar com PgDn / PgUp'}).click();
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 1');
  await page.keyboard.press('Escape');
  const saved = await saveBoard(page);
  checkCombustionMapping(saved.doc.pages[1].objects);
});

test('groups detected duplicate species before calculating reaction coefficients', async ({ page }) => {
  const fixture = combustionFixture('partial');
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(fixture.doc.pages[0].objects.length);
  const before = (await docState(page)).pages[0];
  const panel = await openVisualSteps(page);
  await page.mouse.click(615,350);
  await expect(panel.getByText('18 → 27',{exact:false})).toBeVisible();
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Coeficientes da reação'});
  await expectCombustionCoefficients(dialog);
  await dialog.getByRole('button',{name:'Criar página da reação'}).click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  const [original,expanded] = (await docState(page)).pages;
  expect(original).toEqual(before);
  checkCombustionMapping(expanded.objects);
});

test('automatically includes all molecules in the photographed combustion layout from the arrow alone', async ({ page }) => {
  const fixture = combustionFixture('screenshot');
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(fixture.doc.pages[0].objects.length);
  const panel = await openVisualSteps(page);
  const {view:{s,ox,oy},objects} = (await docState(page)).pages[0];
  const arrow = objects.find(o => o.id === 'reaction-arrow');
  await page.mouse.click((arrow.x1+arrow.x2)/2*s+ox,arrow.y1*s+oy);
  await expect(panel.getByText('54 → 54 · C₁₂H₁₂O₃₀ → C₁₂H₁₂O₃₀',{exact:false})).toBeVisible();
  await expect(panel.getByText('2 C₆H₆ + 15 O₂ → 12 CO₂ + 6 H₂O',{exact:true})).toBeVisible();
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Coeficientes da reação'})).toHaveCount(0);
  await expect(page.locator('#pgLabel')).toHaveText('1 / 1');
  checkCombustionMapping((await docState(page)).pages[0].objects);
});

test('keeps atom detection local when two reaction arrows share a page', async ({ page }) => {
  const atom = (id,el,x,y) => ({id,t:'atom',el,x,y,q:0,e:[],fs:20});
  const arrow = (id,y) => ({id,t:'shape',s:'arrow',x1:560,x2:670,y1:y,y2:y,c:'p1',w:4,fill:'none'});
  const objects = [
    atom('first-before','H',320,350), arrow('first-arrow',350), atom('first-after','H',810,350),
    atom('second-before','N',320,475), arrow('second-arrow',475), atom('second-after','N',810,475),
  ];
  await importBoard(page,manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(objects.length);
  const panel = await openVisualSteps(page);
  await page.mouse.click(615,350);
  await expect(panel.getByText('1 → 1 · H → H',{exact:false})).toBeVisible();
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();
  const authored = (await docState(page)).pages[0].objects;
  expect(authored.find(o => o.id === 'first-after').mf).toBe('first-before');
  expect(authored.slice(3)).toEqual(objects.slice(3));
});

test('includes off-axis reaction rows inside a frame containing one arrow', async ({ page }) => {
  const fixture = combustionFixture(true);
  const objects = fixture.doc.pages[0].objects;
  objects.unshift({t:'shape',s:'rect',id:'reaction-frame',x1:115,y1:65,x2:1235,y2:720,
    c:'p0',w:2,fill:'none'});
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(objects.length);
  const panel = await openVisualSteps(page);
  await page.mouse.click(615,350);
  await expect(panel.getByText('54 → 54 · C₁₂H₁₂O₃₀ → C₁₂H₁₂O₃₀',{exact:false})).toBeVisible();
});

function snappingRect(id, x1, y1, x2, y2) {
  return { id, t: 'shape', s: 'rect', x1, y1, x2, y2, c: 'p1', w: 3, fill: 'solid' };
}

async function openSnappingFixture(page, objects) {
  await importBoard(page, manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(objects.length);
  await page.locator('[data-tool="select"]').click();
}

const liveGuides = page => page.evaluate(() => window.lousaAnim.S.guides);
const authoredRect = async (page, id) => (await docState(page)).pages[0].objects.find(o => o.id === id);

async function startBoardDrag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 8 });
}

function expectEqualGapGuides(guides) {
  const gaps = guides.filter(g => g.kind === 'gap');
  expect(gaps).toHaveLength(2);
  const length = g => Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
  expect(length(gaps[0])).toBeGreaterThan(0);
  expect(length(gaps[0])).toBeCloseTo(length(gaps[1]), 5);
}

test('smart snapping aligns to a nearby center, ignores offscreen targets and releases with Alt', async ({ page }) => {
  const moving = snappingRect('moving', 230, 420, 280, 480);
  const nearby = snappingRect('nearby', 525, 235, 615, 315);
  const offscreen = snappingRect('offscreen', 535, 1000, 597, 1060);
  await openSnappingFixture(page, [moving, nearby, offscreen]);
  await startBoardDrag(page, [255, 450], [566, 375]);

  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 545, x2: 595, y1: 345 });
  const guides = await liveGuides(page);
  const center = guides.find(g => g.x1 === 570 && g.x2 === 570);
  expect(center).toBeDefined();
  expect(Math.min(center.y1, center.y2)).toBeGreaterThan(0);
  expect(Math.max(center.y1, center.y2)).toBeLessThan(800);

  // Retain the target just past the acquisition radius, then release immediately on Alt.
  await page.mouse.move(562, 375);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 545, x2: 595 });
  await page.keyboard.down('Alt');
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 537, x2: 587 });
  await page.mouse.move(567, 375);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 542, x2: 592, y1: 345 });
  expect(await liveGuides(page)).toEqual([]);
  await page.keyboard.up('Alt');
  await page.mouse.move(566, 375);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 545, x2: 595 });
  await page.mouse.up();
  expect(await liveGuides(page)).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await authoredRect(page, 'moving')).toEqual(moving);

  await page.keyboard.down('Alt');
  await startBoardDrag(page, [255, 450], [566, 375]);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 541, x2: 591 });
  expect(await liveGuides(page)).toEqual([]);
  await page.keyboard.up('Alt');
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 545, x2: 595 });
  await page.mouse.up();
});

test('smart snapping centers an object between two others and shows the two equal gaps', async ({ page }) => {
  await openSnappingFixture(page, [
    snappingRect('left', 280, 300, 340, 360),
    snappingRect('right', 640, 300, 700, 360),
    snappingRect('moving', 440, 500, 500, 560),
  ]);
  await startBoardDrag(page, [470, 530], [494, 333]);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 460, x2: 520, y1: 300, y2: 360 });
  const guides = await liveGuides(page);
  expectEqualGapGuides(guides);
  const gap = guides.find(g => g.kind === 'gap');
  await expect.poll(() => page.evaluate(({x1,x2,y1}) => {
    const canvas = document.querySelector('#board'), scale = canvas.width/innerWidth;
    const data = canvas.getContext('2d').getImageData(
      Math.round((x1+x2)/2*scale),Math.floor(y1*scale)-2,1,5).data;
    return data.some((red,i) => i%4 === 0 && data[i+1] > red+30 && data[i+1] > data[i+2]);
  },gap)).toBe(true);
  await page.mouse.up();
  expect(await liveGuides(page)).toEqual([]);
});

test('smart snapping extends a column by the same vertical gap', async ({ page }) => {
  await openSnappingFixture(page, [
    snappingRect('upper', 580, 240, 640, 290),
    snappingRect('lower', 580, 367, 640, 417),
    snappingRect('moving', 330, 520, 390, 570),
  ]);
  await startBoardDrag(page, [360, 545], [613, 523]);
  expect(await authoredRect(page, 'moving')).toMatchObject({ x1: 580, y1: 494, x2: 640, y2: 544 });
  expectEqualGapGuides(await liveGuides(page));
  await page.mouse.up();
});

test('smart snapping uses the bounds of an entire multi-selection', async ({ page }) => {
  await openSnappingFixture(page, [
    snappingRect('moving-left', 220, 360, 280, 420),
    snappingRect('moving-right', 370, 360, 430, 420),
    snappingRect('anchor', 615, 265, 695, 325),
  ]);
  await page.mouse.click(250, 390);
  await page.keyboard.down('Shift');
  await page.mouse.click(400, 390);
  await page.keyboard.up('Shift');
  await startBoardDrag(page, [250, 390], [576, 390]);
  expect(await authoredRect(page, 'moving-left')).toMatchObject({ x1: 550, y1: 360 });
  expect(await authoredRect(page, 'moving-right')).toMatchObject({ x1: 700, y1: 360 });
  expect((await liveGuides(page)).some(g => g.x1 === 655 && g.x2 === 655)).toBe(true);
  await page.mouse.up();
});

test('smart snapping aligns differently sized text by its first baseline', async ({ page }) => {
  const text = (id, x, y, fs) => ({id,t:'text',s:'Chemistry',x,y,fs,c:'p0',font:'sans'});
  const small = text('small',240,480,20), large = text('large',630,300,42);
  await openSnappingFixture(page,[small,large]);
  const offset = fs => page.evaluate(size => {
    const context = document.createElement('canvas').getContext('2d');
    context.font = '500 '+size+'px "IBM Plex Sans", "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif';
    context.textBaseline = 'alphabetic';
    const ascent = context.measureText('M').fontBoundingBoxAscent;
    context.textBaseline = 'top';
    return size*.08+ascent-context.measureText('M').fontBoundingBoxAscent;
  },fs);
  const [smallOffset,largeOffset] = await Promise.all([offset(small.fs),offset(large.fs)]);
  const baseline = large.y+largeOffset;
  await startBoardDrag(page,[250,490],[444,Math.round(baseline-smallOffset+13)]);
  expect((await authoredRect(page,'small')).y+smallOffset).toBeCloseTo(baseline,6);
  expect((await liveGuides(page)).some(g => g.kind === 'baseline' && g.y1 === baseline)).toBe(true);
  await page.mouse.up();
});

test('smart snapping lines up connected molecules as whole structures', async ({ page }) => {
  const atom = (id,x,y) => ({id,t:'atom',el:'O',x,y,q:0,e:[],fs:26});
  const pair = (id,x,y,span = 70) => [
    atom(id+'-a',x,y), atom(id+'-b',x+span,y), {id,t:'bond',a:id+'-a',b:id+'-b',k:'cov',o:2}
  ];
  await openSnappingFixture(page,[...pair('moving',255,500),...pair('reference',595,250,90)]);
  await page.mouse.dblclick(255,500);
  await startBoardDrag(page,[255,500],[601,395]);
  expect(await authoredRect(page,'moving-a')).toMatchObject({x:605,y:395});
  expect(await authoredRect(page,'moving-b')).toMatchObject({x:675,y:395});
  expect(await authoredRect(page,'moving')).toMatchObject({a:'moving-a',b:'moving-b',o:2});
  expect((await liveGuides(page)).some(g => g.x1 === 640 && g.x2 === 640)).toBe(true);
  await page.mouse.up();
});

test('smart snapping keeps grid snapping active on an axis without an object match', async ({ page }) => {
  await openSnappingFixture(page,[
    snappingRect('moving',230,420,280,480),
    snappingRect('reference',525,235,615,315)
  ]);
  await page.keyboard.press('g');
  await startBoardDrag(page,[255,450],[566,372]);
  expect(await authoredRect(page,'moving')).toMatchObject({x1:545,y1:337.5});
  const guides = await liveGuides(page);
  expect(guides).toHaveLength(1);
  expect(guides[0]).toMatchObject({x1:570,x2:570});
  await page.mouse.up();
});


const quickAlignButton = page => page.getByRole('button', { name: 'Alinhar', exact: true });
const quickAlignMenu = page => page.getByRole('menu', { name: 'Alinhar', exact: true });
const quickAlignItem = (page, name) => quickAlignMenu(page).getByRole('menuitem', { name, exact: true });

test('quick align equalizes edge gaps between unequal objects and undoes in one step', async ({ page }) => {
  const left = { ...snappingRect('left', 230, 260, 290, 320), w: 2 };
  const middle = { ...snappingRect('middle', 373, 402, 493, 482), w: 8 };
  const right = { ...snappingRect('right', 710, 310, 810, 370), w: 4 };
  const locked = { ...snappingRect('locked', 540, 500, 590, 550), lock: true };
  await openSnappingFixture(page, [left, middle, right, locked]);
  await page.keyboard.press('Control+a');

  await quickAlignButton(page).click();
  await quickAlignItem(page, 'Igualar espaços na horizontal').click();

  const moved = { ...middle, x1: 439.5, x2: 559.5 };
  const aligned = [left, moved, right, locked];
  expect((await docState(page)).pages[0].objects).toEqual(aligned);
  const firstGap = (moved.x1 - moved.w / 2) - (left.x2 + left.w / 2);
  const secondGap = (right.x1 - right.w / 2) - (moved.x2 + moved.w / 2);
  expect(firstGap).toBeCloseTo(secondGap, 10);

  await page.keyboard.press('Control+z');
  expect((await docState(page)).pages[0].objects).toEqual([left, middle, right, locked]);
  await page.keyboard.press('Control+y');
  expect((await docState(page)).pages[0].objects).toEqual(aligned);
});

test('quick align treats connected components as rigid units when selecting atoms', async ({ page }) => {
  const atom = (id, x, y) => ({ id, t: 'atom', el: 'O', x, y, q: 0, e: [], fs: 26 });
  const stationary = [atom('left-a', 260, 290), atom('left-b', 330, 290),
    { id: 'left-bond', t: 'bond', a: 'left-a', b: 'left-b', k: 'cov', o: 2 }];
  const moving = [atom('right-a', 505, 480), atom('right-b', 595, 480),
    { id: 'right-bond', t: 'bond', a: 'right-a', b: 'right-b', k: 'cov', o: 1 }];
  await openSnappingFixture(page, [...stationary, ...moving]);

  await page.mouse.click(260, 290);
  await page.keyboard.down('Shift');
  await page.mouse.click(330, 290);
  await expect(quickAlignButton(page)).toHaveCount(0);
  await page.mouse.click(505, 480);
  await page.keyboard.up('Shift');
  await quickAlignButton(page).click();
  await quickAlignItem(page, 'Alinhar à esquerda').click();

  expect((await docState(page)).pages[0].objects).toEqual([
    ...stationary, { ...moving[0], x: 260 }, { ...moving[1], x: 350 }, moving[2]
  ]);
});

test('quick align menu responds to the keyboard without nudging or clearing the selection', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 800 });
  const left = snappingRect('left', 230, 250, 290, 310);
  const right = snappingRect('right', 390, 400, 490, 460);
  await openSnappingFixture(page, [left, right]);
  await page.keyboard.press('Control+a');

  const align = quickAlignButton(page);
  const first = quickAlignItem(page, 'Alinhar à esquerda');
  const center = quickAlignItem(page, 'Centralizar na horizontal');
  await expect(align).toBeVisible();
  await align.press('Enter');
  await expect(quickAlignMenu(page)).toBeVisible();
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(center).toBeFocused();
  expect((await docState(page)).pages[0].objects).toEqual([left, right]);

  await page.keyboard.press('Escape');
  await expect(quickAlignMenu(page)).toBeHidden();
  await expect(align).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect((await docState(page)).pages[0].objects).toEqual([
    { ...left, x1: 330, x2: 390 }, { ...right, x1: 310, x2: 410 }
  ]);
});

test('quick align spaces a column and aligns its bottom edges', async ({ page }) => {
  const top = snappingRect('top',275,250,335,300);
  const middle = snappingRect('middle',470,420,590,520);
  const bottom = snappingRect('bottom',730,590,810,655);
  await openSnappingFixture(page,[top,middle,bottom]);
  await page.keyboard.press('Control+a');

  await quickAlignButton(page).click();
  await quickAlignItem(page,'Igualar espaços na vertical').click();
  expect((await docState(page)).pages[0].objects).toEqual([
    top, {...middle,y1:395,y2:495}, bottom
  ]);

  await quickAlignButton(page).click();
  await quickAlignItem(page,'Alinhar à base').click();
  expect((await docState(page)).pages[0].objects).toEqual([
    {...top,y1:605,y2:655}, {...middle,y1:555,y2:655}, bottom
  ]);
});

test('keeps different molecular graphs with the same formula in separate coefficient rows', async ({ page }) => {
  const fixture = combustionFixture(false);
  const pg = fixture.doc.pages[0];
  pg.objects = pg.objects.filter(o => !o.id.startsWith('r-benzene'));
  const add = (id,y,elements,bonds) => {
    const atoms = elements.map((el,i) => ({
      t:'atom',id:id+'-a'+i,el,x:210+(i%3)*26,y:y+Math.floor(i/3)*19,q:0,e:[],fs:16
    }));
    pg.objects.push(...atoms,...bonds.map(([a,b],i) => ({
      t:'bond',id:id+'-b'+i,a:atoms[a].id,b:atoms[b].id,k:'cov',o:1
    })));
  };
  const atoms = ['C','C','O','H','H','H','H','H','H'];
  add('ethanol',235,atoms,[[0,1],[1,2],[0,3],[0,4],[0,5],[1,6],[1,7],[2,8]]);
  add('ether',415,atoms,[[0,2],[2,1],[0,3],[0,4],[0,5],[1,6],[1,7],[1,8]]);
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(pg.objects.length);
  const panel = await openVisualSteps(page);
  await page.mouse.click(615,350);
  await page.keyboard.press('Control+a');
  await panel.getByRole('button',{name:'Transformar reação',exact:true}).click();

  const dialog = page.getByRole('dialog',{name:'Coeficientes da reação'});
  await expect(dialog.getByRole('spinbutton',{name:/Reagentes C₂H₆O/})).toHaveCount(2);
  await expect(dialog.getByText('As estruturas não determinam uma única proporção.',{exact:false})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Criar página da reação'})).toBeDisabled();
});

async function openCalculator(page) {
  await page.getByRole('button', { name: 'Calculadora (C)', exact: true }).click();
  const calculator = page.getByRole('dialog', { name: 'Calculadora científica' });
  await expect(calculator).toBeVisible();
  return calculator;
}

test('calculator sends a picked constant as a single number', async ({ page }) => {
  const calculator = await openCalculator(page);
  await calculator.getByRole('button', { name: 'Constantes', exact: true }).click();
  await calculator.getByTitle('Constante de Planck', { exact: true }).click();
  await calculator.getByRole('button', { name: 'Levar para o quadro', exact: true }).click();

  const objects = (await docState(page)).pages[0].objects;
  expect(objects).toHaveLength(1);
  expect(objects[0]).toMatchObject({ t: 'text', s: '6,62607015 × 10⁻³⁴' });
});

test('calculator sends scientific arithmetic with the input exponent intact', async ({ page }) => {
  const calculator = await openCalculator(page);
  await calculator.focus();
  await page.keyboard.type('2e-3*4');
  await calculator.getByRole('button', { name: 'Levar para o quadro', exact: true }).click();

  const objects = (await docState(page)).pages[0].objects;
  expect(objects).toHaveLength(1);
  expect(objects[0]).toMatchObject({ t: 'text', s: '2×10⁻³×4 = 8 × 10⁻³' });
});

test('calculator never sends a previous result from cleared or invalid input', async ({ page }) => {
  const calculator = await openCalculator(page);
  const send = calculator.getByRole('button', { name: 'Levar para o quadro', exact: true });
  await calculator.focus();
  await page.keyboard.type('2+3');
  await send.click();
  const objects = (await docState(page)).pages[0].objects;
  expect(objects).toHaveLength(1);
  expect(objects[0]).toMatchObject({ t: 'text', s: '2+3 = 5' });

  await calculator.getByRole('button', { name: 'AC', exact: true }).click();
  await send.click();
  expect((await docState(page)).pages[0].objects).toEqual(objects);

  await calculator.focus();
  await page.keyboard.type('8/');
  await send.click();
  expect((await docState(page)).pages[0].objects).toEqual(objects);
});

async function pressCalculatorKeys(calculator, ...labels) {
  for (const label of labels) {
    await calculator.getByRole('button', { name: label, exact: true }).click();
  }
}

test('calculator TABLE follows the Casio key sequence and returns to the function with AC', async ({ page }) => {
  const calculator = await openCalculator(page);
  await pressCalculatorKeys(calculator, 'MODE', '3');
  const prompt = calculator.locator('.calc-step-label');
  await expect(prompt).toHaveText('f(X) =');
  await pressCalculatorKeys(calculator, 'ALPHA', ')', 'x²', '+', '□⁄□', '1', '▼', '2', '=');

  await expect(prompt).toHaveText('Início');
  await pressCalculatorKeys(calculator, '(−)', '1', '=');
  await expect(prompt).toHaveText('Fim');
  await pressCalculatorKeys(calculator, '1', '=');
  await expect(prompt).toHaveText('Passo');
  await pressCalculatorKeys(calculator, '0', '.', '5', '=');

  const table = calculator.getByRole('table', { name: 'TABLE', exact: true });
  await expect(table.getByRole('columnheader')).toHaveText(['#', 'X', 'f(X)']);
  await expect(table.locator('tbody td')).toHaveText([
    '−1', '1.5', '−0.5', '0.75', '0', '0.5', '0.5', '0.75', '1', '1.5',
  ]);
  await expect(calculator.getByRole('button', { name: 'Levar para o quadro', exact: true })).toBeDisabled();
  await pressCalculatorKeys(calculator, '▼', '▶');
  await expect(table.locator('.current')).toHaveText('0.75');

  await pressCalculatorKeys(calculator, 'AC');
  await expect(prompt).toHaveText('f(X) =');
  await expect(calculator.locator('#lexpr')).toContainText('X²');
});

test('calculator TABLE keeps undefined values in the grid and enforces the row limit', async ({ page }) => {
  const calculator = await openCalculator(page);
  await pressCalculatorKeys(calculator, 'MODE', '3', '1', '÷', 'ALPHA', ')', '=');
  await pressCalculatorKeys(calculator, '(−)', '1', '=', '1', '=', '1', '=');
  const table = calculator.getByRole('table', { name: 'TABLE', exact: true });
  await expect(table.locator('tbody td')).toHaveText(['−1', '−1', '0', 'Error', '1', '1']);

  await pressCalculatorKeys(calculator, 'AC', '=', '0', '=', '3', '0', '=', '1', '=');
  await expect(calculator.locator('#lexpr')).toHaveText(/Insufficient MEM ERROR/i);
});

test('calculator STAT uses FREQ to compute weighted one-variable results', async ({ page }) => {
  const calculator = await openCalculator(page);
  await pressCalculatorKeys(calculator, 'SHIFT', 'MODE', '▼', '3', '1');
  await pressCalculatorKeys(calculator, 'MODE', '2', '1');
  const table = calculator.getByRole('table', { name: 'STAT · 1-VAR', exact: true });
  await expect(table.getByRole('columnheader')).toHaveText(['#', 'X', 'FREQ']);

  await pressCalculatorKeys(calculator, '0', '=', '5', '=', '▲', '▲', '▶', '4', '=', '1', '=');
  await expect(table.getByRole('button', { name: 'X 1', exact: true })).toHaveText('0');
  await expect(table.getByRole('button', { name: 'X 2', exact: true })).toHaveText('5');
  await expect(table.getByRole('button', { name: 'FREQ 1', exact: true })).toHaveText('4');
  await expect(table.getByRole('button', { name: 'FREQ 2', exact: true })).toHaveText('1');

  await pressCalculatorKeys(calculator, 'AC', 'SHIFT', '1', '4');
  await expect(calculator.getByRole('group', { name: 'STAT · Var', exact: true })).toBeVisible();
  await pressCalculatorKeys(calculator, '2', '=');
  await expect(calculator.locator('#lres')).toHaveText('1');
  await pressCalculatorKeys(calculator, 'SHIFT', '1', '4', '3', '=');
  await expect(calculator.locator('#lres')).toHaveText('2');
});

test('calculator STAT returns linear regression coefficients and predictions', async ({ page }) => {
  const calculator = await openCalculator(page);
  await pressCalculatorKeys(calculator, 'MODE', '2', '2');
  const table = calculator.getByRole('table', { name: 'STAT · A+BX', exact: true });
  await expect(table.getByRole('columnheader')).toHaveText(['#', 'X', 'Y']);
  await pressCalculatorKeys(calculator, '1', '=', '2', '=', '3', '=', '▲', '▲', '▲', '▶', '3', '=', '5', '=', '7', '=');

  await pressCalculatorKeys(calculator, 'AC', 'SHIFT', '1', '5', '1', '=');
  await expect(calculator.locator('#lres')).toHaveText('1');
  await pressCalculatorKeys(calculator, 'SHIFT', '1', '5', '2', '=');
  await expect(calculator.locator('#lres')).toHaveText('2');
  await pressCalculatorKeys(calculator, '4', 'SHIFT', '1', '5', '5', '=');
  await expect(calculator.locator('#lres')).toHaveText('9');
});

test('calculator SETUP shows both complete screens and changes LCD contrast', async ({ page }) => {
  const calculator = await openCalculator(page);
  const display = calculator.locator('#lexpr');
  await pressCalculatorKeys(calculator,'SHIFT','MODE');
  const first = calculator.getByRole('group',{name:'SETUP 1/2',exact:true});
  await expect(first.getByRole('button')).toHaveText([
    '1MthIO','2LineIO','3Deg','4Rad','5Gra','6Fix','7Sci','8Norm',
  ]);
  const entireScreenVisible = () => display.evaluate(el =>
    el.scrollHeight <= el.clientHeight+1 &&
    [...el.querySelectorAll('button')].every(button =>
      button.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom+1));
  expect(await entireScreenVisible()).toBe(true);

  await pressCalculatorKeys(calculator,'▼');
  const second = calculator.getByRole('group',{name:'SETUP 2/2',exact:true});
  await expect(second.getByRole('button')).toHaveText(['1ab/c','2d/c','3STAT','4Disp','5Contrast']);
  expect(await entireScreenVisible()).toBe(true);
  await pressCalculatorKeys(calculator,'5','▶');
  await expect(calculator.locator('#lcd')).toHaveCSS('filter','contrast(1.1)');
  await pressCalculatorKeys(calculator,'AC','SHIFT','MODE','▼','4','2');
  await page.keyboard.type('0.5');
  await page.keyboard.press('Enter');
  await expect(display).toContainText('0.5');
  await expect(calculator.locator('#lres')).toHaveText('0,5');
  await pressCalculatorKeys(calculator,'SHIFT','9','1','=');
  await expect(calculator.locator('#lcd')).toHaveCSS('filter','contrast(1)');
  await page.keyboard.type('0.5');
  await page.keyboard.press('Enter');
  await expect(calculator.locator('#lres')).toHaveText('0.5');
});

test('calculator SETUP applies angle units and Fix, Sci, and Norm result formats', async ({ page }) => {
  const calculator = await openCalculator(page);
  const result = calculator.locator('#lres');
  async function calculate(input,expected) {
    await pressCalculatorKeys(calculator,'AC');
    await page.keyboard.type(input);
    await page.keyboard.press('Enter');
    await expect(result).toHaveText(expected);
  }

  await pressCalculatorKeys(calculator,'SHIFT','MODE','2');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','6','3');
  await calculate('100/7','14.286');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','7','4');
  await calculate('1/7','1.429×10−1');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','8','1');
  await calculate('1/200','5×10−3');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','8','2');
  await calculate('1/200','0.005');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','3');
  await calculate('s30)','0.5');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','4');
  await calculate('sp/2)','1');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','5');
  await calculate('s100)','1');
});

test('calculator SETUP reflows fractions between MathO, LineO, and LineIO', async ({ page }) => {
  const calculator = await openCalculator(page);
  const input = calculator.locator('#lexpr'), output = calculator.locator('#lres');
  await calculator.focus();
  await page.keyboard.type('1/3');
  await page.keyboard.press('Enter');
  await expect(output.locator('.frac')).toBeVisible();
  await pressCalculatorKeys(calculator,'SHIFT','MODE','2');
  await expect(output).toHaveText('0.3333333333');
  await pressCalculatorKeys(calculator,'S⇔D');
  await expect(output).toHaveText('1⌟3');
  await expect(output.locator('.frac')).toHaveCount(0);

  await pressCalculatorKeys(calculator,'AC','SHIFT','MODE','1','1','□⁄□','7','▼','6','=');
  await expect(input.locator('.calc-in-fraction')).toBeVisible();
  await expect(output.locator('.frac > span')).toHaveText(['7','6']);
  await pressCalculatorKeys(calculator,'SHIFT','MODE','▼','1');
  await expect(output.locator('.calc-mixed-whole')).toHaveText('1');
  await expect(output.locator('.frac > span')).toHaveText(['1','6']);
  await pressCalculatorKeys(calculator,'SHIFT','MODE','1','2');
  await expect(input.locator('.calc-in-fraction')).toBeVisible();
  await expect(output).toHaveText('1.166666667');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','2');
  await expect(input.locator('.calc-in-fraction')).toHaveCount(0);
  await expect(output).toHaveText('1⌟1⌟6');
  await pressCalculatorKeys(calculator,'SHIFT','S⇔D');
  await expect(output).toHaveText('7⌟6');

  await pressCalculatorKeys(calculator,'AC','SHIFT','MODE','1','1','√□','1','8',')','=');
  await expect(output.locator('.calc-exact')).toHaveText('3√2');
  await pressCalculatorKeys(calculator,'SHIFT','MODE','1','2');
  await expect(output).toHaveText('4.242640687');
});

function ionicTransferFrame(page) {
  return page.evaluate(() => {
    const board = document.querySelector('#board');
    const proto = CanvasRenderingContext2D.prototype;
    const { arc, fillText, stroke } = proto;
    const frame = { moving: [], chlorine: [], hoverDots: 0, charges: [], attraction: false };
    proto.arc = function(x, y, ...rest) {
      if (this.canvas === board && this.fillStyle === '#f94144') frame.moving.push([x, y]);
      if (this.fillStyle === '#1565c0'){
        if (this.canvas === board) frame.hoverDots++;
        else frame.chlorine.push([x, y]);
      }
      return arc.call(this, x, y, ...rest);
    };
    proto.fillText = function(text, ...rest) {
      if (this.canvas !== board && this.globalAlpha > 0 && ['+', '−'].includes(text)) {
        frame.charges.push(text);
      }
      return fillText.call(this, text, ...rest);
    };
    proto.stroke = function(...args) {
      if (this.canvas !== board && this.globalAlpha > 0 && this.getLineDash().length) {
        frame.attraction = true;
      }
      return stroke.apply(this, args);
    };
    try {
      window.lousa.renderMain();
      return frame;
    } finally {
      Object.assign(proto, { arc, fillText, stroke });
    }
  });
}

for (const { gesture, direct, slow } of [
  { gesture: 'electron drag', direct: true, slow: false },
  { gesture: 'atom connection in classroom mode', direct: false, slow: true },
]) {
  test(`ionic ${gesture} transfers one electron before showing charge and attraction`, async ({ page }) => {
    const original = [
      { ...atomGlyph('sodium', 360, 390), el: 'Na', c: '#f94144', e: [{ a: 0, n: 1 }] },
      { ...atomGlyph('chlorine', 740, 390), el: 'Cl', c: '#1565c0', e: [
        { a: Math.PI, n: 1 }, { a: 0, n: 2 }, { a: Math.PI / 2, n: 2 }, { a: 3 * Math.PI / 2, n: 2 },
      ] },
    ];
    const objects = async () => (await docState(page)).pages[0].objects;
    await importBoard(page, manualFixture(original));
    await expect.poll(objects).toEqual(original);
    await page.locator('[data-tool="lewis"]').click();
    const { donor, drop, expectedStart, acceptorX } = await page.evaluate(({ direct, slow }) => {
      const app = window.lousa;
      app.S.settings.lewis.slowAnim = slow;
      const [sodium, chlorine] = app.objs();
      const sodiumGeom = app.atomGeom(sodium);
      const chlorineGeom = app.atomGeom(chlorine);
      const source = [sodium.x + (direct ? sodiumGeom.rxE : 0), sodium.y];
      const target = direct
        ? [chlorine.x - chlorineGeom.rxE + 0.12 * chlorineGeom.fs, chlorine.y - 0.48 * chlorineGeom.fs]
        : [chlorine.x - chlorineGeom.rxT * 0.45, chlorine.y + 7];
      const { s, ox, oy } = app.view();
      const screen = ([x, y]) => [x * s + ox, y * s + oy];
      return {
        donor: screen(source),
        drop: screen(target),
        expectedStart: direct ? target : [sodium.x + sodiumGeom.rxE, sodium.y],
        acceptorX: chlorine.x - chlorineGeom.rxE,
      };
    }, { direct, slow });
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));

    await page.mouse.move(...donor);
    await page.mouse.down();
    await page.mouse.move(...drop, { steps: 12 });
    await page.mouse.up();
    const transfer = await page.evaluate(() => window.lousa.S.anims.find(an => an.type === 'etransfer'));
    expect(transfer).toBeTruthy();

    const start = await ionicTransferFrame(page);
    expect(start.moving).toHaveLength(1);
    expect(Math.hypot(start.moving[0][0] - expectedStart[0], start.moving[0][1] - expectedStart[1])).toBeLessThan(2);
    expect(start.chlorine).toHaveLength(7);
    expect(start.hoverDots).toBe(0);
    expect(start.charges).toEqual([]);
    expect(start.attraction).toBe(false);

    const midpoint = Math.floor(transfer.dur / 2);
    await page.clock.runFor(midpoint);
    const flight = await ionicTransferFrame(page);
    expect(flight.moving).toHaveLength(1);
    expect(Math.abs(flight.moving[0][0] - acceptorX)).toBeLessThan(Math.abs(start.moving[0][0] - acceptorX));
    expect(flight.chlorine).toHaveLength(7);
    expect(flight.charges).toEqual([]);
    expect(flight.attraction).toBe(false);

    const saved = await objects();
    expect(saved[0]).toMatchObject({ id: 'sodium', e: [], q: 1 });
    expect(saved[1]).toMatchObject({ id: 'chlorine', q: -1 });
    expect(saved[1].e.map(({ n }) => n)).toEqual([2, 2, 2, 2]);
    expect(saved.slice(2)).toEqual([expect.objectContaining({ t: 'bond', k: 'ion', a: 'sodium', b: 'chlorine' })]);

    await page.clock.runFor(Math.ceil(transfer.dur - midpoint) + 85);
    const arrival = await ionicTransferFrame(page);
    expect(arrival.moving).toEqual([]);
    expect(arrival.chlorine).toHaveLength(8);
    expect(arrival.hoverDots).toBe(0);
    expect(arrival.charges.sort()).toEqual(['+', '−']);
    expect(arrival.attraction).toBe(false);

    await page.clock.runFor(1000);
    const settled = await ionicTransferFrame(page);
    expect(settled.moving).toEqual([]);
    expect(settled.chlorine).toHaveLength(8);
    expect(settled.attraction).toBe(true);

    await page.keyboard.press('Control+z');
    await expect.poll(objects).toEqual(original);
    const undone = await ionicTransferFrame(page);
    expect(undone.charges).toEqual([]);
    expect(undone.chlorine).toHaveLength(7);
    expect(undone.attraction).toBe(false);
  });
}

function etheneHydrogenFixture() {
  const atom = (id, el, x, y, attrs = {}) => ({...atomGlyph(id, x, y), el, ...attrs});
  const bond = (id, a, b, o = 1, k = 'cov') => ({id, t:'bond', a, b, o, k});
  return [
    atom('left-c', 'C', 420, 320),
    atom('right-c', 'C', 560, 320),
    atom('left-h', 'H', 355, 275),
    atom('locked-h', 'H', 355, 365, {lock:true}),
    atom('right-h1', 'H', 625, 275),
    atom('right-h2', 'H', 625, 365),
    atom('other-o', 'O', 275, 245),
    bond('double', 'left-c', 'right-c', 2),
    bond('left-single', 'left-c', 'left-h'),
    bond('locked-single', 'left-c', 'locked-h'),
    bond('right-single1', 'right-c', 'right-h1'),
    bond('right-single2', 'right-c', 'right-h2'),
    bond('h-interaction', 'left-h', 'other-o', 1, 'hb'),
  ];
}

test('Remove H affects only hydrogens attached to the selected atom and supports undo', async ({ page }) => {
  const original = etheneHydrogenFixture();
  await importBoard(page, manualFixture(original));
  await expect.poll(async () => (await docState(page)).pages[0].objects).toEqual(original);
  await page.locator('[data-tool="select"]').click();
  await page.mouse.click(420, 320);
  await page.getByRole('button', {name:'Remover H', exact:true}).click();

  const deleted = new Set(['left-h', 'left-single', 'h-interaction']);
  expect((await docState(page)).pages[0].objects).toEqual(original.filter(o => !deleted.has(o.id)));
  await page.keyboard.press('Control+z');
  expect((await docState(page)).pages[0].objects).toEqual(original);
});

test('Remove H uses both ends of a selected bond and preserves the double bond and locked hydrogen', async ({ page }) => {
  const original = etheneHydrogenFixture();
  await importBoard(page, manualFixture(original));
  await expect.poll(async () => (await docState(page)).pages[0].objects).toEqual(original);
  await page.locator('[data-tool="select"]').click();
  await page.mouse.click(490, 320);
  await page.getByRole('button', {name:'Remover H', exact:true}).click();

  const survivors = new Set(['left-c', 'right-c', 'locked-h', 'other-o', 'double', 'locked-single']);
  expect((await docState(page)).pages[0].objects).toEqual(original.filter(o => survivors.has(o.id)));
});

test('Charges toggles selected formal annotations and keeps calculated charges in the saved board', async ({ page }) => {
  const oxygen = (id, x) => ({...atomGlyph(id,x,340),el:'O',e:[0,1,2].map(a => ({a,n:2}))});
  const hydrogen = (id, x) => ({...atomGlyph(id,x,340),el:'H'});
  const bond = (id,a,b) => ({id,t:'bond',a,b,k:'cov',o:1});
  const objects = [
    {...oxygen('left-o',360),pc:'-'},
    hydrogen('left-h',260),
    bond('left-bond','left-o','left-h'),
    oxygen('middle-o',575),
    hydrogen('middle-h',655),
    bond('middle-bond','middle-o','middle-h'),
    {...atomGlyph('chloride',800,340),el:'Cl',q:-1},
  ];
  await importBoard(page,manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects).toEqual(objects);

  const chargeGlyphs = () => page.evaluate(async () => {
    const proto = CanvasRenderingContext2D.prototype, fillText = proto.fillText;
    const glyphs = new Set();
    proto.fillText = function(text,x,...rest){
      if (['−','δ−'].includes(text)){
        const region = x < 500 ? 'left' : x < 700 ? 'middle' : 'right';
        glyphs.add(region + ':' + text);
      }
      return fillText.call(this,text,x,...rest);
    };
    try {
      window.lousaAnim.S.dirty = true;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [...glyphs].sort();
    } finally {
      proto.fillText = fillText;
    }
  });
  const button = page.getByRole('button',{name:'Cargas',exact:true});
  const displayed = ['left:δ−','left:−','middle:−','right:−'];
  const hidden = ['left:δ−','right:−'];
  const selectedOxygens = async () => (await docState(page)).pages[0].objects.filter(o => o.el === 'O');

  await page.locator('[data-tool="select"]').click();
  await page.mouse.click(360,340);
  await page.keyboard.down('Shift');
  await page.mouse.click(575,340);
  await page.keyboard.up('Shift');
  await expect(button).toHaveAttribute('aria-pressed','false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed','true');
  expect((await selectedOxygens()).map(o => o.q)).toEqual([-1,-1]);
  expect(await chargeGlyphs()).toEqual(displayed);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed','false');
  expect((await selectedOxygens()).map(o => o.q)).toEqual([-1,-1]);
  expect(await chargeGlyphs()).toEqual(hidden);

  await page.keyboard.press('Control+z');
  await expect(button).toHaveAttribute('aria-pressed','true');
  expect(await chargeGlyphs()).toEqual(displayed);
  await page.keyboard.press('Control+y');
  const saved = await saveBoard(page);
  await importBoard(page,saved);
  await page.getByRole('button',{name:'Substituir o quadro atual',exact:true}).click();
  expect(await chargeGlyphs()).toEqual(hidden);

  await page.mouse.click(800,340);
  await expect(button).toHaveAttribute('aria-pressed','true');
  await button.click();
  const chloride = (await docState(page)).pages[0].objects.find(o => o.id === 'chloride');
  expect(chloride).toMatchObject({q:-1,showFormalCharge:false});
  expect(await chargeGlyphs()).toEqual(['left:δ−']);
});

async function openInteractionPreview(page) {
  await page.locator('#rb-plus').click();
  const insert = page.getByRole('menu');
  await expect(insert.getByRole('menuitem',{name:'Outros modelos…',exact:true})).toBeVisible();
  await expect(insert.getByRole('menuitem',{name:/Modelo de partículas/})).toHaveCount(0);
  await insert.getByRole('menuitem',{name:'Interações intermoleculares…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Interações intermoleculares',exact:true});
  await expect(dialog).toBeVisible();
  return dialog;
}

async function setInteractionSlider(slider,value) {
  await slider.evaluate((input,number) => {
    input.value = String(number);
    input.dispatchEvent(new Event('input',{bubbles:true}));
  },value);
}

const interactionImage = preview => preview.evaluate(cv =>
  cv.toDataURL());

const cloudHue = (preview,coreX) => preview.evaluate((cv,x) => {
  const ctx = cv.getContext('2d');
  return [-29,29].map(offset => {
    const data = ctx.getImageData(x+offset-2,119,5,5).data;
    let redMinusBlue = 0;
    for (let i=0;i<data.length;i+=4) redMinusBlue += data[i]-data[i+2];
    return redMinusBlue/25;
  });
},coreX);

test('intermolecular panel previews continuous cloud displacement and preserves its settings in JSON', async ({ page }) => {
  const dialog = await openInteractionPreview(page);
  const mode = dialog.getByRole('combobox',{name:'Tipo de interação'});
  const distance = dialog.getByRole('slider',{name:'Distância relativa'});
  const alpha = dialog.getByRole('slider',{name:'Polarizabilidade relativa'});
  const phase = dialog.getByRole('slider',{name:'Fase da flutuação'});
  const preview = dialog.getByRole('img',{name:'Nuvens eletrônicas e centros positivos'});
  const status = dialog.locator('.interaction-caption');

  await setInteractionSlider(distance,1);
  await setInteractionSlider(phase,.25);
  const first = await interactionImage(preview);
  const [londonWarm,londonCool] = await cloudHue(preview,216);
  expect(londonWarm).toBeGreaterThan(6);
  expect(londonCool).toBeLessThan(-6);
  await setInteractionSlider(phase,0);
  const [londonNeutralLeft,londonNeutralRight] = await cloudHue(preview,216);
  expect(Math.abs(londonNeutralLeft-londonNeutralRight)).toBeLessThan(3);
  await setInteractionSlider(phase,.75);
  expect(await interactionImage(preview)).not.toEqual(first);
  const [londonReversedCool,londonReversedWarm] = await cloudHue(preview,216);
  expect(londonReversedCool).toBeLessThan(-6);
  expect(londonReversedWarm).toBeGreaterThan(6);
  await expect(dialog.getByRole('button',{name:'Reproduzir',exact:true})).toBeVisible();

  await mode.selectOption('induction');
  await expect(phase).toBeHidden();
  await setInteractionSlider(distance,1);
  await setInteractionSlider(alpha,0);
  await expect(status).toContainText('|U| = 0,000');
  const unpolarized = await interactionImage(preview);
  const [neutralLeft,neutralRight] = await cloudHue(preview,424);
  expect(Math.abs(neutralLeft-neutralRight)).toBeLessThan(3);
  await setInteractionSlider(alpha,2);
  await expect(status).toContainText('|U| = 2,000');
  expect(await interactionImage(preview)).not.toEqual(unpolarized);
  const polarized = await interactionImage(preview);
  const [inducedCool,inducedWarm] = await cloudHue(preview,424);
  expect(inducedCool).toBeLessThan(-6);
  expect(inducedWarm).toBeGreaterThan(6);
  await dialog.getByRole('button',{name:'Inverter dipolo',exact:true}).click();
  expect(await interactionImage(preview)).not.toEqual(polarized);
  const [inducedReversedWarm,inducedReversedCool] = await cloudHue(preview,424);
  expect(inducedReversedWarm).toBeGreaterThan(6);
  expect(inducedReversedCool).toBeLessThan(-6);
  await setInteractionSlider(distance,2);
  await expect(status).toContainText('|U| = 0,031');

  await dialog.getByRole('button',{name:'Inserir no quadro',exact:true}).click();
  const state = await docState(page);
  expect(state.pages[0].objects).toHaveLength(1);
  const [model] = state.pages[0].objects;
  expect(model).toMatchObject({t:'shape',s:'intermolecular',
    interaction:{mode:'induction',distance:2,polarizability:2,orientation:1,animated:false}});
  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects).toEqual([model]);
  await importBoard(page,saved);
  await page.getByRole('button',{name:'Substituir o quadro atual',exact:true}).click();
  await expect.poll(async () => (await docState(page)).pages[0].objects).toEqual([model]);

  const {view:{s,ox,oy}} = (await docState(page)).pages[0];
  await page.mouse.dblclick((model.x1+model.x2)*s/2+ox,(model.y1+model.y2)*s/2+oy);
  await expect(dialog).toBeVisible();
  await expect(mode).toHaveValue('induction');
  await expect(alpha).toHaveValue('2');
  await expect(distance).toHaveValue('2');
});

test('intermolecular London animation runs on the board and can be paused in place', async ({ page }) => {
  const dialog = await openInteractionPreview(page);
  await expect(dialog.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Inserir no quadro',exact:true}).click();
  const {view:{s,ox,oy},objects:[model]} = (await docState(page)).pages[0];
  const x = model.x1*s+ox, y = model.y1*s+oy, width = (model.x2-model.x1)*s, height = (model.y2-model.y1)*s;
  const pixels = () => page.locator('#board').evaluate((cv,rect) => {
    const scale = cv.width/innerWidth;
    const sample = cv.getContext('2d').getImageData(Math.round(rect.x*scale),Math.round(rect.y*scale),
      Math.round(rect.w*scale),Math.round(rect.h*scale)).data;
    let sum = 0;
    for (let i=0;i<sample.length;i+=17) sum = (sum*31+sample[i])|0;
    return sum;
  },{x:x+width*.23,y:y+height*.25,w:width*.54,h:height*.28});
  const original = await pixels();
  await expect.poll(pixels).not.toEqual(original);
  await page.mouse.click(x+width/2,y+height/2,{button:'right'});
  const dipoles = page.getByRole('menuitemcheckbox',{name:'Animação dos dipolos',exact:true});
  await expect(dipoles).toHaveAttribute('aria-checked','true');
  await dipoles.click();
  await expect(dipoles).toHaveAttribute('aria-checked','false');
  await expect.poll(async () => (await docState(page)).pages[0].objects[0].interaction.animated).toBe(false);
  // Wait for a settled paint, then compare two captures across several animation frames.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const paused = await pixels();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await pixels()).toBe(paused);
  await dipoles.click();
  await expect(dipoles).toHaveAttribute('aria-checked','true');
  expect((await docState(page)).pages[0].objects[0].interaction.animated).toBe(true);
});

test('reuses an Animation scene layout generated by Page script loops', async ({ page }) => {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem', { name: 'Roteiro de animação…', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Roteiro de animação', exact: true });
  await editor.getByRole('textbox', { name: 'Código do roteiro', exact: true }).fill([
    'scene "Generated layout" background #f5f0f0',
    'page script',
    'frame 1000 600',
    'for i = 1 to 2',
    '  rect tile${i} from ${120 * i} 140 to ${120 * i + 80} 220 filled color blue',
    'end',
    'text caption "Literal \\${LaTeX}" at 450 240',
    'for i = 1 to 2',
    '  step "Reveal ${i}"',
    '  appear tile${i}',
    'end',
    'scene "Reused layout" using "Generated layout"',
    'let n = 0',
    'while (n < 1)',
    '  step "Reveal only the second tile"',
    '  appear tile2',
    '  set n = n + 1',
    'end',
  ].join('\n'));
  await editor.getByRole('button', { name: 'Compilar em novas páginas', exact: true }).click();
  await expect.poll(async () => {
    if (!(await editor.isVisible())) return '';
    return (await editor.getByRole('status').textContent()) || 'Compiling the script';
  }).toBe('');
  const {pages:[, original, reused]} = await docState(page);
  const layout = scene => scene.objects.filter(o => o.t === 'shape').map(({nm,x1,x2,c,fill}) => ({nm,x1,x2,c,fill}));
  expect(layout(original)).toEqual([
    {nm:'tile1', x1:120, x2:200, c:'p1', fill:'solid'},
    {nm:'tile2', x1:240, x2:320, c:'p1', fill:'solid'},
  ]);
  expect(layout(reused)).toEqual(layout(original));
  expect(reused.objects[0].id).not.toEqual(original.objects[0].id);
  expect(reused.objects.find(o => o.nm === 'caption').s).toBe('Literal ${LaTeX}');
  expect(original.scriptCues.map(({label}) => label)).toEqual(['Reveal 1','Reveal 2']);
  expect(reused.scriptCues.map(({label}) => label)).toEqual(['Reveal only the second tile']);
});

async function presentPageScript(page, source) {
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem', { name: 'Roteiro da página…', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Roteiro da página', exact: true });
  await editor.getByRole('textbox', { name: 'Roteiro da página', exact: true }).fill(source);
  await editor.getByRole('button', { name: 'Aplicar e apresentar', exact: true }).click();
  await expect.poll(async () => {
    if (!(await editor.isVisible())) return '';
    return (await editor.locator('.scerr').textContent()) || 'Applying the script';
  }).toBe('');
}

test('expands nested Page script for and while loops into named objects and cues', async ({ page }) => {
  const source = [
    'frame 1000 620',
    'let count = 0',
    'for row = 2 to 1 step -1',
    '  let col = 1',
    '  while col <= 2',
    '    set count = count + 1',
    '    rect tile${count} at ${100 * col} ${100 * row} size 60 fillcolor blue',
    '    step "Tile ${count}"',
    '    fillopacity tile${count} 0.6 in ${col / 10}s',
    '    bordercolor tile${count} red in 0.1s',
    '    set col = col + 1',
    '  end',
    'end'
  ].join('\n');
  await presentPageScript(page,source);
  const [board] = (await docState(page)).pages;
  expect(board.script).toBe(source);
  expect(board.objects.map(o => [o.nm,o.x1,o.y1])).toEqual([
    ['tile1',100,200],['tile2',200,200],['tile3',100,100],['tile4',200,100]
  ]);
  expect(board.scriptCues.map(cue => cue.label)).toEqual(['Tile 1','Tile 2','Tile 3','Tile 4']);
  for (const [index,object] of board.objects.entries()) {
    const duration = index % 2 ? 0.2 : 0.1;
    expect(object.fxDo).toMatchObject([
      {k:'paint',prop:'fillopacity',at:[0,index+1],t:0,d:duration,to:0.6},
      {k:'paint',prop:'bordercolor',at:[0,index+1],t:duration,d:0.1,to:'p2'}
    ]);
  }
});

test('an unbounded Page script while loop highlights its line and preserves the board', async ({ page }) => {
  await importBoard(page,manualFixture([{id:'keep',t:'shape',s:'rect',x1:100,x2:200,y1:100,y2:200,c:'p1',w:3}]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(1);
  const before = await docState(page);
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Roteiro da página…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Roteiro da página',exact:true});
  const script = dialog.getByRole('textbox',{name:'Roteiro da página',exact:true});
  await script.fill('let i = 0\nwhile i < 1\n  wait 0.1s\nend');
  await dialog.getByRole('button',{name:'Aplicar',exact:true}).click();
  await expect(dialog.locator('.scerr')).toContainText('Linha 2: O roteiro excedeu o limite de expansão dos laços.');
  expect(await script.evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd))).toBe('while i < 1');
  expect(await docState(page)).toEqual(before);
});

test('rejects memory-heavy Page script objects and keeps the last applied board', async ({ page }) => {
  await importBoard(page,manualFixture([{id:'keep',t:'shape',s:'rect',x1:100,x2:200,y1:100,y2:200,c:'p1',w:3}]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(1);
  const before = await docState(page);
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Roteiro da página…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Roteiro da página',exact:true});
  const script = dialog.getByRole('textbox',{name:'Roteiro da página',exact:true});
  const apply = dialog.getByRole('button',{name:'Aplicar',exact:true});
  await script.fill('mol moleculeA "CF99999999"');
  await apply.click();
  await expect(dialog.locator('.scerr')).toContainText(/Linha 1.*128 átomos/);
  expect(await docState(page)).toEqual(before);

  await script.fill(['table largeTable at 100 100','|'+' item |'.repeat(65),
    ...Array(128).fill('| item |')].join('\n'));
  await apply.click();
  await expect(dialog.locator('.scerr')).toContainText(/Linha \d+.*8192 células/);
  expect(await docState(page)).toEqual(before);
});

test('compiles the long IC677 symmetry lesson and restores its editable scenes offline', async ({ page }) => {
  const file = resolve('examples/ic677-simetria-molecular.chemboard');
  const source = (await readFile(file, 'utf8')).replace(/\r\n?/g, '\n');
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem', { name: 'Roteiro de animação…', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Roteiro de animação', exact: true });
  await editor.locator('input[type=file]').setInputFiles(file);
  await expect(editor.getByRole('textbox', { name: 'Código do roteiro' })).toHaveValue(source);
  await editor.getByRole('button', { name: 'Compilar em novas páginas' }).click();
  await expect(editor).toHaveCount(0);

  // The empty starting page stays in place. Every appended scene must remain editable.
  const lesson = () => page.evaluate(source => {
    const scenes = window.lousaAnim.S.doc.pages.slice(1);
    return {
      count: scenes.length,
      objects: scenes.reduce((n, pg) => n + pg.objects.length, 0),
      cues: scenes.reduce((n, pg) => n + pg.scriptCues.length, 0),
      editable: scenes.every((pg, i) => pg.motionLesson.source === source && pg.motionLesson.sceneIndex === i)
    };
  }, source);
  const expected = { count: 48, objects: 748, cues: 225, editable: true };
  expect(await lesson()).toEqual(expected);
  await page.keyboard.press('PageDown');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 5');
  await page.keyboard.press('PageUp');
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 5');

  await page.reload();
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  expect(await lesson()).toEqual(expected);
  const pending = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click();
  const saved = JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  expect(saved.lessonSources).toEqual([source]);
  expect(saved.doc.pages.slice(1).every(pg => pg.motionLesson.sourceIndex === 0)).toBe(true);
});

test('rejects the aggregate size of reused Animation scenes before adding any pages', async ({ page }) => {
  const before = await docState(page);
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Roteiro de animação…',exact:true}).click();
  const editor = page.getByRole('dialog',{name:'Roteiro de animação',exact:true});
  const script = editor.getByRole('textbox',{name:'Código do roteiro',exact:true});
  await script.fill([
    'scene "Base"',
    'page script',
    'for i = 1 to 2000',
    '  rect tile${i} at 200 220 size 45 filled',
    'end',
    ...Array.from({length:13},(_,i) => 'scene "Copy '+(i+1)+'" from "Base"')
  ].join('\n'));
  await editor.getByRole('button',{name:'Compilar em novas páginas',exact:true}).click();
  await expect(editor.getByRole('status')).toContainText('Este roteiro de animação gera trabalho demais.');
  expect(await docState(page)).toEqual(before);
});

function shapeStylePixels(page, left, center, y) {
  return page.evaluate(({left, center, y}) => {
    const {doc} = window.lousaAnim.S;
    const {s, ox, oy} = doc.pages[doc.cur].view;
    const canvas = document.querySelector('#board');
    const ctx = canvas.getContext('2d'), dpr = canvas.width / innerWidth;
    return [left, center].map(x => {
      const {data} = ctx.getImageData(Math.round((x * s + ox) * dpr), Math.round((y * s + oy) * dpr), 1, 1);
      return [...data];
    });
  }, {left, center, y});
}

test('animates shape fill and border separately and replays the saved cue tracks', async ({ page }) => {
  const legacy = {id: 'legacy', t: 'shape', s: 'rect', x1: 560, y1: 220, x2: 820, y2: 380,
    c: '#405970', w: 14, fill: 'solid'};
  await importBoard(page, manualFixture([legacy]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.map(o => o.id)).toEqual(['legacy']);
  await presentPageScript(page, [
    'frame 1000 620',
    'rect sample from 180 220 to 440 380 thickness 14 color #784a51 filled fillcolor #22aa44 bordercolor #2255bb',
    'step "Fill only"',
    'fillcolor sample #ee5522 in 1.2s',
    'step "Border only"',
    'bordercolor sample #bb33bb in 1.2s',
    'step "Together"',
    'color sample #1c9982 in 0.3s'
  ].join('\n'));
  const colors = () => shapeStylePixels(page, 180, 310, 300);
  const defaultBorder = [34, 85, 187, 255], defaultFill = [34, 170, 68, 255];
  const newFill = [238, 85, 34, 255], newBorder = [187, 51, 187, 255], both = [28, 153, 130, 255];
  const before = (await docState(page)).pages[0].objects;
  await expect.poll(colors).toEqual([defaultBorder, defaultFill]);
  await expect.poll(() => shapeStylePixels(page, 560, 690, 300))
    .toEqual([[64, 89, 112, 255], [64, 89, 112, 255]]);

  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [border, fill] = await colors();
    return {border, intermediate: fill[0] > 55 && fill[0] < 218};
  }, {intervals: [40]}).toEqual({border: defaultBorder, intermediate: true});
  await expect.poll(colors).toEqual([defaultBorder, newFill]);
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [border, fill] = await colors();
    return {fill, intermediate: border[0] > 54 && border[0] < 167};
  }, {intervals: [40]}).toEqual({fill: newFill, intermediate: true});
  await expect.poll(colors).toEqual([newBorder, newFill]);
  await page.keyboard.press('PageDown');
  await expect.poll(colors).toEqual([both, both]);
  await page.keyboard.press('PageUp');
  await expect.poll(colors).toEqual([newBorder, newFill]);
  expect((await docState(page)).pages[0].objects).toEqual(before);

  await page.keyboard.press('Escape');
  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const save = page.getByRole('dialog', {name: 'Salvar quadro (.json)', exact: true});
  await save.getByRole('checkbox', {name: 'Incluir roteiros editáveis'}).uncheck();
  await save.getByRole('button', {name: 'Salvar', exact: true}).click();
  const download = await downloadPromise;
  const saved = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(saved.doc.pages[0].script).toBeUndefined();
  expect(saved.doc.pages[0].objects).toEqual(before);
  await importBoard(page, saved);
  await page.getByRole('button', {name: 'Substituir o quadro atual', exact: true}).click();
  await expect.poll(async () => (await docState(page)).pages[0].script).toBeUndefined();
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 3');
  await expect.poll(colors).toEqual([defaultBorder, defaultFill]);
  await page.keyboard.press('PageDown');
  await expect.poll(colors).toEqual([defaultBorder, newFill]);
  await page.keyboard.press('PageDown');
  await expect.poll(colors).toEqual([newBorder, newFill]);
});

test('binds shape fill and border to a live slider independently', async ({ page }) => {
  await presentPageScript(page, [
    'frame 1000 620',
    'slider amount "T = 0 [0; 1]" at 180 90 size 410',
    'rect sample from 180 220 to 440 380 thickness 14 color #784a51 filled',
    'bind sample fillcolor from amount "T" #22aa44 #ee5522',
    'bind sample bordercolor from amount "T" #2255bb #bb33bb',
    'step "Sweep"',
    'vary amount.T to 1 in 1.2s'
  ].join('\n'));
  const colors = () => shapeStylePixels(page, 180, 310, 300);
  await expect.poll(colors).toEqual([[34, 85, 187, 255], [34, 170, 68, 255]]);
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [border, fill] = await colors();
    return border[0] > 54 && border[0] < 167 && fill[0] > 55 && fill[0] < 218;
  }, {intervals: [40]}).toBe(true);
  await expect.poll(colors).toEqual([[187, 51, 187, 255], [238, 85, 34, 255]]);
  await page.keyboard.press('PageUp');
  await expect.poll(colors).toEqual([[34, 85, 187, 255], [34, 170, 68, 255]]);
});

test('edits shape fill and border in the board and animates their separate opacities', async ({ page }) => {
  const specimen = {id: 'manual-shape', nm: 'sample', t: 'shape', s: 'rect', x1: 180, y1: 220, x2: 440, y2: 380,
    c: '#784a51', w: 14, fill: 'solid'};
  await importBoard(page, manualFixture([specimen]));
  await expect.poll(async () => (await docState(page)).pages[0].objects.map(o => o.id)).toEqual(['manual-shape']);
  await page.mouse.click(310, 300, {button: 'right'});
  await page.getByRole('menuitem', {name: 'Preenchimento e borda…', exact: true}).click();
  const style = page.getByRole('dialog', {name: 'Preenchimento e borda', exact: true});
  await style.getByLabel('Cor do preenchimento', {exact: true}).fill('#22aa44');
  await style.getByLabel('Cor da borda', {exact: true}).fill('#2255bb');
  await style.getByLabel('Opacidade do preenchimento (%)', {exact: true}).fill('0');
  await style.getByLabel('Opacidade da borda (%)', {exact: true}).fill('75');
  await style.getByRole('button', {name: 'Aplicar', exact: true}).click();
  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects).toEqual([{...specimen, fc: '#22aa44', fo: 0, bc: '#2255bb', bo: .75}]);
  await importBoard(page, saved);
  await page.getByRole('button', {name: 'Substituir o quadro atual', exact: true}).click();
  await expect.poll(async () => (await docState(page)).pages[0].objects).toEqual(saved.doc.pages[0].objects);

  await presentPageScript(page, [
    'frame 1000 620',
    'step "Reveal fill"',
    'fillopacity sample 1 in 1.2s',
    'step "Fade border"',
    'borderopacity sample 0 in 1.2s'
  ].join('\n'));
  const colors = () => shapeStylePixels(page, 176, 310, 300);
  const [background] = await shapeStylePixels(page, 140, 310, 300);
  const solidFill = [34, 170, 68, 255];
  await expect.poll(async () => (await colors())[1]).toEqual(background);
  const [visibleBorder] = await colors();
  expect(visibleBorder[0]).toBeLessThan(background[0] - 50);

  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [border, fill] = await colors();
    return {border, intermediate: fill[0] > solidFill[0] + 15 && fill[0] < background[0] - 15};
  }, {intervals: [40]}).toEqual({border: visibleBorder, intermediate: true});
  await expect.poll(colors).toEqual([visibleBorder, solidFill]);
  await page.keyboard.press('PageDown');
  await expect.poll(async () => {
    const [border, fill] = await colors();
    return {fill, intermediate: border[0] > visibleBorder[0] + 15 && border[0] < background[0] - 15};
  }, {intervals: [40]}).toEqual({fill: solidFill, intermediate: true});
  await expect.poll(colors).toEqual([background, solidFill]);
});


test('combines delayed visual actions in one clicker step and preserves them in JSON', async ({ page }) => {
  const originalColor = '#1555cc', destinationColor = '#d92c3f';
  const objects = [
    atomGlyph('left-atom', 260, 255),
    atomGlyph('right-atom', 365, 255),
    { id: 'link-bond', t: 'bond', k: 'cov', o: 1, a: 'left-atom', b: 'right-atom' },
    { ...motionText('equation', 215, 'x+1', true), y: 440 },
    { id: 'plot', t: 'chart', x: 590, y: 235, w: 265, h: 175, fs: 18, title: 'Test plot',
      xl: 'x', yl: 'y', series: [{ name: 'Data', c: originalColor, pts: [[0, 0], [1, 2]], line: true }] }
  ];
  await importBoard(page, manualFixture(objects));
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(objects.length);
  const panel = await openVisualSteps(page);
  const setTiming = async (duration, delay, ease) => {
    await panel.getByRole('button', { name: 'Tempos da próxima ação…', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Tempos da próxima ação', exact: true });
    await dialog.getByLabel('Duração (s)', { exact: true }).fill(String(duration));
    await dialog.getByLabel('Atraso (s)', { exact: true }).fill(String(delay));
    await dialog.getByRole('combobox', { name: /^Aceleração/ }).selectOption(ease);
    await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  };

  await page.mouse.click(248, 463);
  await setTiming(0.45, 0.15, 'in');
  await panel.getByRole('button', { name: 'Aparecer', exact: true }).click();
  await panel.getByRole('combobox', { name: /^Passo de destino/ }).selectOption('1');

  await page.mouse.click(260, 255);
  await setTiming(0.9, 0.35, 'linear');
  await moveSelectionTo(page, panel, 570, 535);

  await page.mouse.click(675, 255);
  await setTiming(0.45, 0.75, 'out');
  await panel.getByRole('button', { name: 'Mudar cor…', exact: true }).click();
  const paint = page.getByRole('dialog', { name: 'Mudar cor', exact: true });
  await paint.getByLabel('Nova cor', { exact: true }).fill(destinationColor);
  await paint.getByRole('button', { name: 'Aplicar', exact: true }).click();

  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await panel.getByRole('button', { name: 'Editar tempos do passo 1', exact: true }).click();
  const timing = page.getByRole('dialog', { name: 'Tempos do passo', exact: true });
  const chartTiming = timing.getByRole('group', { name: /· Cor · Test plot$/ });
  await chartTiming.getByLabel('Duração (s)', { exact: true }).fill('0.5');
  await timing.getByRole('button', { name: 'Aplicar', exact: true }).click();

  const authored = (await docState(page)).pages[0];
  const [left, right, bond, equation, plot] = authored.objects;
  const [move] = left.fxDo, [color] = plot.fxDo;
  expect(equation.stIn).toEqual([0, 1]);
  expect(equation.fxIn).toMatchObject({ k: 'fade', t: 0.15, d: 0.45, ease: 'in' });
  expect(move).toMatchObject({ k: 'mv', boardMove: true, at: [0, 1], t: 0.35, d: 0.9, ease: 'linear' });
  expect(right.fxDo).toEqual([move]);
  expect(bond).toEqual(objects[2]);
  expect(color).toMatchObject({ k: 'col', c: destinationColor, at: [0, 1], t: 0.75, d: 0.5, ease: 'out' });
  const actionIds = [equation.fxIn.visualAction, move.visualAction, color.visualAction];
  expect(actionIds.every(Boolean)).toBe(true);
  expect(new Set(actionIds).size).toBe(3);

  // Freeze the app clock so sampled frames measure authored timing rather than host speed.
  const pauseTime = on => page.evaluate(value => window.lousaAnim.animSetPaused(value), on);
  const sampleAt = milliseconds => page.evaluate(elapsed => {
    const app = window.lousaAnim;
    app.ACLK.t = app.STEP.t0 + elapsed;
    const objects = app.animDisplay().list;
    const get = id => objects.find(o => o.id === id);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = get('plot').series[0].c;
    return {
      formulaVisible: Boolean(get('equation')),
      leftX: get('left-atom').x,
      spacing: get('right-atom').x - get('left-atom').x,
      color: ctx.fillStyle
    };
  }, milliseconds);
  const step = page.locator('#stepBar .sblab');
  const rehearse = async panel => {
    await panel.getByRole('button', { name: 'Ensaiar com PgDn / PgUp' }).click();
    await expect(step).toHaveText('0 / 1');
    await pauseTime(true);
    await page.keyboard.press('PageDown');
    await expect(step).toHaveText('1 / 1');
  };

  await rehearse(panel);
  expect(await sampleAt(100)).toEqual({ formulaVisible: false, leftX: left.x, spacing: 105, color: originalColor });
  const halfway = await sampleAt(800);
  expect(halfway.formulaVisible).toBe(true);
  expect(halfway.leftX).toBeCloseTo(left.x + move.dx / 2, 3);
  expect(halfway.spacing).toBeCloseTo(105, 3);
  expect(halfway.color).not.toBe(originalColor);
  expect(halfway.color).not.toBe(destinationColor);
  const finished = await sampleAt(1500);
  expect(finished.leftX).toBeCloseTo(left.x + move.dx, 3);
  expect(finished.color).toBe(destinationColor);

  await page.keyboard.press('PageUp');
  await expect(step).toHaveText('0 / 1');
  const rewinding = await sampleAt(350);
  expect(rewinding.leftX).toBeGreaterThan(left.x);
  expect(rewinding.leftX).toBeLessThan(finished.leftX);
  expect(rewinding.color).not.toBe(destinationColor);
  expect(await sampleAt(1500)).toEqual({ formulaVisible: false, leftX: left.x, spacing: 105, color: originalColor });
  await pauseTime(false);
  await page.keyboard.press('Escape');

  const saved = await saveBoard(page);
  expect(saved.doc.pages[0].objects).toEqual(authored.objects);
  await importBoard(page, saved);
  await page.getByRole('button', { name: 'Substituir o quadro atual', exact: true }).click();
  const reopened = await openVisualSteps(page);
  await expect(reopened.getByRole('listitem')).toHaveCount(1);
  await rehearse(reopened);
  expect(await sampleAt(1500)).toEqual(finished);
  await pauseTime(false);
});


test('exports a playable offline WebM using the authored cue and preserves the board', async ({ page }) => {
  const fixture = manualFixture([{
    id:'video-shape', t:'shape', s:'rect', x1:100, y1:160, x2:200, y2:260, c:'#e42322', w:4, fill:'solid',
    fxDo:[{at:[0,1], k:'mv', boardMove:true, dx:350, dy:0, visualAction:'video-move', t:0, d:0.3, ease:'linear'}]
  }]);
  fixture.doc.pages[0].stops = [[0,0,854,480]];
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects.length).toBe(1);
  await page.locator('#stepBar .sbstart').click();
  const board = await docState(page);
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem',{name:'Exportar vídeo (WebM)…',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Exportar vídeo (WebM)',exact:true});
  await dialog.getByRole('combobox',{name:'Resolução',exact:true}).selectOption('480');
  await dialog.getByRole('combobox',{name:'Pausa por passo',exact:true}).selectOption('500');
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Exportar vídeo',exact:true}).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.webm$/i);
  expect(await download.failure()).toBeNull();
  const encoded = (await readFile(await download.path())).toString('base64');
  const result = await page.evaluate(async encoded => {
    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
    const video = document.createElement('video');
    video.muted = true;
    const wait = name => new Promise((resolve,reject) => {
      video.addEventListener(name,resolve,{once:true});
      video.addEventListener('error',() => reject(new Error(video.error?.message || 'Video decode error')),{once:true});
    });
    try {
      const loaded = wait('loadeddata');
      video.src = url;
      await loaded;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      const colors = () => {
        context.drawImage(video,0,0);
        return [150,500].map(x => {
          const [r,g,b] = context.getImageData(x,210,1,1).data;
          return r > 150 && g < 90 && b < 90;
        });
      };
      const frameAt = async time => {
        const sought = wait('seeked');
        video.currentTime = time;
        await sought;
        return colors();
      };
      const first = await frameAt(0.16), later = await frameAt(1.1);
      return {width:canvas.width,height:canvas.height,first,later};
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }, encoded);
  expect(result).toEqual({width:854,height:480,first:[true,false],later:[false,true]});
  await expect(dialog).toBeHidden();
  expect(await docState(page)).toEqual(board);
  await expect(page.locator('#stepBar .sblab')).toHaveText('0 / 1');
});

test('the Steps menu reuses its launcher to close the open sidebar', async ({page}) => {
  const launcher = async () => {
    await page.locator('#brandBtn').click();
    await page.getByRole('menuitem',{name:'Passos…',exact:true}).click();
  };
  const panel = page.getByRole('complementary',{name:'Passos',exact:true});
  await launcher();
  await expect(panel).toBeVisible();
  await launcher();
  await expect(panel).toBeHidden();
});

test('atomic orbital visibility and placement reverse on the same controls', async ({page}) => {
  const launcher = page.locator('#rb-orbital');
  await launcher.click();
  await expect(launcher).toHaveAttribute('aria-expanded','true');
  const rotation = page.locator('#orbBar').getByRole('button',{name:'Girar',exact:true});
  const initiallyRotating = await rotation.getAttribute('aria-pressed');
  await rotation.click();
  await expect(rotation).toHaveAttribute('aria-pressed',String(initiallyRotating !== 'true'));
  await rotation.click();
  await expect(rotation).toHaveAttribute('aria-pressed',initiallyRotating);
  const placement = page.getByRole('button',{name:'Colocar num átomo',exact:true});
  await expect(placement).toHaveAttribute('aria-pressed','false');
  await placement.click();
  await expect(placement).toHaveAttribute('aria-pressed','true');
  await placement.click();
  await expect(placement).toHaveAttribute('aria-pressed','false');
  await placement.click();
  await page.keyboard.press('Escape');
  await expect(placement).toHaveAttribute('aria-pressed','false');
  await placement.click();
  await launcher.click();
  await expect(launcher).toHaveAttribute('aria-expanded','false');
  await launcher.click();
  await expect(placement).toHaveAttribute('aria-pressed','false');
  expect((await docState(page)).pages[0].objects).toHaveLength(0);
});

test('the interacting orbital play control pauses at its current distance and resumes', async ({page}) => {
  const fixture = boardFixture();
  const orbital = {n:1,l:0,m:0,z:1,E:-13.61};
  const diagram = {
    id:'lcao-switch',t:'lcao',x:320,y:180,w:580,h:420,fs:20,R:1.4,R0:9,
    mode:'both',A:orbital,B:orbital,ne:2,
  };
  fixture.doc.pages = [{...fixture.doc.pages[0],scriptCues:[],objects:[diagram]}];
  await importBoard(page,fixture);
  await expect.poll(async () => (await docState(page)).pages[0].objects[0]?.id).toBe(diagram.id);
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text,...args){
      if (/^R = [\d.,]+ a₀$/.test(text)) window.orbitalDistance = Number(text.slice(4,-3).replace(',','.'));
      return draw.call(this,text,...args);
    };
  });
  const play = () => page.mouse.click(diagram.x+27.6,diagram.y+diagram.h-22.5);
  const distance = () => page.evaluate(() => window.orbitalDistance);
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const pauseAll = page.getByRole('button',{name:'Pausa das animações',exact:true});
  await play();
  await expect(pauseAll).toBeVisible();
  await expect.poll(distance).toBeLessThan(8.6);
  await play();
  await expect(pauseAll).toBeHidden();
  await frame();
  const frozen = await distance();
  expect(frozen).toBeGreaterThan(diagram.R);
  await frame();
  expect(await distance()).toBe(frozen);
  await play();
  await expect(pauseAll).toBeVisible();
  await frame();
  expect(await distance()).toBeLessThanOrEqual(frozen);
  await expect.poll(distance).toBeLessThan(frozen-0.1);
  await page.mouse.click(diagram.x+diagram.w/2,diagram.y+diagram.h/2,{button:'right'});
  const approach = page.getByRole('menuitemcheckbox',{name:'Animação de aproximação',exact:true});
  await expect(approach).toHaveAttribute('aria-checked','true');
  await approach.click();
  await expect(approach).toHaveAttribute('aria-checked','false');
  await approach.click();
  await expect(approach).toHaveAttribute('aria-checked','true');
  await expect(approach).toHaveAttribute('aria-checked','false',{timeout:6000});
});
