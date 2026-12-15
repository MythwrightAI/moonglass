// The dock's main viewport under its panels (decision 0164, moonglass-121), in a headless Chromium: on the image editor,
// the canvas lies over the whole dock with every other panel over it; an edge dragged 200 px, a panel folded by the keys
// and one closed and opened again leave the canvas's size, its scale and the picture's point at its middle as they
// were, to the hundredth of a pixel; Fit (0) and F fit the picture into the room no panel covers; the same at full,
// reduced and flat with reduced motion. With `viewport: "beside"` the canvas takes only the room left and the drag
// changes it, as before. On the video editor the program monitor's picture stays where it was fitted as the timeline is
// dragged 200 px taller, its head and transport following the room; beside, the picture shrinks. The shot
// `viewport-over`.
//
//   node test/viewport.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('viewport', said);

async function open(template, options, motion = 'no-preference') {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(`${address}/templates/?t=${template}&keep=0&options=${encodeURIComponent(JSON.stringify(options))}`);
  await page.waitForSelector('.mg-workbench');
  return { page, errors };
}

/** The canvas's box and view, the dock's box, the main group's room under its strip, and the body's room. */
const imageNow = (page) =>
  page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    };
    const host = document.querySelector('.ic-host');
    const group = document.querySelector('[data-group="main"]');
    const strip = group.querySelector(':scope > .mg-tabbar');
    const body = group.querySelector(':scope > .mg-body');
    const g = box(group);
    const stripBottom = strip ? strip.getBoundingClientRect().bottom : g.y;
    const others = [...document.querySelectorAll('.mg-group:not([data-under])')].map((one) => getComputedStyle(one));
    return {
      host: box(host),
      dock: box(document.querySelector('.mg-workbench')),
      view: host.dataset.view,
      room: { x: g.x, y: stripBottom, width: g.width, height: g.y + g.height - stripBottom },
      said: body.dataset.room,
      under: group.dataset.under === 'true',
      over: others.length > 0 && others.every((one) => one.position === 'relative' && Number(one.zIndex) >= 1),
    };
  });

/** Where the picture stands on the page at a view and a canvas's box: [left, top, right, bottom]. */
const pictureAt = (now, doc) => {
  const [cx, cy, scale] = now.view.split(' ').map(Number);
  const left = now.host.x + now.host.width / 2 + (doc.x - cx) * scale;
  const top = now.host.y + now.host.height / 2 + (doc.y - cy) * scale;
  return [left, top, left + doc.width * scale, top + doc.height * scale];
};
const near = (a, b, by = 0.01) => Math.abs(a - b) <= by;
const sameBox = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.width, b.width) && near(a.height, b.height);
const viewOf = (page) => page.evaluate(() => document.querySelector('.ic-host').dataset.view);
const changed = (page, was) => page.waitForFunction((was) => document.querySelector('.ic-host').dataset.view !== was, was, { timeout: 5000 });

