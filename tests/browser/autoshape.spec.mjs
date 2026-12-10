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

test('AutoShape keeps open loops, handwriting and zigzags as ink', async ({ page }) => {
  await setShapeMode(page, 'Auto');
  await draw(page, roughEllipse(334, 345, 64, 44, 0, .78));
  await draw(page, [[479,271],[485,309],[491,370],[500,409],[512,379],[520,341],[526,303]]);
  await draw(page, [[672,320],[704,356],[737,320],[772,355],[806,320]]);
  await draw(page, [[888,383],[897,382],[903,383],[910,383]], { hold: true });
  await draw(page, roughEllipse(975,383,10,8,12));
  await draw(page, roughEllipse(1030,380,31,26,0,2));
  expect((await objects(page)).map(o => o.t)).toEqual(['ink','ink','ink','ink','ink','ink']);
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
