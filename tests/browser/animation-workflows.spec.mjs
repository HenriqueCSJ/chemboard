import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { copyFile, mkdtemp, rmdir, unlink } from 'node:fs/promises';

let standaloneDirectory, standaloneHtml;
test.beforeAll(async () => {
  standaloneDirectory = await mkdtemp(join(tmpdir(), 'chemboard-animation-workflows-'));
  standaloneHtml = join(standaloneDirectory, 'ChemBoard.html');
  await copyFile(resolve('index.html'), standaloneHtml);
});
test.afterAll(async () => {
  if (standaloneHtml) await unlink(standaloneHtml);
  if (standaloneDirectory) await rmdir(standaloneDirectory);
});

test.beforeEach(async ({page, context}) => {
  await context.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
  await page.clock.install();
  await page.goto(pathToFileURL(standaloneHtml).href);
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const welcome = page.locator('.welcome-modal');
  if (await welcome.count()) {
    await welcome.getByRole('button', {name: 'Português (Brasil)', exact: true}).click();
    await welcome.getByRole('button', {name: 'Começar com o quadro vazio'}).click();
  }
});

test.afterEach(async ({page}) => {
  expect(await page.pageErrors()).toEqual([]);
});

const readBoard = page => page.evaluate(() => JSON.parse(window.lousaAnim.saveJSON()));
const currentPage = async page => {
  const board = await readBoard(page);
  return board.pages[board.cur];
};
const selection = page => page.evaluate(() => [...window.lousaAnim.S.sel]);
const atom = (id, el, x, y) => ({id, el, x, y, t: 'atom', e: [], q: 0, fs: 36});
const bond = (id, a, b, o = 1) => ({id, a, b, o, t: 'bond', k: 'cov'});
const water = () => [
  atom('oxygen', 'O', 285, 290),
  atom('left-hydrogen', 'H', 222, 351),
  atom('right-hydrogen', 'H', 372, 332),
  bond('left-bond', 'oxygen', 'left-hydrogen'),
  bond('right-bond', 'oxygen', 'right-hydrogen'),
];
const connectedIds = () => water().map(object => object.id);

async function openFixture(page, objects, view = {s:1,ox:0,oy:0}) {
  await page.locator('#openInput').setInputFiles({
    name: 'animation-workflow.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      app: 'lousa-quimica', v: 2,
      doc: {
        v: 1, cur: 0, pages: [{
          id: 'animation-workflow', name: 'Animation workflow',
          view, objects,
        }],
      },
      assets: {},
    })),
  });
  await expect.poll(async () => (await currentPage(page)).id).toBe('animation-workflow');
  await page.locator('[data-tool="select"]').click();
}

async function openSteps(page) {
  await page.locator('#brandBtn').click();
  await page.getByRole('menuitem', {name: 'Passos…', exact: true}).click();
  const panel = page.getByRole('complementary', {name: 'Passos', exact: true});
  await expect(panel).toBeVisible();
  return panel;
}

const liveModel = async page => (await currentPage(page)).objects.find(object => object.t === 'spatial');
const lonePairButton = page => page.locator('#optbar').getByRole('button', {name: 'Pares isolados', exact: true});

async function insertWaterModel(page) {
  await openFixture(page, water());
  await page.mouse.click(285, 290);
  await page.locator('#rb-cube').click();
  await page.getByRole('button', {name: 'Inserir modelo 3D', exact: true}).click();
  return liveModel(page);
}

async function violetPixels(page, {x,y,w,h}) {
  return page.evaluate(({x,y,w,h}) => {
    const canvas = document.querySelector('#board'), scale = canvas.width/canvas.clientWidth;
    const {data} = canvas.getContext('2d').getImageData(
      (x+w*0.12)*scale,(y+h*0.12)*scale,w*0.76*scale,h*0.76*scale,
    );
    let violet = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i+1], b = data[i+2];
      if (b > r+12 && r > g+7) violet++;
    }
    return violet;
  }, {x,y,w,h});
}

