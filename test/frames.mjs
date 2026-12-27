// The frame check of the built demo, in a headless Chromium (helpers in src/check/browser.mjs):
//
// - each tier is drawn when chosen, and a running line draws; a paused one asks for no frame;
// - a table of 10,000 rows keeps at most 200 in the page, and End reaches the last;
// - keys typed straight after Ctrl+K reach the palette, and ? opens the shortcuts sheet;
// - every command has keys or is marked palette-only;
// - the 2D line zooms with Ctrl+= and fits with 0; a floor plan card drags, Esc puts a dragged card back, and the
//   arrow keys nudge it;
// - the three.js view rests while the line is paused, and draws while it runs.
//
//   node test/frames.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { framesAsked, launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const path = await waitForBadge(page, '.line-badge');

  for (const tier of ['full', 'reduced', 'flat']) {
    await page.click(`.mg-segments button:has-text("${tier}")`);
    const drawn = await page.evaluate(() => document.documentElement.dataset.tier);
    const run = await framesAsked(page, 1500);
    said(drawn === tier, `the ${tier} tier is set on the root when chosen (${drawn})`);
    // Software drawing on a shared machine: held only to drawing at all and never stalling a quarter of a second.
    said(run.asked > 5 && run.worst < 250, `running at ${tier} on ${path}: ${run.asked} frames in 1.5 s, mean gap ${run.mean.toFixed(1)} ms, worst ${run.worst.toFixed(1)} ms`);
  }

  await page.keyboard.press('p');
  await page.waitForTimeout(400);
  const still = await framesAsked(page, 1500);
  said(still.asked === 0, `a paused line asks for no frame (${still.asked} in 1.5 s)`);

  const missing = await unreachable(page);
  said(missing.length === 0, `every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);

  await page.click('[data-view="viewport"] .mg-surface', { position: { x: 400, y: 120 } });
  await page.keyboard.press('Control+=');
  await page.waitForTimeout(300);
  const zoomed = await page.locator('.line-badge').textContent();
  await page.keyboard.press('0');
  await page.waitForTimeout(300);
  const fitted = await page.locator('.line-badge').textContent();
  said(/zoom 1\d\d%/.test(zoomed) && !/zoom/.test(fitted), `Ctrl+= zooms the 2D line and 0 fits it ("${zoomed}", then "${fitted}")`);

  await page.click('[role="tab"]:has-text("Floor plan")');
  await page.waitForTimeout(500);
  const card = page.locator('.floor-card').first();
  const from = await card.boundingBox();
  await page.mouse.move(from.x + 40, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(from.x + 140, from.y + 90, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const moved = await card.boundingBox();
  said(Math.round(moved.x - from.x) === 100 && Math.round(moved.y - from.y) === 50, `a floor plan card follows a drag (${Math.round(moved.x - from.x)}, ${Math.round(moved.y - from.y)})`);
  await page.mouse.move(moved.x + 40, moved.y + 40);
  await page.mouse.down();
  await page.mouse.move(moved.x + 220, moved.y + 40, { steps: 6 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(200);
  const back = await card.boundingBox();
  said(Math.abs(back.x - moved.x) < 1 && Math.abs(back.y - moved.y) < 1, 'Esc puts a dragged card back where it was');
  await page.keyboard.press('Shift+ArrowRight');
  await page.waitForTimeout(200);
  const nudged = await card.boundingBox();
  said(nudged.x - back.x > 5, `Shift and an arrow nudge the selected card (${(nudged.x - back.x).toFixed(1)} px)`);

  await page.click('[data-view="stations"] .mg-table');
  for (const key of ['PageDown', 'PageDown', 'End', 'Home', 'End']) await page.keyboard.press(key);
  await page.waitForTimeout(300);
  const rows = await page.locator('[data-view="stations"] .mg-row').count();
  const last = await page.locator('[data-view="stations"] .mg-row[aria-selected="true"] .mg-frozen').textContent();
  said(rows <= 200, `the table of 10,000 rows holds ${rows} in the page`);
  said(last === '10000', `End reaches the last row (${last})`);

  await page.keyboard.press('Control+k');
  await page.keyboard.type('stat');
  const typed = await page.locator('.mg-palette-field').inputValue();
  said(typed === 'stat', `keys typed straight after Ctrl+K reach the palette ("${typed}")`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  await page.waitForTimeout(200);
  const groups = await page.locator('.mg-sheet-group h3').count();
  said(groups >= 2, `? opens the shortcuts sheet, grouped by where keys are heard (${groups} groups)`);
  await page.keyboard.press('Escape');

  await page.click('[role="tab"]:has-text("Body line 3D")');
  const threePath = await waitForBadge(page, '.mg-three-badge');
  await page.waitForTimeout(1500);
  const threeStill = await framesAsked(page, 1500);
  said(threeStill.asked === 0, `the three.js view (${threePath}) asks for no frame while the line is paused (${threeStill.asked} in 1.5 s)`);
  await page.keyboard.press('p');
  const threeRun = await framesAsked(page, 1500);
  said(threeRun.asked > 5, `and draws while it runs: ${threeRun.asked} frames in 1.5 s, mean gap ${threeRun.mean.toFixed(1)} ms`);
  await page.keyboard.press('p');
} finally {
  await browser.close();
}
process.exit(end('frames'));
