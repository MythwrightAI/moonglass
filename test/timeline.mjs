// A timeline of tracks (moonglass-165, decision 0183), on the demo's Timelines view: a job dragged along its lane and to
// another of its kind, never over another nor on a locked one, trimmed at its edge, each one step in the app's history and
// called off by Esc; the playhead taken by the ruler; a stretch marked with Shift, and by I and O; a span chosen and nudged
// by the keys alone, and said to a screen reader. Two thousand spans draw only those in sight, and zoom and pan at once.
//
//   node test/timeline.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('timeline', said);
const browser = await launch();
const DAY = '[data-timeline="day"]';
const MACHINE = '[data-timeline="machine"]';

/** The middle of twenty zooms of the machine's line, each from the wheel to the frame after it. */
function zoomTime(page) {
  return page.evaluate(async (machine) => {
    const area = document.querySelector(`${machine} .mg-timeline-area`);
    const times = [];
    for (let i = 0; i < 20; i += 1) {
      const began = performance.now();
      area.dispatchEvent(new WheelEvent('wheel', { deltaY: i % 2 ? 120 : -120, ctrlKey: true, clientX: 700, bubbles: true, cancelable: true }));
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
      times.push(performance.now() - began);
    }
    return Math.round(times.sort((a, b) => a - b)[10]);
  }, MACHINE);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('timelines'));
  await page.waitForSelector(`${DAY} [data-clip="a"]`);
  await viewOpened(page, { letGo: true });
  await pictures.look(page, 'timeline', { clip: await page.locator('.demo-timelines').boundingBox(), mask: [] });

  const box = (id) => page.locator(`${DAY} [data-clip="${id}"]`).boundingBox();
  const step = () => page.locator(`${DAY} [data-said="done"]`).innerText();
  const marked = () => page.locator(`${DAY} [data-said="marked"]`).innerText();
  const status = () => page.locator(`${DAY} [role="status"]`).innerText();
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const drag = async (from, by, { shift = false, letGo = true } = {}) => {
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + by.x / 2, from.y + by.y / 2, { steps: 4 });
    await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 4 });
    await frame();
    if (letGo) await page.mouse.up();
    if (shift) await page.keyboard.up('Shift');
    await frame();
  };
  const middle = (one) => ({ x: one.x + one.width / 2, y: one.y + one.height / 2 });

  // Along its lane, past the next one: it lands where it fits, and no two are ever over each other.
  const b = await box('b');
  await drag(middle(b), { x: 150, y: 0 });
  const moved = await box('b');
  said((await step()) === 'Move' && moved.x > b.x + 100 && Math.abs(moved.y - b.y) < 1 && /^Doors, right, Press 1, /.test(await status()), `a job dragged along its lane is moved, one step in the history, and said ("${(await status()).trim()}")`);

  // To another lane of its kind, then onto the oven, which takes none of its kind.
  const c = await box('c');
  await drag(middle(moved), { x: 0, y: c.y - moved.y });
  const other = await box('b');
  await drag(middle(other), { x: 0, y: (await box('e')).y - other.y });
  const kept = await box('b');
  said(Math.abs(other.y - c.y) < 1 && Math.abs(kept.y - other.y) < 1, 'it goes to another lane of its kind, and stays off one of another');

  // Trimmed at its end; called off by Esc, the drag leaves it as it was and the history too.
  const before = await step();
  const roof = await box('c');
  await drag({ x: roof.x + 1, y: roof.y + 20 }, { x: 60, y: 0 }, { letGo: false });
  const during = await box('c');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await frame();
  const after = await box('c');
  said(during.x > roof.x + 30 && Math.abs(after.x - roof.x) < 1 && Math.abs(after.width - roof.width) < 1 && (await step()) === before, 'a trim called off by Esc leaves the job and the history as they were');
  await drag({ x: roof.x + 1, y: roof.y + 20 }, { x: 60, y: 0 });
  const trimmed = await box('c');
  said((await step()) === 'Trim' && trimmed.x > roof.x + 30 && Math.abs(trimmed.x + trimmed.width - roof.x - roof.width) < 1.5, 'trimmed at its start, it begins later and ends where it did');

  const night = await box('f');
  await drag(middle(night), { x: 120, y: 0 });
  said(Math.abs((await box('f')).x - night.x) < 130 && (await step()) === 'Trim', 'on a locked lane nothing is moved');

  // The ruler: pressed, the playhead is there; with Shift, a stretch; a press with Shift lets it go.
  await page.click(`${DAY} .mg-control:has-text("Undo")`);
  const area = await page.locator(`${DAY} .mg-timeline-area`).boundingBox();
  await page.mouse.click(area.x + 300, area.y + 10);
  await frame();
  const at = await page.locator(`${DAY} .mg-timeline-at`).innerText();
  await drag({ x: area.x + 200, y: area.y + 10 }, { x: 240, y: 0 }, { shift: true });
  const stretch = await marked();
  await page.keyboard.down('Shift');
  await page.mouse.click(area.x + 600, area.y + 10);
  await page.keyboard.up('Shift');
  await frame();
  said(/^\d\d:\d\d$/.test(at) && /^Marked \d\d:\d\d to \d\d:\d\d$/.test(stretch) && (await marked()) === 'Nothing marked', `the ruler takes the playhead (${at}); with Shift a stretch is marked ("${stretch}"), and a press lets it go`);

  // By the keys alone.
  await page.locator(`${DAY} .mg-timeline-area`).focus();
  await page.keyboard.press('i');
  const from = await marked();
  await page.keyboard.press('PageDown');
  const first = await status();
  await page.keyboard.press('PageDown');
  const second = await status();
  const was = await page.evaluate((day) => document.querySelector(`${day} [data-chosen]`)?.dataset.clip, DAY);
  const stood = await box(was);
  await page.keyboard.press('ArrowRight');
  await frame();
  const nudged = (await step()) === 'Nudge' || (await box(was)).x === stood.x;
  said(from.startsWith(`Marked ${at} to`) && first !== second && nudged, `I marks from the playhead ("${from}"), Page Down goes from job to job, and the arrows nudge the one chosen (${was})`);

  // Many: only what is in sight, and a zoom drawn at once.
  const spans = () => page.locator(`${MACHINE} .mg-timeline-span`).count();
  const some = await spans();
  const wide = await page.locator(`${MACHINE} .mg-timeline-area`).boundingBox();
  await page.mouse.move(wide.x + 200, wide.y + 40);
  const over = await page.locator(`${MACHINE} [data-said="over"]`).innerText();
  await page.locator(`${MACHINE} .mg-timeline-area`).focus();
  await page.keyboard.press('0');
  await frame();
  const all = await spans();
  const took = await zoomTime(page);
  said(some > 100 && some < 900 && all === 2160 && /steps from step/.test(over), `of 2160 spans ${some} are drawn at first and all once fitted; the one pointed at is told ("${over}")`);
  said(took < 120, `a zoom over all of them is drawn in ${took} ms (the middle of twenty)`);
  await moments();
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('timeline'));