test('inserted water retains visible lone pairs and orbits inside its frame', async ({page}) => {
  const before = await insertWaterModel(page);
  expect(before.lonePairMode).toBe('central');
  expect(before.lonePairs).toHaveLength(2);
  for (const lp of before.lonePairs) {
    expect(lp).toMatchObject({site:'O1',n:2,terminal:false});
    expect(Math.hypot(...lp.dir)).toBeCloseTo(1);
  }
  const pairs = lonePairButton(page);
  await expect(pairs).toHaveAttribute('aria-pressed','true');
  await expect.poll(() => violetPixels(page,before)).toBeGreaterThan(100);
  const visiblePixels = await violetPixels(page,before);
  await pairs.click();
  await expect(pairs).toHaveAttribute('aria-pressed','false');
  await expect.poll(() => violetPixels(page,before)).toBeLessThan(visiblePixels-100);
  await pairs.click();
  await expect(pairs).toHaveAttribute('aria-pressed','true');
  expect((await liveModel(page)).lonePairMode).toBe('central');
  await page.locator('#b-undo').click();
  await expect(pairs).toHaveAttribute('aria-pressed','false');
  await page.locator('#b-undo').click();
  await expect(pairs).toHaveAttribute('aria-pressed','true');

  const orbit = page.getByRole('button', {name:'Girar em 3D',exact:true});
  await orbit.click();
  await expect(orbit).toHaveAttribute('aria-pressed','true');
  await page.mouse.move(before.x+before.w*0.82,before.y+before.h*0.56);
  await page.mouse.down();
  await page.mouse.move(before.x+before.w*0.70,before.y+before.h*0.23,{steps:8});
  await page.mouse.up();
  const rotated = await liveModel(page);
  expect(Math.abs(rotated.camera[2]-before.camera[2])).toBeGreaterThan(15);
  expect(rotated).toMatchObject({x:before.x,y:before.y,w:before.w,h:before.h,
    sites:before.sites,lonePairs:before.lonePairs});
  await page.keyboard.press('Escape');
  await expect(orbit).toHaveAttribute('aria-pressed','false');
  expect(await selection(page)).toEqual([before.id]);
});

test('the same 3D viewer controls turn overlays and the panel on and off', async ({page}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type.startsWith('webgl') ? null : getContext.call(this,type,...args);
    };
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
      if (this.canvas.id === 'v3Canvas' && /°$/.test(text)) window.drawnViewerAngles++;
      return fillText.call(this,text,...args);
    };
    window.drawnViewerAngles = 0;
  });
  await page.reload();
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  await openFixture(page,water());
  await page.mouse.click(285,290);
  const launcher = page.locator('#rb-cube');
  const viewer = page.locator('#v3Panel');
  await launcher.click();
  await expect(launcher).toHaveAttribute('aria-expanded','true');
  await expect(viewer).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.drawnViewerAngles)).toBeGreaterThan(0);
  for (const [label,initial] of [['Ângulos',true],['Rótulos',false],['Medir',false],['Girar',true],['Ampliar',false],['Todos os pares',false],['Pares isolados',true]]) {
    const control = viewer.getByRole('button',{name:label,exact:true});
    await expect(control).toHaveAttribute('aria-pressed',String(initial));
    await control.click();
    await expect(control).toHaveAttribute('aria-pressed',String(!initial));
    if (label === 'Ângulos'){
      const drawn = await page.evaluate(() => new Promise(resolve => {
        window.drawnViewerAngles = 0;
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.drawnViewerAngles)));
      }));
      expect(drawn).toBe(0);
    }
    if (label === 'Pares isolados') await expect(viewer.getByRole('button',{name:'Todos os pares',exact:true})).toBeDisabled();
    await control.click();
    await expect(control).toHaveAttribute('aria-pressed',String(initial));
  }
  await launcher.click();
  await expect(launcher).toHaveAttribute('aria-expanded','false');
  await expect(viewer).toBeHidden();
});

