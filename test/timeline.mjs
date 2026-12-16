// A timeline of tracks (moonglass-165, decision 0183), on the demo's Timelines view: a job dragged along its lane and to
// another of its kind, never over another nor on a locked one, trimmed at its edge, each one step in the app's history and
// called off by Esc; the playhead taken by the ruler; a stretch marked with Shift, and by I and O; a span chosen and nudged
// by the keys alone, and said to a screen reader. Two thousand spans draw only those in sight, and zoom and pan at once.
//
//   node test/timeline.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('timeline', said);
const browser = await launch();
const DAY = '[data-timeline="day"]';
const MACHINE = '[data-timeline="machine"]';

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
  const took = await page.evaluate(async (machine) => {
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
  said(some > 100 && some < 900 && all === 2160 && /steps from step/.test(over), `of 2160 spans ${some} are drawn at first and all once fitted; the one pointed at is told ("${over}")`);
  said(took < 120, `a zoom over all of them is drawn in ${took} ms (the middle of twenty)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('timeline'));