// ---- Moments (decision 0235): diamonds over the spans, by the pointer, the keys and a finger.

async function opened(query, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...options });
  const page = await context.newPage();
  page.on('pageerror', (error) => said(false, `a page error with moments: ${error.message}`));
  await page.goto(`${address}/?still&tier=full&${query}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('timelines'));
  await page.waitForSelector(`${DAY} [data-clip="a"]`);
  await viewOpened(page, { letGo: true });
  return { context, page };
}

/** What is read of the day's timeline on a page, and the pointer's drags on it. */
function reading(page) {
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const box = (id) => page.locator(`${DAY} [data-clip="${id}"]`).boundingBox();
  const mark = (id) => page.locator(`${DAY} [data-moment="${id}"]`).boundingBox();
  const centre = async (id) => {
    const one = await mark(id);
    return { x: one.x + one.width / 2, y: one.y + one.height / 2 };
  };
  const done = () => page.locator(`${DAY} [data-said="done"]`).innerText();
  const status = async () => (await page.locator(`${DAY} [role="status"]`).innerText()).split('Marked')[0].trim();
  const chosen = () => page.evaluate((day) => [...document.querySelectorAll(`${day} [data-chosen]`)].map((one) => one.dataset.moment ?? one.dataset.clip).join(), DAY);
  const drag = async (from, to, { letGo = true } = {}) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await frame();
    if (letGo) await page.mouse.up();
    await frame();
  };
  const click = async (at) => {
    await page.mouse.click(at.x, at.y);
    await frame();
  };
  const press = async (key) => {
    await page.keyboard.press(key);
    await frame();
  };
  const undo = async () => {
    await page.click(`${DAY} .mg-control:has-text("Undo")`);
    await frame();
  };
  return { frame, box, mark, centre, done, status, chosen, drag, click, press, undo };
}

async function moments() {
  const { context, page } = await opened('moments');
  const { frame, box, mark, centre, done, status, chosen, drag, click, press, undo } = reading(page);
  const near = (a, b, by = 1.5) => Math.abs(a - b) <= by;

  // Drawn over the spans, two at one time side by side, each named in the kit's tip.
  await pictures.look(page, 'timeline-moments', { clip: await page.locator(`${DAY}`).boundingBox(), mask: [] });
  const [three, four] = [await centre('m3'), await centre('m4')];
  const count = await page.locator(`${DAY} [data-moment]`).count();
  said(count === 4 && Math.abs(three.x - four.x) >= 8 && Math.abs(three.x - four.x) < 12 && near(three.y, four.y), `four moments are drawn, the two at one time side by side (${(four.x - three.x).toFixed(1)} px apart)`);
  await page.mouse.move((await centre('m2')).x, (await centre('m2')).y);
  await page.locator('.mg-tip', { hasText: 'Check the fold' }).waitFor({ timeout: 3000 });
  said(true, 'a moment pointed at says its name in a tip');

  // Pressed, each is chosen and said; a job is still taken above and below them.
  await click(await centre('m4'));
  const saidFour = await status();
  await click(await centre('m3'));
  const saidThree = await status();
  said((await chosen()) === 'm3' && saidFour === 'Inspector calls, Press 2, at 09:00.' && saidThree === 'First panel out, Press 2, at 09:00, in Roof panels.', `of two at one time each is chosen and said ("${saidFour}" / "${saidThree}")`);

  // A job dragged takes its two moments along, one step in the history.
  const [c, two, free] = [await box('c'), await centre('m2'), await centre('m4')];
  const low = { x: c.x + c.width / 2, y: c.y + c.height - 3 };
  await drag(low, { x: low.x - 120, y: low.y }, { letGo: false });
  const during = [(await box('c')).x - c.x, (await centre('m2')).x - two.x];
  await page.mouse.up();
  await frame();
  const by = (await box('c')).x - c.x;
  said(by < -60 && near(during[0], during[1]) && near((await centre('m2')).x - two.x, by) && near((await centre('m4')).x, free.x, 6) && (await done()) === 'Move', `a job dragged takes its two moments along (${Math.round(by)} px), and leaves the free one`);
  await undo();

  // One that belongs stops at its job's edge and keeps to its lane, seen while it is dragged.
  const a = await box('a');
  await drag(await centre('m2'), { x: c.x - 150, y: two.y }, { letGo: false });
  const stopped = await centre('m2');
  await page.mouse.move(two.x + 20, a.y + a.height / 2, { steps: 4 });
  await frame();
  const across = await centre('m2');
  await page.mouse.up();
  await frame();
  said(near(stopped.x, c.x) && near(across.y, two.y) && across.x > two.x, 'a moment that belongs stops at its job’s edge and keeps to its lane while it is dragged');
  await undo();

  // A free one goes to another lane of its kind only, and none moves on or to a locked lane.
  const [oven, night, one] = [await box('e'), await box('f'), await centre('m1')];
  await drag(await centre('m4'), { x: free.x + 60, y: a.y + a.height / 2 });
  const other = await centre('m4');
  await drag(other, { x: other.x, y: oven.y + oven.height / 2 });
  const kept = await centre('m4');
  await drag(kept, { x: kept.x, y: night.y + night.height / 2 });
  const shut = await centre('m4');
  said(near(other.y, a.y + a.height / 2, 3) && near(kept.y, other.y) && near(shut.y, other.y), 'a free moment goes to another lane of its kind, not to one of another kind nor to a locked one');
  const before = await done();
  await drag(one, { x: one.x - 200, y: one.y });
  // A drag on a locked lane pans, as on a locked job: the moment is where it was beside the job there.
  const job = await box('f');
  said(near((await centre('m1')).x - job.x, one.x - night.x) && (await chosen()) === 'm1' && (await done()) === before, 'on a locked lane a moment is chosen and not moved');
  await press('0');
  await undo();

  // Esc puts a drag back.
  const was = await done();
  await drag(await centre('m4'), { x: free.x + 150, y: free.y }, { letGo: false });
  const held = await centre('m4');
  await press('Escape');
  await page.mouse.up();
  await frame();
  said(held.x > free.x + 100 && near((await centre('m4')).x, free.x, 6) && (await done()) === was, 'a moment’s drag called off by Esc leaves it and the history as they were');

  // At a job's start a moment is taken before the edge; a moment dragged alone is kept, and snaps to the edge.
  await drag(await centre('m4'), { x: c.x + 5, y: free.y });
  const snapped = await centre('m4');
  said(near(snapped.x, c.x) && (await done()) === 'Move', 'a moment dragged alone is kept, and snaps to a job’s edge');
  await drag(snapped, { x: snapped.x - 74, y: snapped.y });
  said(near((await box('c')).x, c.x) && near((await box('c')).width, c.width) && (await centre('m4')).x < c.x - 30, 'where a moment stands on a job’s edge, the press takes the moment');
  await undo();
  await undo();

  // By the keys: Page Down through jobs and moments by time, the arrows, and up and down the lanes.
  await click({ x: (await box('a')).x + 4, y: (await box('a')).y + 20 });
  await page.locator(`${DAY} .mg-timeline-area`).focus();
  const seen = [];
  for (let i = 0; i < 12; i += 1) {
    await press('PageDown');
    seen.push(await chosen());
  }
  said(['m1', 'm2', 'm3', 'm4'].every((id) => seen.includes(id)) && seen.indexOf('c') < seen.indexOf('m2') && seen.indexOf('m2') < seen.indexOf('m3') && seen.indexOf('m3') + 1 === seen.indexOf('m4'), `Page Down goes through jobs and moments by time (${seen.join(' ')})`);
  await click(await centre('m4'));
  await press('ArrowRight');
  const stepped = await status();
  await press('Shift+ArrowLeft');
  const ten = await status();
  await press('ArrowUp');
  const up = await status();
  said(stepped === 'Inspector calls, Press 2, at 09:15.' && ten === 'Inspector calls, Press 2, at 06:45.' && up === 'Inspector calls, Press 1, at 06:45.', `the arrows move a moment a step, ten with Shift, and to the lane above ("${up}")`);
  await undo();
  await undo();
  await undo();
  await click(await centre('m3'));
  await press('ArrowUp');
  for (let i = 0; i < 6; i += 1) await press('ArrowRight');
  said((await status()) === 'First panel out, Press 2, at 10:00, in Roof panels.', 'by the keys too, one that belongs stays on its lane and inside its job');

  // F brings the chosen one to the middle and keeps the zoom; Page Down brings one out of sight into it.
  await click(await centre('m2'));
  const wide = (await box('c')).width;
  const area = await page.locator(`${DAY} .mg-timeline-area`).boundingBox();
  for (let i = 0; i < 3; i += 1) await press('=');
  const zoomed = (await box('c')).width;
  await press('f');
  said(zoomed > wide && near((await box('c')).width, zoomed, 1) && near((await centre('m2')).x, area.x + area.width / 2, 2), 'F brings a chosen moment to the middle and keeps the zoom');
  for (let i = 0; i < 6; i += 1) {
    await press('PageDown');
    const id = await chosen();
    if (!id.startsWith('m')) continue;
    const at = await centre(id);
    if (at.x < area.x || at.x > area.x + area.width) said(false, `Page Down left ${id} out of sight`);
  }

  // A job too short to be seen under a moment is still taken beside it.
  await press('0');
  for (let i = 0; i < 20 && (await box('d')).width > 14; i += 1) await press('-');
  const short = await box('d');
  const m4 = await centre('m4');
  await drag(m4, { x: short.x, y: m4.y });
  await click({ x: short.x + 10, y: m4.y });
  const beside = await chosen();
  await click({ x: short.x, y: m4.y });
  said(beside === 'd' && (await chosen()) === 'm4', `a short job under a moment is taken beside it (${beside})`);

  await context.close();

  await edgeSnaps();
  await finger();
  await light();
  await many();
}

/** A job's edge dragged near a moment snaps to it, where the steps are close enough for that to show. */
async function edgeSnaps() {
  const { context, page } = await opened('moments');
  const { box, centre, drag, press } = reading(page);
  await page.locator(`${DAY} .mg-timeline-area`).focus();
  for (let i = 0; i < 20 && (await box('c')).width > 150; i += 1) await press('-');
  const roof = await box('c');
  const step = roof.width / 12;
  // The free moment to half an hour, before the job: then the job's start is dragged to 7 px short of it.
  const from = await centre('m4');
  await drag(from, { x: from.x - 10 * step, y: from.y });
  const stands = await centre('m4');
  const low = roof.y + roof.height - 3;
  await drag({ x: roof.x + 1, y: low }, { x: stands.x - 6, y: low });
  const edge = await box('c');
  said(step > 8 && step < 14 && Math.abs(edge.x - stands.x) <= 1, `a job's start dragged near a moment snaps to it (${(edge.x - stands.x).toFixed(1)} px off, a step ${step.toFixed(1)} px)`);
  await context.close();
}

