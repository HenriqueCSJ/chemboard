import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { copyFile, mkdtemp, rmdir, unlink } from 'node:fs/promises';

let offlineDirectory;
let offlineFile;
let offlineUrl;

test.beforeAll(async () => {
  offlineDirectory = await mkdtemp(join(tmpdir(), 'chemboard-autoshape-'));
  offlineFile = join(offlineDirectory, 'ChemBoard.html');
  await copyFile(resolve('index.html'), offlineFile);
  offlineUrl = pathToFileURL(offlineFile).href;
});

test.afterAll(async () => {
  if (offlineFile) await unlink(offlineFile);
  if (offlineDirectory) await rmdir(offlineDirectory);
});

test.beforeEach(async ({ page, context }) => {
  await context.route(/^https?:\/\//, route => route.abort('internetdisconnected'));
  await page.clock.install();
  await page.goto(offlineUrl);
  await page.waitForFunction(() => !!window.lousaAnim?.S.doc);
  const welcome = page.locator('.welcome-modal');
  if (await welcome.count()) {
    await welcome.getByRole('button', { name: 'Português (Brasil)', exact: true }).click();
    await welcome.getByRole('button', { name: 'Começar com o quadro vazio' }).click();
  }
  await page.locator('[data-tool="pen"]').click();
});

async function setShapeMode(page, name) {
  const mode = page.getByRole('button', { name, exact: true });
  if (!(await mode.isVisible())) {
    await page.getByRole('button', { name: 'Mais opções da ferramenta', exact: true }).click();
  }
  await mode.click();
}

async function objects(page) {
  return page.evaluate(() => window.lousaAnim.S.doc.pages[window.lousaAnim.S.doc.cur].objects);
}

function rotateAt(points, cx, cy, angle) {
  const radians = angle * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return points.map(([x,y]) => [cx + x*cos - y*sin, cy + x*sin + y*cos]);
}

// Sample the same rough path that a pen could make instead of supplying exact
// primitive vertices or injecting a shape directly into the board.
function roughPolygon(vertices, jitter = 2.4) {
  const points = [];
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx,dy);
    for (let j = 0; j < 7; j++) {
      const t = j/7;
      const noise = jitter * Math.sin(j*1.55 + i*.45) * Math.sin(t*Math.PI);
      points.push([a[0] + dx*t - dy/length*noise, a[1] + dy*t + dx/length*noise]);
    }
  }
  const start = points[0];
  points.push([start[0] + 2, start[1] + 3]);
  return points;
}

function roughEllipse(cx, cy, rx, ry, angle, fraction = 0.991) {
  return rotateAt(Array.from({ length: 33 }, (_,i) => {
    const a = i*2*Math.PI*fraction/32;
    const noise = 1 + .023*Math.sin(5*a) + .011*Math.cos(11*a);
    return [rx * noise*Math.cos(a), ry * noise*Math.sin(a)];
  }), cx, cy, angle);
}

async function draw(page, points, { hold = false } = {}) {
  const [start, ...rest] = points;
  await page.mouse.move(...start);
  await page.mouse.down();
  for (const point of rest) await page.mouse.move(...point);
  if (hold) await page.clock.runFor(650);
  await page.mouse.up();
}

const angleError = (a,b) => Math.abs(((a-b+45)%90+90)%90-45);

function nativeDimensions(shape) {
  return [Math.abs(shape.x2-shape.x1), Math.abs(shape.y2-shape.y1)].sort((a,b) => a-b);
}

