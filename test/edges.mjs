// What comes in from an edge slides from it and goes back to it (moonglass-145, decision 0175), in every part that does: the
// demo's drawers as they are registered (so one added later is in it by itself), the starter's menu, a tab's side peek and
// a drawer over a view. The place of each is sampled frame by frame: it comes from past its edge, never only appears,
// slows as it arrives, is as wide from its first frame and shifts nothing under it, and goes out the same way; at full
// and at reduced, and at once at flat and with motion off. Turned round on its way it goes back from where it is. Then the
// drawer over a view: another card fading in with no second slide, the same one again closing it, the keyboard in and back, its
// width dragged, moved by the keys and kept, Esc, and a sheet from the bottom in a narrow view; the shot `view-drawer`.
//
//   node test/edges.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('edges', said);
const browser = await launch();
const errors = [];

async function opened(path, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark', ...options });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/${path}`);
  return page;
}
const demo = async (tier, options) => {
  const page = await opened(`?still&tier=${tier}`, options);
  await waitForBadge(page, '.line-badge');
  // Slow enough that a busy machine still draws it on its way.
  await page.evaluate(() => (document.documentElement.style.setProperty('--mg-motion-enter', '600ms'), document.documentElement.style.setProperty('--mg-motion-leave', '450ms')));
  return page;
};

/**
 * Does `act` and samples what `find` finds each frame until it has settled (there and still, or gone): how far it is out
 * past its place (a share of its size), its size, and its opacity.
 */
const sampled = (page, find, act, coming) =>
  page.evaluate(
    async ([find, act, coming]) => {
      const seen = [];
      const run = new Function('app', act);
      run(window.moonglassDemo?.app ?? window.moonglassStarter?.app);
      const began = performance.now();
      let still = 0;
      while (performance.now() - began < 6000) {
        await new Promise((done) => requestAnimationFrame(done));
        const one = document.querySelector(find);
        if (!one) {
          if (!coming && seen.length) break;
          continue;
        }
        const matrix = new DOMMatrix(getComputedStyle(one).transform);
        const [width, height] = [one.offsetWidth, one.offsetHeight];
        const out = Math.max(Math.abs(matrix.e) / width, Math.abs(matrix.f) / height);
        seen.push({ out, width, height, opacity: Number(getComputedStyle(one).opacity), phase: one.dataset.presence ?? '' });
        still = out === 0 && one.dataset.presence !== 'entering' ? still + 1 : 0;
        if (coming && still > 2) break;
      }
      return seen;
    },
    [find, act, coming],
  );

const slides = (frames) => {
  const on = frames.filter((one) => one.out > 0.01 && one.out < 0.99);
  const whole = frames.every((one) => one.width === frames[0].width && one.height === frames[0].height && one.opacity === 1);
  return { on: on.length, most: Math.max(0, ...frames.map((one) => one.out)), whole, frames: frames.length };
};

/** Opens and shuts one, at a tier where it moves or one where it does not. */
async function held(page, called, find, open, shut, moves) {
  const coming = slides(await sampled(page, find, open, true));
  const going = slides(await sampled(page, find, shut, false));
  if (moves) {
    said(coming.on >= 3 && coming.most > 0.4 && coming.whole, `${called} slides in from past its edge, whole and as large from its first frame (${coming.on} of ${coming.frames} frames on its way, ${(coming.most * 100).toFixed(0)}% out at the first seen)`);
    said(going.on >= 2 && going.whole, `${called} slides out again (${going.on} of ${going.frames} frames on its way)`);
  } else said(coming.on === 0 && going.on === 0 && coming.frames > 0, `${called} is there and gone at once (${coming.on} and ${going.on} frames on its way)`);
}

