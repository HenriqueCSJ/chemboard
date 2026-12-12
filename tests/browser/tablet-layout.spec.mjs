import {test, expect} from '@playwright/test';
import {openOfflineBoard, importPages, rect} from './stability-helpers.mjs';

test.beforeEach(openOfflineBoard);
test.afterEach(async ({page}) => { expect(await page.pageErrors()).toEqual([]); });

const tablets = [[768,1024], [1024,768], [820,1180], [1180,820], [1366,1024]];

async function checkLayout(page, width, height) {
  await page.setViewportSize({width, height});
  // A bar can fit the viewport while another floating bar intercepts its taps.
  await expect.poll(() => page.evaluate(() => {
    const bars = [...document.querySelectorAll(
      '#brand,#optbar,#topright,#toolrail,#zoomBox,#pageBox,#stepBar,#visualStepsPanel'
    )].filter(el => el.offsetWidth);
    const issues = [];
    for (const [i, bar] of bars.entries()) {
      const r = bar.getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        issues.push(bar.id + ' outside viewport');
      if (bar.scrollWidth > bar.clientWidth + 1) issues.push(bar.id + ' clipped');
      for (const other of bars.slice(i + 1)) {
        const b = other.getBoundingClientRect();
        if (r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom)
          issues.push(bar.id + ' overlaps ' + other.id);
      }
    }
    return issues;
  }), width + 'x' + height).toEqual([]);
}

async function swipe(session, x, y, dx, dy) {
  const send = (type, t) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{x: x + t * dx, y: y + t * dy}],
  });
  await send('touchStart', 0);
  for (let i = 1; i <= 8; i++) await send('touchMove', i/8);
  await send('touchEnd', 1);
}

test.describe('tablet controls', () => {
  test.use({isMobile:true, hasTouch:true, viewport:{width:768,height:1024}});

  test('tools stay reachable across rotations without intercepting blank canvas', async ({page}) => {
    await page.locator('[data-tool="pen"]').tap();
    for (const [width, height] of tablets) {
      await checkLayout(page, width, height);
      const blocked = await page.locator('#toolrail button, #pageBox button, #brandBtn').evaluateAll(buttons =>
        buttons.filter(button => {
          const r = button.getBoundingClientRect();
          return r.width < 40 || r.height < 40 || !button.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
        }).map(button => button.id || button.dataset.tool));
      expect(blocked, width + 'x' + height).toEqual([]);
    }
    await checkLayout(page, 768, 1024);
    expect(await page.evaluate(() => document.elementFromPoint(150, 40).id)).toBe('board');
    await page.locator('#optbar .strip-more').tap();
    await expect(page.locator('#optbar-more')).toBeInViewport({ratio:1});
    await checkLayout(page, 1024, 768);
    await expect(page.locator('#optbar-more')).toHaveCount(0);
    await page.locator('#rb-plus').tap();
    await expect(page.locator('.menu')).toBeInViewport({ratio:1});
    await checkLayout(page, 510, 920);
    await expect(page.locator('.menu')).toBeInViewport({ratio:1});
  });

  test('split view swipes the periodic table without picking an element, then accepts a tap', async ({page,context}) => {
    await checkLayout(page, 510, 920);
    await page.locator('#rb-table').tap();
    const table = page.locator('#ptPanel');
    const chosen = () => page.evaluate(() => window.lousaAnim.S.settings.lewis.element);
    const initial = await chosen();
    const cell = await table.locator('[data-z="26"]').boundingBox();
    await swipe(await context.newCDPSession(page), cell.x+10, cell.y+20, -300, 0);
    const argon = table.locator('[data-z="18"]');
    await expect(argon).toBeInViewport({ratio:1});
    expect(await chosen()).toBe(initial);
    await argon.tap();
    await expect(table).toBeHidden();
    expect(await chosen()).toBe('Ar');

    await checkLayout(page, 768, 1024);
    await page.locator('#rb-table').tap();
    for (const selector of ['#ptGrid', '#ptDetail']) {
      expect(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    await expect(argon).toBeInViewport({ratio:1});
  });

  test('dragged calculator and enlarged settings remain usable after a resize', async ({page,context,browserName}) => {
    await checkLayout(page, 1024, 768);
    await page.locator('#rb-calc').tap();
    const panel = page.locator('#calcPanel');
    const handle = panel.locator('.cbrand');
    const start = await handle.boundingBox();
    if (browserName === 'chromium') {
      await swipe(await context.newCDPSession(page), start.x+8, start.y+8, -110, 30);
    } else {
      // CDP can inject touch drags only on Chromium. Exercise the shared pointer handler elsewhere.
      await page.mouse.move(start.x+8, start.y+8);
      await page.mouse.down();
      await page.mouse.move(start.x-102, start.y+38, {steps:8});
      await page.mouse.up();
    }
    await expect.poll(async () => (await handle.boundingBox()).x).toBeLessThan(start.x - 70);
    await checkLayout(page, 510, 920);
    await expect(panel).toBeInViewport({ratio:1});
    await panel.locator('.cclose').tap();
    await page.locator('#brandBtn').tap();
    await page.getByRole('menuitem', {name:/Preferências/}).tap();
    await page.getByRole('button', {name:'150%', exact:true}).tap();
    await expect(page.locator('.modal')).toBeInViewport({ratio:1});
    expect(await page.locator('.prefs').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.locator('.mtitle .ibtn').tap();
    await checkLayout(page, 510, 920);
    await page.locator('#topright .strip-more').tap();
    await expect(page.locator('#topright-more')).toBeInViewport({ratio:1});
    await checkLayout(page, 1024, 768);
  });

  test('step editor and rehearsal leave page controls unobstructed', async ({page}) => {
    await importPages(page, {objects:[rect('first', 300, {stIn:[0,1]})]});
    await page.locator('#brandBtn').tap();
    await page.getByRole('menuitem', {name:/^Passos/}).tap();
    await expect(page.locator('#visualStepsPanel')).toBeVisible();
    for (const [w,h] of [[768,1024],[1024,768],[510,920]]) await checkLayout(page,w,h);
    await page.locator('[data-control="close"]').tap();
    await page.locator('#stepBar .sbstart').tap();
    await expect(page.locator('#stepBar .sblab')).toBeVisible();
    for (const [w,h] of [...tablets,[510,920],[375,720]]) await checkLayout(page,w,h);
    await page.locator('#stepBar button').last().tap();
    await expect(page.locator('#stepBar .sbstart')).toBeVisible();
  });
});

test('desktop keeps the zoom, presentation, page and step controls separate', async ({page}) => {
  await importPages(page, {objects:[rect('first',300,{stIn:[0,1]})]});
  await page.locator('#stepBar .sbstart').click();
  for (const [w,h] of [[1024,768],[1280,800],[1440,900]]) {
    await checkLayout(page,w,h);
    await expect(page.locator('#presentBtn')).toBeInViewport({ratio:1});
    await expect(page.locator('#zoomBox')).toBeInViewport({ratio:1});
  }
});