test('atomic-orbital overlays can be hidden and restored with the same toolbar buttons', async ({page}) => {
  await page.setViewportSize({width:1800,height:850});
  await openFixture(page,water());
  await page.mouse.click(285,290);
  const attachedOrbitals = async () => (await currentPage(page)).objects.filter(o => o.t === 'orb');
  const more = page.locator('#optbar').getByRole('button',{name:'Mais opções da ferramenta'});
  await more.click();
  const pOrbital = page.getByRole('button',{name:'p ⟂',exact:true});
  const hybrids = page.getByRole('button',{name:'Híbridos',exact:true});
  await expect(pOrbital).toHaveAttribute('aria-pressed','false');
  await pOrbital.click();
  await expect(pOrbital).toHaveAttribute('aria-pressed','true');
  const [perp] = await attachedOrbitals();
  expect(perp).toMatchObject({at:'oxygen',atomOrbRole:'perp'});
  await hybrids.click();
  await expect(hybrids).toHaveAttribute('aria-pressed','true');
  const combined = await attachedOrbitals();
  expect(combined.filter(o => o.atomOrbRole === 'hybrid')).toHaveLength(4);
  await hybrids.click();
  await expect(hybrids).toHaveAttribute('aria-pressed','false');
  expect((await attachedOrbitals()).filter(o => !o.atomOrbHidden)).toEqual([perp]);
  await pOrbital.click();
  await expect(pOrbital).toHaveAttribute('aria-pressed','false');
  expect((await attachedOrbitals()).every(o => o.atomOrbHidden)).toBe(true);
  await hybrids.click();
  await pOrbital.click();
  expect(await attachedOrbitals()).toEqual(combined);
});

test('partial-charge and orbital checks stay open so a second click reverses them', async ({page}) => {
  await openFixture(page,water());
  await page.mouse.click(285,290,{button:'right'});
  const menu = page.getByRole('menu');
  const positive = menu.getByRole('menuitemcheckbox',{name:'Carga parcial δ+',exact:true});
  const negative = menu.getByRole('menuitemcheckbox',{name:'Carga parcial δ−',exact:true});
  const oxygen = async () => (await currentPage(page)).objects.find(o => o.id === 'oxygen');
  await positive.click();
  await expect(positive).toHaveAttribute('aria-checked','true');
  expect((await oxygen()).pc).toBe('+');
  await negative.click();
  await expect(positive).toHaveAttribute('aria-checked','false');
  await expect(negative).toHaveAttribute('aria-checked','true');
  expect((await oxygen()).pc).toBe('-');
  await negative.click();
  await expect(negative).toHaveAttribute('aria-checked','false');
  expect((await oxygen()).pc).toBeUndefined();
  const sOrbital = menu.getByRole('menuitemcheckbox',{name:'Orbital s',exact:true});
  await sOrbital.click();
  await expect(sOrbital).toHaveAttribute('aria-checked','true');
  await sOrbital.click();
  await expect(sOrbital).toHaveAttribute('aria-checked','false');
  const orb = (await currentPage(page)).objects.find(o => o.t === 'orb');
  expect(orb).toMatchObject({at:'oxygen',atomOrbRole:'s',atomOrbHidden:true});
});

test('legacy live models recover and save lone pairs in the Canvas renderer', async ({page}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type.startsWith('webgl') ? null : getContext.call(this,type,...args);
    };
  });
  await page.reload();
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const legacy = {
    id:'legacy-water',t:'spatial',style3d:'bs',x:450,y:190,w:320,h:320,unit:85,
    camera:[-28,24,0],c:'p0',
    sites:[
      {id:'O1',el:'O',p:[0,0,0],c:'#e84540',r3:0.38},
      {id:'H1',el:'H',p:[-0.78,-0.60,0],c:'#dddddd',r3:0.26},
      {id:'H2',el:'H',p:[0.78,-0.60,0],c:'#dddddd',r3:0.26},
    ],
    edges:[['O1','H1',{kind:'cov',order:1}],['O1','H2',{kind:'cov',order:1}]],
  };
  await openFixture(page,[legacy]);
  await page.mouse.click(610,350);
  const pairs = lonePairButton(page);
  await expect(pairs).toHaveAttribute('aria-pressed','false');
  const hidden = await violetPixels(page,legacy);
  await pairs.click();
  await expect(pairs).toHaveAttribute('aria-pressed','true');
  await expect.poll(() => violetPixels(page,legacy)).toBeGreaterThan(hidden+100);
  const updated = await liveModel(page);
  expect(updated).toMatchObject({camera:legacy.camera,sites:legacy.sites,lonePairMode:'all'});
  expect(updated.lonePairs).toHaveLength(2);
  const saved = await readBoard(page);
  await page.locator('#openInput').setInputFiles({
    name:'lone-pairs.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({app:'lousa-quimica',v:2,doc:saved,assets:{}})),
  });
  const confirm = page.getByRole('button',{name:'Substituir o quadro atual',exact:true});
  await expect(confirm).toBeVisible();
  await confirm.click();
  await page.mouse.click(610,350);
  await expect(pairs).toHaveAttribute('aria-pressed','true');
  expect((await liveModel(page)).lonePairs).toEqual(updated.lonePairs);
});