try {
  for (const [tier, options, moves] of [['full', {}, true], ['reduced', {}, true], ['flat', {}, false], ['full', { reducedMotion: 'reduce' }, false]]) {
    const page = await demo(tier, options);
    const how = options.reducedMotion ? 'motion off' : tier;
    const drawers = await page.evaluate(() => window.moonglassDemo.app.drawers.list().map((one) => one.id));
    said(drawers.length > 0, `${how}: the demo has registered ${drawers.length} drawer${drawers.length === 1 ? '' : 's'} (${drawers.join(', ')})`);
    for (const id of drawers) await held(page, `${how}: the drawer "${id}"`, `#mg-drawer-${id}`, `app.drawers.show('${id}')`, `app.drawers.hide('${id}')`, moves);

    await page.evaluate(() => window.moonglassDemo.app.openView('card-drawer'));
    await page.waitForSelector('[data-card="card-1"]');
    await viewOpened(page, { letGo: true });
    const under = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-card]')].map((one) => { const { left, top, width } = one.getBoundingClientRect(); return [left, top, width]; })));
    const before = await under();
    const coming = slides(await sampled(page, '.mg-viewdrawer', `document.querySelector('[data-card="card-1"]').click()`, true));
    said((moves ? coming.on >= 3 && coming.whole : coming.on === 0) && (await under()) === before, `${how}: a drawer over a view ${moves ? `slides in (${coming.on} of ${coming.frames} frames on its way)` : 'is there at once'}, shifting nothing under it`);
    const button = await page.evaluate(() => { const one = document.querySelector('.mg-viewdrawer .mg-drawer-close'); return { name: one.getAttribute('aria-label'), tip: one.dataset.tip, key: one.dataset.tipKey, closes: one.dataset.closes ?? 'close', right: one.getBoundingClientRect().right <= innerWidth }; });
    said(button.name === 'Collapse The card' && button.tip === 'Collapse' && button.key === 'Esc' && button.closes === 'collapse' && button.right, `${how}: its button collapses it to its edge, and says so (${JSON.stringify(button)})`);
    const going = slides(await sampled(page, '.mg-viewdrawer', `document.querySelector('.mg-viewdrawer .mg-drawer-close').click()`, false));
    said(moves ? going.on >= 2 : going.on === 0, `${how}: and ${moves ? 'slides out' : 'is gone at once'} (${going.on} of ${going.frames})`);

    await page.evaluate(() => window.moonglassDemo.app.openView('dealers'));
    await viewOpened(page, { letGo: true });
    const link = await page.waitForSelector('[data-view="dealers"] a[data-address]', { timeout: 5000 }).then(() => true, () => false);
    said(link, `${how}: the Dealers list links to peek`);
    if (link) await held(page, `${how}: a tab's side peek`, '[data-peek="dealers"]', `app.peeks.open('dealers', document.querySelector('[data-view="dealers"] a[data-address]').dataset.address)`, `app.peeks.close('dealers')`, moves);
    await page.close();
  }

  const starter = await opened('starter/?tier=full');
  const button = '.mg-rail-button[aria-label="Menu"]';
  await starter.waitForSelector(button);
  await starter.evaluate(() => document.documentElement.style.setProperty('--mg-motion-enter', '600ms'));
  const first = slides(await sampled(starter, '.mg-drawer', `document.querySelector('${button}').click()`, true));
  said(first.on >= 3 && first.whole, `the starter's menu slides in too (${first.on} of ${first.frames} frames on its way)`);
  await starter.close();

  // Turned round on its way.
  const page = await demo('full');
  await page.evaluate(() => (document.documentElement.style.setProperty('--mg-motion-enter', '2000ms'), document.documentElement.style.setProperty('--mg-motion-leave', '2000ms')));
  await page.evaluate(() => window.moonglassDemo.app.openView('card-drawer'));
  await page.waitForSelector('[data-card="card-1"]');
  await viewOpened(page, { letGo: true });
  const turned = await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const out = () => { const one = document.querySelector('.mg-viewdrawer'); return one ? new DOMMatrix(getComputedStyle(one).transform).e / one.offsetWidth : null; };
    document.querySelector('[data-card="card-1"]').click();
    for (let at = 1; at === null || at > 0.6; at = out()) await frame();
    const came = out();
    document.querySelector('.mg-viewdrawer .mg-drawer-close').click();
    const went = [];
    for (let k = 0; k < 8; k += 1) (await frame(), went.push(out()));
    return { came, went };
  });
  const firstBack = turned.went.find((one) => one !== null);
  said(Math.abs(firstBack - turned.came) < 0.25 && turned.went.at(-1) > firstBack - 0.02, `shut on its way in, it goes back from where it is (${(turned.came * 100).toFixed(0)}% out, then ${turned.went.map((one) => (one === null ? 'gone' : (one * 100).toFixed(0))).join(', ')})`);
  await page.waitForSelector('.mg-viewdrawer', { state: 'detached' });
  await page.evaluate(() => (document.documentElement.style.removeProperty('--mg-motion-enter'), document.documentElement.style.removeProperty('--mg-motion-leave')));

  // The drawer over a view, used.
  const title = () => page.locator('.mg-viewdrawer h3').textContent();
  const at = () => page.evaluate(() => document.activeElement?.className ?? '');
  const open = () => page.locator('.mg-viewdrawer:not([data-presence="leaving"])').count().then((n) => n > 0);
  const until = async (check, ms = 3000) => {
    for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
    return check();
  };
  await page.click('[data-card="card-1"]');
  await page.waitForSelector('.mg-viewdrawer[data-presence="shown"]');
  said(await until(async () => /mg-viewdrawer/.test(await at())), 'the keyboard goes in as it opens');
  const again = await sampled(page, '.mg-viewdrawer', `document.querySelector('[data-card="card-2"]').click()`, true);
  const faded = await page.evaluate(() => document.querySelector('.mg-viewdrawer-body').hasAttribute('data-changed'));
  said(again.every((one) => one.out === 0 && one.phase === 'shown') && faded && (await title()) === 'Colour the orders by station', `another card fades in with no second slide ("${await title()}")`);
  await page.mouse.move(2, 2);
  await page.evaluate(() => Promise.all(document.querySelector('.mg-viewdrawer').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {}))));
  await pictures.look(page, 'view-drawer', { clip: await page.locator('.demo-carddrawer').boundingBox() });
  await page.click('[data-card="card-2"]');
  said(await until(async () => !(await open())), 'the same card pressed again closes it');
  await page.waitForSelector('.mg-viewdrawer', { state: 'detached' });

  await page.focus('[data-card="card-3"]');
  await page.keyboard.press('Enter');
  await until(async () => /mg-viewdrawer/.test(await at()));
  await page.keyboard.press('Escape');
  said((await until(async () => !(await open()))) && (await page.evaluate(() => document.activeElement?.dataset.card)) === 'card-3', 'by the keys it opens with Enter, and Esc shuts it with the keyboard back on the card');

  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-viewdrawer[data-presence="shown"]');
  const wide = () => page.locator('.mg-viewdrawer').evaluate((one) => one.offsetWidth);
  const was = await wide();
  const edge = await page.locator('.mg-viewdrawer-edge').boundingBox();
  await page.mouse.move(edge.x + 4, edge.y + 200);
  await page.mouse.down();
  await page.mouse.move(edge.x - 40, edge.y + 200, { steps: 4 });
  await page.mouse.move(edge.x - 76, edge.y + 200, { steps: 4 });
  await page.mouse.up();
  said(await until(async () => (await wide()) === was + 80), `its edge dragged 80 px makes it wider by them (${was} to ${await wide()} px)`);
  await page.focus('.mg-viewdrawer-edge');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowLeft');
  said(await until(async () => (await wide()) === was + 80 - 16 + 64), `the arrows on it move it 16 px, and 64 with Shift (${await wide()} px)`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewdrawer', { state: 'detached' });
  await page.click('[data-card="card-1"]');
  await page.waitForSelector('.mg-viewdrawer[data-presence="shown"]');
  said((await wide()) === was + 128, `shut and opened again it is as wide as it was left (${await wide()} px)`);
  await page.close();

  const narrow = await demo('full');
  await narrow.evaluate(() => window.moonglassDemo.app.openView('card-drawer'));
  await narrow.waitForSelector('[data-card="card-1"]');
  await narrow.evaluate(() => (document.querySelector('.demo-carddrawer').style.width = '420px'));
  await viewOpened(narrow, { letGo: true });
  const sheet = slides(await sampled(narrow, '.mg-viewdrawer', `document.querySelector('[data-card="card-1"]').click()`, true));
  const stands = await narrow.evaluate(() => { const [one, room] = [document.querySelector('.mg-viewdrawer'), document.querySelector('.demo-carddrawer')].map((each) => each.getBoundingClientRect()); return { bottom: Math.round(room.bottom - one.bottom), across: Math.round(one.width - room.width), tall: Math.round(one.height) }; });
  said(sheet.on >= 3 && stands.bottom === 0 && Math.abs(stands.across) <= 2, `in a narrow view it is a sheet from the bottom, as wide as the view (${JSON.stringify(stands)})`);
  await narrow.close();
  said(errors.length === 0, `no page errors (${errors.slice(0, 3).join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('edges'));