async function finger() {
  const { context, page } = await opened('moments', { hasTouch: true });
  const { frame, box, centre, done, chosen } = reading(page);
  const touch = await context.newCDPSession(page);
  const send = (type, at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y, id: 1 }] : [] });
  const tap = async (at) => {
    await send('touchStart', at);
    await send('touchEnd');
    await frame();
  };
  const two = await centre('m2');
  await tap({ x: two.x + 19, y: two.y });
  const reached = await chosen();
  await page.mouse.click(two.x - 19, two.y);
  await frame();
  said(reached === 'm2' && (await chosen()) === 'c', `a finger 19 px from a moment takes it, and the pointer there the job (${reached})`);
  const c = await box('c');
  await page.locator(`${DAY} .mg-timeline-area`).focus();
  for (let i = 0; i < 20 && (await box('c')).width > 78; i += 1) {
    await page.keyboard.press('-');
    await frame();
  }
  // Zoomed out, the moment is a third of a narrow job from its start: a finger 6 px in is nearer the edge.
  const [narrow, closer] = [await box('c'), await centre('m2')];
  await tap({ x: narrow.x + 6, y: closer.y });
  const edged = await chosen();
  said(closer.x - narrow.x - 6 < 22 && edged === 'c', `a finger nearer a job’s edge than a moment takes the edge (${edged})`);
  await page.keyboard.press('0');
  await frame();
  await send('touchStart', { x: two.x + 15, y: two.y });
  for (let i = 1; i <= 6; i += 1) await send('touchMove', { x: two.x + 15 + 10 * i, y: two.y });
  await frame();
  await send('touchEnd');
  await frame();
  said((await centre('m2')).x > two.x + 30 && (await done()) === 'Move', 'a finger drags a moment');
  await context.close();
}