// Centerlines traced from the reported screenshot and scaled uniformly to fit
// the viewport. The drawing order follows the visible endpoints and crossings.
const reportedLoops = [
  {name: 'crossed at top', points: [
    [81,19], [116,13], [164,13], [181,36], [182,65], [167,92],
    [139,115], [92,132], [54,131], [32,120], [6,86], [0,64],
    [4,46], [24,25], [65,5], [103,0], [119,13],
  ]},
  {name: 'overlap at upper left', points: [
    [71,24], [31,39], [4,63], [0,74], [0,91], [5,109],
    [13,123], [32,143], [71,161], [110,160], [153,144], [169,129],
    [180,108], [182,76], [178,54], [169,34], [149,11], [133,0],
    [106,3], [59,19], [37,31], [31,39],
  ]},
  {name: 'gap at left', points: [
    [0,81], [4,63], [12,47], [36,22], [71,4], [105,0],
    [140,7], [166,24], [181,55], [182,88], [167,113], [151,127],
    [137,134], [101,142], [53,143], [42,131], [26,91], [21,64],
    [24,47],
  ]},
  {name: 'irregular egg with overlap', points: [
    [76,28], [79,22], [91,11], [107,4], [121,3], [137,23],
    [154,52], [162,84], [160,138], [150,162], [128,178], [88,182],
    [50,176], [27,163], [10,148], [2,131], [0,115], [5,83],
    [17,62], [33,45], [73,17], [99,4], [119,0],
  ]},
  {name: 'overlap at upper right', points: [
    [72,19], [96,3], [128,0], [156,22], [171,47], [182,83],
    [181,121], [169,149], [145,165], [123,170], [99,170], [56,157],
    [23,124], [0,85], [1,57], [24,31], [71,7], [106,2],
  ]},
  {name: 'crossed at lower left', points: [
    [26,109], [27,73], [35,50], [45,32], [66,14], [86,5],
    [109,0], [132,1], [149,7], [161,18], [168,27], [180,55],
    [182,96], [167,130], [152,146], [130,159], [86,169], [56,168],
    [12,147], [5,140], [1,127], [0,116], [4,104], [38,73],
    [70,58],
  ]},
  {name: 'hook near top', points: [
    [120,9], [106,5], [90,6], [40,34], [9,67], [0,96],
    [4,130], [29,157], [69,173], [115,171], [144,158], [173,128],
    [182,98], [177,53], [157,16], [135,0], [95,3], [65,23],
  ]},
  {name: 'inward tail', points: [
    [0,77], [1,63], [13,37], [42,8], [57,3], [87,0],
    [132,3], [162,18], [177,33], [182,46], [181,83], [173,103],
    [157,124], [128,143], [91,154], [53,155], [35,143], [8,95],
    [5,68], [32,46], [75,30],
  ]},
];

test('AutoShape recognizes the rough circles reported in the screenshot', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  for (const [index, {name, points}] of reportedLoops.entries()) {
    const x = 180 + (index % 4) * 250, y = 165 + Math.floor(index / 4) * 245;
    await draw(page, points.map(([px,py]) => [x+px,y+py]));
    const result = (await objects(page)).at(-1);
    expect.soft({t:result.t,s:result.s},name).toEqual({t:'shape',s:'ellipse'});
  }
  expect(await objects(page)).toHaveLength(reportedLoops.length);
});

test('AutoShape accepts a nearly closed circle when the ends fall short', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, roughEllipse(472,365,76,66,37,0.89));
  expect(await objects(page)).toMatchObject([{t:'shape',s:'ellipse'}]);
});

test('AutoShape fits rotated rectangles and squares while preserving their orientation', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  const angle = 31;
  await draw(page, rotateAt(roughPolygon([[-84,-47],[84,-47],[84,47],[-84,47]]), 455, 375, angle));
  await draw(page, rotateAt(roughPolygon([[-58,-57],[58,-57],[58,57],[-58,57]]), 730, 370, -21));
  const drawn = await objects(page);
  expect(drawn).toHaveLength(2);
  expect(drawn[0]).toMatchObject({ t: 'shape', s: 'rect' });
  expect(angleError(drawn[0].turn || 0, angle)).toBeLessThan(8);
  const [minor,major] = nativeDimensions(drawn[0]);
  expect(minor).toBeGreaterThan(83);
  expect(minor).toBeLessThan(105);
  expect(major).toBeGreaterThan(151);
  expect(major).toBeLessThan(185);
  expect(drawn[1]).toMatchObject({ t: 'shape', s: 'rect' });
  expect(angleError(drawn[1].turn || 0, -21)).toBeLessThan(8);
  const [squareSideA,squareSideB] = nativeDimensions(drawn[1]);
  expect(Math.abs(squareSideA-squareSideB)).toBeLessThan(6);
});