/** Drags the edge of split `split` by `dx`, `dy`, by the pointer, in steps. */
async function drag(page, split, dx, dy) {
  const edge = page.locator(`[data-split="${split}"] > .mg-edge`);
  const at = await edge.boundingBox();
  const x = at.x + at.width / 2;
  const y = at.y + at.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
  await page.mouse.up();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

const DOC = { x: 0, y: 0, width: 1600, height: 1000 };

async function imageOver(tier, motion, shot = false) {
  const { page, errors } = await open('image-editor', { tier }, motion);
  await page.waitForFunction(() => document.querySelector('.ic-host')?.dataset.view);
  // The shot as it opens, before anything is pressed: the picture is the same each time, so its canvas is kept.
  if (shot) await pictures.look(page, 'viewport-over', { mask: ['.tpl-said'], canvases: false });
  const first = await imageNow(page);
  const at = `at ${tier}${motion === 'reduce' ? ' with reduced motion' : ''}`;
  said(first.under && sameBox(first.host, first.dock) && first.over, `${at}, the canvas lies under the panels over the whole dock (${first.host.width}×${first.host.height}), every other panel standing over it`);
  const roomSaid = first.said.split(' ').map(Number);
  said(near(roomSaid[0] + first.dock.x, first.room.x, 0.02) && near(roomSaid[2], first.room.width, 0.02) && near(roomSaid[1] + first.dock.y, first.room.y, 0.02), `${at}, the room no panel covers is written on it (${first.said})`);
  const [l, t, r, b] = pictureAt(first, DOC);
  said(l >= first.room.x && r <= first.room.x + first.room.width && t >= first.room.y && b <= first.room.y + first.room.height, `${at}, the picture is first fitted into that room (${l.toFixed(0)}–${r.toFixed(0)} across a room of ${first.room.x.toFixed(0)}–${(first.room.x + first.room.width).toFixed(0)})`);

  await drag(page, 's-main', -200, 0);
  const dragged = await imageNow(page);
  said(near(dragged.room.width, first.room.width - 200, 1) && sameBox(dragged.host, first.host) && dragged.view === first.view, `${at}, the side panels' edge dragged 200 px into it leaves the canvas ${dragged.host.width}×${dragged.host.height}, its scale and its middle (${dragged.view}) as they were, the room now ${dragged.room.width.toFixed(0)} px wide`);

  // A panel folded by the keys, and one closed and opened again.
  await page.click('[data-group="lower"] .mg-body');
  await page.keyboard.press('Control+\\');
  await page.waitForSelector('[data-group="lower"].mg-group-folded');
  await page.waitForFunction(() => !document.documentElement.classList.contains('mg-folding'), null, { timeout: 5000 });
  const folded = await imageNow(page);
  await page.keyboard.press('Alt+2');
  await page.waitForFunction(() => !document.querySelector('[data-view="adjustments"]'));
  const closed = await imageNow(page);
  await page.keyboard.press('Alt+2');
  await page.waitForSelector('[data-view="adjustments"]');
  const reopened = await imageNow(page);
  said([folded, closed, reopened].every((one) => sameBox(one.host, first.host) && one.view === first.view), `${at}, a panel folded by Ctrl+\\, one closed by Alt+2 and opened again change nothing in it (${reopened.view})`);

  // Fit and F fit the picture into the room no panel covers, as it is now.
  await page.click('.ic-host', { position: { x: first.room.x - first.dock.x + 40, y: first.room.y - first.dock.y + 40 } });
  const before = await viewOf(page);
  await page.keyboard.press('Control+=');
  await changed(page, before);
  const zoomed = await viewOf(page);
  await page.keyboard.press('0');
  await changed(page, zoomed);
  const fitted = await imageNow(page);
  const [fl, ft, fr, fb] = pictureAt(fitted, DOC);
  const middle = (fl + fr) / 2;
  said(fl >= fitted.room.x && fr <= fitted.room.x + fitted.room.width && ft >= fitted.room.y && fb <= fitted.room.y + fitted.room.height && near(middle, fitted.room.x + fitted.room.width / 2, 1), `${at}, Fit (0) fits the picture into the room as it is now, centred in it (${fl.toFixed(0)}–${fr.toFixed(0)})`);
  await page.keyboard.press('Control+=');
  await changed(page, fitted.view);
  const again = await viewOf(page);
  await page.keyboard.press('f');
  await changed(page, again);
  const framed = await imageNow(page);
  said(framed.view === fitted.view, `${at}, F with nothing chosen fits it there too`);
  said(errors.length === 0, `${at}, no error on the page${errors.length ? `: ${errors.join('; ')}` : ''}`);
  return page;
}

try {
  await (await imageOver('full', 'no-preference', true)).close();
  await (await imageOver('reduced', 'no-preference')).close();
  await (await imageOver('flat', 'reduce')).close();

  // Beside: the canvas takes only the room left, and the drag changes it.
  {
    const { page, errors } = await open('image-editor', { tier: 'reduced', viewport: 'beside' });
    await page.waitForFunction(() => document.querySelector('.ic-host')?.dataset.view);
    const first = await imageNow(page);
    await drag(page, 's-main', -200, 0);
    await page.waitForFunction((was) => Math.abs(document.querySelector('.ic-host').getBoundingClientRect().width - was) > 100, first.host.width);
    const dragged = await imageNow(page);
    said(!first.under && first.said === undefined && near(dragged.host.width, first.host.width - 200, 1) && near(first.host.width, first.room.width, 2), `with viewport beside, the canvas takes only the room left (${first.host.width.toFixed(0)} px) and the drag narrows it to ${dragged.host.width.toFixed(0)}`);
    said(errors.length === 0, 'beside, no error on the page');
    await page.close();
  }

  // The video editor: the monitor's picture stays where it was fitted as the timeline grows; beside, it shrinks.
  for (const viewport of ['over', 'beside']) {
    const { page, errors } = await open('video-editor', { tier: 'full', viewport });
    await page.waitForFunction(() => document.querySelector('.vp-frame canvas')?.dataset.picture);
    const picture = () => page.evaluate(() => document.querySelector('.vp-frame canvas').dataset.picture);
    const transport = () => page.evaluate(() => document.querySelector('.vp-transport').getBoundingClientRect().bottom);
    const was = await picture();
    const footWas = await transport();
    await drag(page, 's-rows', 0, -200);
    if (viewport === 'beside') await page.waitForFunction((was) => document.querySelector('.vp-frame canvas').dataset.picture !== was, was, { timeout: 5000 });
    else await page.waitForFunction((was) => document.querySelector('.vp-transport').getBoundingClientRect().bottom < was - 100, footWas, { timeout: 5000 });
    const now = await picture();
    const footNow = await transport();
    const [, , w0] = was.split(' ').map(Number);
    const [, , w1] = now.split(' ').map(Number);
    if (viewport === 'over') said(now === was && near(footNow, footWas - 200, 1), `over, the timeline dragged 200 px taller leaves the monitor's picture where it was (${now}), its transport going up with the room`);
    else said(w1 < w0 - 50, `beside, the timeline dragged 200 px taller shrinks the monitor's picture from ${w0} to ${w1} px wide, as before`);
    said(errors.length === 0, `${viewport}, no error on the video editor`);
    await page.close();
  }
} catch (error) {
  said(false, `the check ran to its end: ${error.stack ?? error}`);
} finally {
  await browser.close();
}
process.exit(end('viewport'));