/** In the light look too the diamond's edge stands out from the lane and from a job under it by three to one. */
async function light() {
  const { context, page } = await opened('moments', { colorScheme: 'light' });
  const ratios = await page.evaluate((day) => {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const lum = (...layers) => {
      for (const colour of layers) {
        g.fillStyle = colour;
        g.fillRect(0, 0, 1, 1);
      }
      const [r, s, b] = [...g.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * s + 0.0722 * b;
    };
    const edge = lum(getComputedStyle(document.querySelector(`${day} [data-moment="m2"]`), '::before').borderTopColor);
    const panel = getComputedStyle(document.querySelector(`${day} .mg-timeline-ruler`)).backgroundColor;
    const span = getComputedStyle(document.querySelector(`${day} [data-clip="c"]`)).backgroundColor;
    return [lum(panel), lum(panel, span)].map((ground) => (Math.max(edge, ground) + 0.05) / (Math.min(edge, ground) + 0.05));
  }, DAY);
  said(ratios.every((one) => one >= 3), `in the light look a moment’s edge stands out from the lane and the job (${ratios.map((one) => one.toFixed(1)).join(' and ')} to 1)`);
  await context.close();
}

async function many() {
  const { context, page } = await opened('moments=many');
  const marks = () => page.locator(`${MACHINE} [data-moment]`).count();
  const some = await marks();
  await page.locator(`${MACHINE} .mg-timeline-area`).focus();
  await page.keyboard.press('0');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const all = await marks();
  const took = await zoomTime(page);
  said(some > 50 && some < 900 && all === 2000, `of 2000 moments ${some} are drawn at first and all once fitted (${all})`);
  said(took < 120, `a zoom over 2160 spans and 2000 moments is drawn in ${took} ms (the middle of twenty)`);
  await context.close();
}