test('AutoShape recognizes a tilted ellipse and a rough triangle', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, roughEllipse(432, 325, 79, 42, -29));
  await draw(page, roughPolygon([[672,415],[830,416],[748,281]]));
  const drawn = await objects(page);
  expect(drawn).toHaveLength(2);
  expect(drawn[0]).toMatchObject({ t: 'shape', s: 'ellipse' });
  expect(angleError(drawn[0].turn || 0, -29)).toBeLessThan(10);
  const [minor,major] = nativeDimensions(drawn[0]);
  expect(major / minor).toBeGreaterThan(1.64);
  expect(major / minor).toBeLessThan(2.14);
  expect(drawn[1].t).toBe('shape');
  expect(['tri','poly']).toContain(drawn[1].s);
  if (drawn[1].s === 'poly') expect(drawn[1].pts).toHaveLength(3);
});

test('AutoShape keeps open loops, spirals, handwriting and zigzags as ink', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, roughEllipse(334, 345, 64, 44, 0, .78));
  await draw(page, [[479,271],[485,309],[491,370],[500,409],[512,379],[520,341],[526,303]]);
  await draw(page, [[672,320],[704,356],[737,320],[772,355],[806,320]]);
  await draw(page, [[888,383],[897,382],[903,383],[910,383]], { hold: true });
  await draw(page, roughEllipse(975,383,10,8,12));
  await draw(page, roughEllipse(1030,380,31,26,0,2));
  const spiral = Array.from({length:37},(_,i) => {
    const t = i/36, angle = t*2.12*Math.PI, radius = 37+23*t;
    return [980+radius*Math.cos(angle),560+radius*Math.sin(angle)];
  });
  await draw(page,spiral);
  expect((await objects(page)).map(o => o.t)).toEqual(Array(7).fill('ink'));
});

test('AutoShape keeps recognizing clear arrows with one or two barbs', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, [[310,368],[355,367],[403,362],[449,358],[496,354],[482,343],[470,334]]);
  await draw(page, [[595,365],[641,365],[693,361],[741,356],[783,352],[753,333],[782,352],[756,373]]);
  const drawn = await objects(page);
  expect(drawn.map(o => [o.t,o.s])).toEqual([['shape','arrow'],['shape','arrow']]);
  expect(drawn[1].x2).toBeGreaterThan(drawn[1].x1 + 150);
});

test('AutoShape preserves the curved shaft of a clear curved arrow', async ({page}) => {
  await setShapeMode(page,'Auto');
  const shaft = Array.from({length:19},(_,i) => {
    const t = i/18;
    return [350+190*t,380-210*t*(1-t)];
  });
  await draw(page,[...shaft,[510,349],[539,379],[499,379]]);
  const [arrow] = await objects(page);
  expect(arrow).toMatchObject({t:'shape',s:'curve'});
  expect(arrow.cy).toBeLessThan(arrow.y1-60);
});

test('AutoShape converts a diagonal line that selects along the stroke and undoes in one action', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, [[386,286],[415,309],[449,341],[485,370],[519,398]]);
  expect(await objects(page)).toMatchObject([{ t: 'shape', s: 'line' }]);
  await page.locator('[data-tool="select"]').click();
  const selectionSize = () => page.evaluate(() => window.lousaAnim.S.sel.size);
  await page.mouse.click(450,340);
  expect(await selectionSize()).toBe(1);
  await page.mouse.click(398,382);
  expect(await selectionSize()).toBe(0);
  await page.keyboard.press('Control+z');
  expect(await objects(page)).toEqual([]);
});

test('Off keeps a deliberate line as ink and Hold converts only after the pause', async ({ page }) => {
  const line = [[361,322],[407,325],[446,322],[499,324]];
  await setShapeMode(page, 'Desligado');
  await draw(page, line, { hold: true });
  await setShapeMode(page, 'Segurar');
  await draw(page, line.map(([x,y]) => [x,y + 44]));
  await draw(page, line.map(([x,y]) => [x,y + 94]), { hold: true });
  await draw(page, [[388,463],[399,463],[409,464]], { hold: true });
  const drawn = await objects(page);
  expect(drawn.map(o => o.t)).toEqual(['ink','ink','shape','shape']);
  expect(drawn[2].s).toBe('line');
  expect(drawn[3].s).toBe('line');
});