test('Shift-selecting a live model after selecting the whole Lewis molecule enables the same morph', async ({page}) => {
  await openFixture(page, water());
  await page.mouse.click(285, 290);
  await page.locator('#rb-cube').click();
  await page.getByRole('button', {name: 'Inserir modelo 3D', exact: true}).click();
  const model = (await currentPage(page)).objects.find(object => object.t === 'spatial');
  expect(model).toBeTruthy();

  const steps = await openSteps(page);
  await page.mouse.dblclick(285, 290);
  await expect.poll(async () => (await selection(page)).sort()).toEqual(connectedIds().sort());
  await page.keyboard.down('Shift');
  await page.mouse.click(model.x + model.w * 0.2, model.y + model.h * 0.5);
  await page.keyboard.up('Shift');

  const morph = steps.getByRole('button', {name: 'Mover entre passos…', exact: true});
  await expect(morph).toBeEnabled();
  await morph.click();
  await expect(page.getByText('Cada átomo e ligação se move', {exact: false})).toBeVisible();
  await page.getByRole('button', {name: 'Aplicar ao passo', exact: true}).click();
  const committed = (await currentPage(page)).objects;
  const target = committed.find(object => object.id === model.id);
  expect(target.stMorph.fromGroup.sort()).toEqual(connectedIds().sort());
  expect(new Map(target.stMorph.atomPairs)).toEqual(new Map(
    model.sites.map(site => [site.sourceAtomId, site.id]),
  ));
});

test('a blank canvas click during rehearsal keeps the cue active and Escape restores Steps', async ({page}) => {
  const rectangle = {
    id: 'cue-block', t: 'shape', s: 'rect', x1: 300, y1: 220,
    x2: 420, y2: 340, c: '#008844', w: 3, fill: 'solid', stIn: [0, 1],
  };
  await openFixture(page, [rectangle]);
  const steps = await openSteps(page);
  await page.mouse.click(360, 280);
  const before = await currentPage(page);
  const originalSelection = await selection(page);
  expect(originalSelection).toEqual(['cue-block']);

  await steps.getByRole('button', {name: 'Ensaiar com PgDn / PgUp', exact: true}).click();
  await page.keyboard.press('PageDown');
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 1');
  await page.mouse.click(585, 440);
  await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 1');
  expect((await currentPage(page)).objects).toEqual(before.objects);

  await page.keyboard.press('Escape');
  await expect(steps).toBeVisible();
  await expect(steps.getByRole('listitem').getByText('1 · Aparecer', {exact: true})).toBeVisible();
  expect(await selection(page)).toEqual(originalSelection);
  expect(await currentPage(page)).toEqual(before);
});

async function expect3DMorphFrame(page) {
  const moved = await page.evaluate(() => {
    const frame = window.lousaAnim.animDisplay()?.list.find(object =>
      object.t === 'fxg' && object.geometry?.dots?.length === 3,
    );
    if (!frame || !frame.geometry.rods.length) return false;
    const marker = frame.sourceLabels.find(({a}) => a.id === 'oxygen');
    if (!marker) return false;
    const oxygen = frame.view.point(marker.p);
    return Math.hypot(oxygen[0] - 285, oxygen[1] - 290) > 1;
  });
  expect(moved).toBe(true);
}

test('Animate to 3D previews real atom motion in place, then commits a single undoable step', async ({page}) => {
  await openFixture(page, water());
  await page.mouse.dblclick(285, 290);
  const before = await readBoard(page);
  const selected = await selection(page);
  const command = page.getByRole('button', {name: 'Animar em 3D', exact: true});
  const preview = page.getByRole('dialog', {name: 'Prévia da animação', exact: true});

  const clockTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(clockTime + 250);
  await command.click();
  await expect(preview).toBeVisible();
  await page.clock.runFor(420);
  await expect3DMorphFrame(page);
  await page.mouse.click(645, 585);
  await expect(preview).toBeVisible();
  await page.clock.runFor(2400);
  expect(await page.evaluate(() => window.lousaAnim.animDisplay()?.list.some(object => object.t === 'spatial'))).toBe(true);
  await preview.getByRole('button', {name: 'Reproduzir de novo', exact: true}).click();
  await page.clock.runFor(420);
  await expect3DMorphFrame(page);
  expect(await readBoard(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await page.clock.resume();
  await expect(preview).toBeHidden();
  expect(await readBoard(page)).toEqual(before);
  expect(await selection(page)).toEqual(selected);

  await command.click();
  await preview.getByRole('button', {name: 'Adicionar ao passo', exact: true}).click();
  const objects = (await currentPage(page)).objects;
  const model = objects.find(object => object.t === 'spatial');
  expect(model.stMorph.fromGroup.sort()).toEqual(connectedIds().sort());
  expect(new Map(model.stMorph.atomPairs)).toEqual(new Map(
    model.sites.map(site => [site.sourceAtomId, site.id]),
  ));
  expect(objects.filter(object => object.stOut)).toHaveLength(5);
  expect(model.showAtomLabels).toBe(false);
  const labels = page.locator('#optbar').getByRole('button',{name:'Rótulos dos átomos',exact:true});
  await expect(labels).toHaveAttribute('aria-pressed','false');
  await page.evaluate(() => {
    window.drawnOxygenLabels = 0;
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
      if (text === 'O1') window.drawnOxygenLabels++;
      return fillText.call(this,text,...args);
    };
  });
  await labels.click();
  await expect(labels).toHaveAttribute('aria-pressed','true');
  await expect.poll(() => page.evaluate(() => window.drawnOxygenLabels)).toBeGreaterThan(0);
  expect((await liveModel(page)).sites).toEqual(model.sites);
  await labels.click();
  await expect(labels).toHaveAttribute('aria-pressed','false');
  expect((await liveModel(page)).showAtomLabels).toBe(false);
  await page.locator('#b-undo').click();
  await expect(labels).toHaveAttribute('aria-pressed','true');
  await page.locator('#b-undo').click();
  await expect(labels).toHaveAttribute('aria-pressed','false');

  await page.locator('#b-undo').click();
  expect(await readBoard(page)).toEqual(before);
});

function waterReaction() {
  return [
    atom('hydrogen-1', 'H', 190, 300),
    atom('hydrogen-2', 'H', 246, 300),
    bond('hydrogen-bond', 'hydrogen-1', 'hydrogen-2'),
    atom('dioxygen-1', 'O', 340, 300),
    atom('dioxygen-2', 'O', 396, 300),
    bond('dioxygen-bond', 'dioxygen-1', 'dioxygen-2', 2),
    {
      id: 'reaction-arrow', t: 'shape', s: 'arrow', x1: 520, y1: 300,
      x2: 680, y2: 300, w: 3, c: 'p0', fill: 'none',
    },
    atom('water-oxygen', 'O', 800, 300),
    atom('water-hydrogen-1', 'H', 760, 355),
    atom('water-hydrogen-2', 'H', 840, 355),
    bond('water-bond-1', 'water-oxygen', 'water-hydrogen-1'),
    bond('water-bond-2', 'water-oxygen', 'water-hydrogen-2'),
  ];
}

test('Animate to 3D reuses its linked live model on a narrow canvas', async ({page}) => {
  await page.setViewportSize({width: 669, height: 880});
  await openFixture(page,water());
  await page.mouse.click(285,290);
  await page.keyboard.press('KeyD');
  await page.getByRole('button',{name:'Inserir modelo 3D',exact:true}).click();
  const before = await readBoard(page);
  const linked = before.pages[0].objects.find(o => o.t === 'spatial');
  await page.mouse.click(285,290);
  await page.getByRole('button',{name:'Animar em 3D',exact:true}).click();
  const preview = page.getByRole('dialog',{name:'Prévia da animação',exact:true});
  await expect(preview).toBeVisible();
  const commit = preview.getByRole('button',{name:'Adicionar ao passo',exact:true});
  await expect(commit).toBeInViewport({ratio:1});
  expect(await readBoard(page)).toEqual(before);
  await commit.click();
  const models = (await currentPage(page)).objects.filter(o => o.t === 'spatial');
  expect(models).toHaveLength(1);
  expect(models[0]).toMatchObject(linked);
  expect(models[0].stMorph.atomPairs).toHaveLength(3);
  await page.locator('#b-undo').click();
  expect(await readBoard(page)).toEqual(before);
});

test('Animate reaction previews a balanced compact equation without navigating or modifying the page', async ({page}) => {
  await openFixture(page, waterReaction());
  await page.mouse.click(600, 300);
  const before = await readBoard(page);
  const selected = await selection(page);
  const command = page.getByRole('button', {name: 'Animar reação', exact: true});
  const preview = page.getByRole('dialog', {name: 'Prévia da animação', exact: true});

  await command.click();
  await expect(preview.getByText('2 H₂ + O₂ → 2 H₂O', {exact: false})).toBeVisible();
  await page.waitForFunction(() => {
    const moving = window.lousaAnim.animDisplay()?.list.filter(object =>
      object.t === 'atom' && object._f > 0.05 && object._f < 0.95,
    );
    return moving?.length === 6;
  });
  await expect(page.locator('#pgLabel')).toHaveText('1 / 1');
  expect(await readBoard(page)).toEqual(before);
  await preview.getByRole('button', {name: 'Cancelar', exact: true}).click();
  await expect(preview).toBeHidden();
  expect(await readBoard(page)).toEqual(before);
  expect(await selection(page)).toEqual(selected);

  await command.click();
  await preview.getByRole('button', {name: 'Criar página animada', exact: true}).click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  const after = await readBoard(page);
  expect(after.pages[0]).toEqual(before.pages[0]);
  const atoms = after.pages[1].objects.filter(object => object.t === 'atom');
  const mappedProducts = atoms.filter(object => object.mf);
  expect(mappedProducts).toHaveLength(6);
  expect(mappedProducts.filter(object => object.el === 'O')).toHaveLength(2);
  expect(mappedProducts.filter(object => object.el === 'H')).toHaveLength(4);
  expect(new Set(mappedProducts.map(object => object.mf)).size).toBe(6);

  await page.locator('#b-undo').click();
  await expect(page.locator('#pgLabel')).toHaveText('1 / 1');
  expect(await readBoard(page)).toEqual(before);
  expect(await selection(page)).toEqual(selected);
  await page.locator('#b-redo').click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  expect(await readBoard(page)).toEqual(after);
});


test('Animate reaction adds an already balanced drawing as one step on that page', async ({page}) => {
  const expanded = waterReaction().concat([
    atom('hydrogen-3', 'H', 190, 405),
    atom('hydrogen-4', 'H', 246, 405),
    bond('second-hydrogen-bond', 'hydrogen-3', 'hydrogen-4'),
    atom('second-water-oxygen', 'O', 800, 453),
    atom('second-water-hydrogen-1', 'H', 760, 508),
    atom('second-water-hydrogen-2', 'H', 840, 508),
    bond('second-water-bond-1', 'second-water-oxygen', 'second-water-hydrogen-1'),
    bond('second-water-bond-2', 'second-water-oxygen', 'second-water-hydrogen-2'),
  ]);
  await openFixture(page, expanded);
  await page.mouse.click(600, 300);
  const before = await readBoard(page);
  await page.getByRole('button', {name: 'Animar reação', exact: true}).click();
  const preview = page.getByRole('dialog', {name: 'Prévia da animação', exact: true});
  await preview.getByRole('button', {name: 'Adicionar passo da reação', exact: true}).click();

  await expect(page.locator('#pgLabel')).toHaveText('1 / 1');
  const objects = (await currentPage(page)).objects;
  expect(objects).toHaveLength(expanded.length);
  expect(objects.filter(object => object.t === 'atom' && object.mf)).toHaveLength(6);
  await page.locator('#b-undo').click();
  expect(await readBoard(page)).toEqual(before);
});

test('the reaction scope editor can exclude an unrelated detected molecule without deleting it', async ({page}) => {
  const extraMolecule = [
    atom('nitrogen-1', 'N', 335, 415),
    atom('nitrogen-2', 'N', 390, 415),
    bond('nitrogen-bond', 'nitrogen-1', 'nitrogen-2', 3),
  ];
  await openFixture(page, waterReaction().concat(extraMolecule));
  await page.mouse.click(600, 300);
  const before = await readBoard(page);
  await page.getByRole('button', {name: 'Animar reação', exact: true}).click();
  const config = page.getByRole('dialog', {name: 'Coeficientes da reação', exact: true});
  const includeNitrogen = config.getByRole('checkbox', {name: 'Incluir N₂ nos reagentes', exact: true});
  const previewButton = config.getByRole('button', {name: 'Pré-visualizar reação', exact: true});
  await expect(includeNitrogen).toBeChecked();
  await expect(previewButton).toBeDisabled();
  await includeNitrogen.uncheck();
  await expect(config.getByRole('spinbutton', {name: 'Reagentes H₂', exact: true})).toHaveValue('2');
  await expect(config.getByRole('spinbutton', {name: 'Reagentes O₂', exact: true})).toHaveValue('1');
  await expect(config.getByRole('spinbutton', {name: 'Produtos H₂O', exact: true})).toHaveValue('2');
  await previewButton.click();
  const preview = page.getByRole('dialog', {name: 'Prévia da animação', exact: true});
  await expect(preview).toBeVisible();
  await preview.getByRole('button', {name: 'Criar página animada', exact: true}).click();
  await expect(page.locator('#pgLabel')).toHaveText('2 / 2');
  const after = await readBoard(page);
  expect(after.pages[0]).toEqual(before.pages[0]);
  expect(after.pages[1].objects.filter(object => object.t === 'atom' && object.el === 'N')).toHaveLength(0);
});

for (const {size, zoom} of [{size:0.45,zoom:1.6}, {size:1.6,zoom:0.85}]) {
  test(`Animate to 3D matches the projected size of a ${size}× Lewis structure`, async ({page}) => {
    const drawing = water().map(o => o.t === 'atom'
      ? {...o,x:285+(o.x-285)*size,y:290+(o.y-290)*size,fs:o.fs*size} : o);
    await openFixture(page,drawing,{s:zoom,ox:0,oy:0});
    await page.mouse.dblclick(285*zoom,290*zoom);
    await page.getByRole('button',{name:'Animar em 3D',exact:true}).click();
    await page.getByRole('button',{name:'Adicionar ao passo',exact:true}).click();
    const steps = await openSteps(page);
    await steps.getByRole('button',{name:'Ensaiar com PgDn / PgUp',exact:true}).click();
    await page.keyboard.press('PageDown');
    await expect(page.locator('#stepBar .sblab')).toHaveText('1 / 1');

    const result = await page.evaluate(() => {
      const {atoms,flatBox,view,model} = [...window.lousaAnim.STEP.motion.targets.values()][0].molecule;
      const spheres = model.sites.map((site,i) => {
        const [x,y,,scale] = view.point(site.p);
        return {x,y,r:atoms[i].r*scale};
      });
      const x1 = Math.min(...spheres.map(a=>a.x-a.r)), x2 = Math.max(...spheres.map(a=>a.x+a.r));
      const y1 = Math.min(...spheres.map(a=>a.y-a.r)), y2 = Math.max(...spheres.map(a=>a.y+a.r));
      return {
        sourceSpan:Math.max(flatBox.w,flatBox.h)-24,
        targetSpan:Math.max(x2-x1,y2-y1),
        centerError:Math.hypot((x1+x2)/2-flatBox.x-flatBox.w/2,(y1+y2)/2-flatBox.y-flatBox.h/2),
      };
    });
    expect(result.targetSpan / result.sourceSpan).toBeCloseTo(1);
    expect(result.centerError).toBeLessThan(1);
  });
}

test('Animate reaction distinguishes an impossible mixture from multiple valid ratios', async ({page}) => {
  // H2 + H2O -> O2 + H2O2 has no positive balance.
  const chain = (name, elements, start) => [...elements].flatMap((el,i) => {
    const id = name+i;
    return [atom(id, el, start+45*i, 300),
      ...(i ? [bond('link'+id, name+(i-1), id, name === 'oxygen' ? 2 : 1)] : [])];
  });
  await openFixture(page, [
    ...chain('hydrogen','HH',160),...chain('water','HOH',320),
    waterReaction().find(o => o.id === 'reaction-arrow'),
    ...chain('oxygen','OO',760),...chain('peroxide','HOOH',930),
  ]);
  await page.mouse.click(600,300);
  await page.getByRole('button',{name:'Animar reação',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Coeficientes da reação'});
  await expect(dialog.getByRole('status')).toContainText('Nenhum conjunto de coeficientes positivos');
  await expect(dialog.getByRole('button',{name:'Pré-visualizar reação'})).toBeDisabled();
});
