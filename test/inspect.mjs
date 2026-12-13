// The inspector's browser check (decision 0016), on the demo's bubbles and flowers pages, in a headless Chromium on
// WebGPU (helpers in src/check/browser.mjs, the page seeded):
//
// - the pointer over a bubble locks the targeting display onto it, with its readout and the structural integrity, drawn
//   on its own canvas; it follows the bubble as it drifts; popped, it says RUPTURE; left, it fades;
// - nothing over the page's content or a button, and nothing on the reduced tier;
// - a petal on the flowers page, with its own fields.
//
//   node test/inspect.mjs [address] [--shots]   --shots writes docs/shots/inspect-*.png at twice the pixels (look: crisp)

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, reporter } from '../src/check/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const root = args.find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const shots = args.includes('--shots');
const { said, end } = reporter();

const inspected = (page) => page.evaluate(() => window.moonglassBubbles.inspected());
const things = async (page) => {
  const now = await page.evaluate(() => window.moonglassBubbles.probe());
  return (now.bubbles ?? now.things).map((one) => ({ ...one, reach: one.radius ?? Math.max(12, one.size * 1.15), live: one.state ? one.state === 'live' : one.live }));
};
/** A thing well away from the content and the panel, the largest. */
const pick = async (page) => (await things(page)).filter((one) => one.live && one.room > 40 && !one.passer && one.x < 1000).sort((a, b) => b.reach - a.reach)[0];
/** How many of the display's own pixels are drawn (its canvas is 2D: read straight). */
const drawn = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas.mg-backdrop-hud');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 40) count += 1;
    return count;
  });

async function shot(page, target, name) {
  if (!shots) return;
  const state = await inspected(page);
  const box = state.label;
  const x0 = Math.max(0, Math.min(target.x - target.reach, box.x) - 30);
  const y0 = Math.max(0, Math.min(target.y - target.reach, box.y) - 30);
  const x1 = Math.min(1440, Math.max(target.x + target.reach, box.x + box.width) + 30);
  const y1 = Math.min(860, Math.max(target.y + target.reach, box.y + box.height) + 30);
  await page.screenshot({ path: join(here, '../docs/shots', `inspect-${name}.png`), clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
}

const browser = await launch({ webgpu: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${root}/bubbles/?seed=5`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 30, null, { timeout: 30000 });
  said((await drawn(page)) === 0, 'nothing is shown before the pointer is over a bubble');

  let target = await pick(page);
  await page.mouse.move(target.x, target.y);
  await page.waitForFunction((id) => window.moonglassBubbles.inspected()?.phase === 'locked' && window.moonglassBubbles.inspected().id === id, target.id, { timeout: 3000 }).catch(() => {});
  let state = await inspected(page);
  const names = state?.readout?.fields.map(([name]) => name) ?? [];
  said(state?.id === target.id && state.phase === 'locked', `the pointer over a bubble locks onto it (${state?.phase}, ${state?.id} for ${target.id})`);
  said(['radius', 'depth', 'velocity', 'age', 'life used', 'film mean', 'film min', 'wobble', 'ends'].every((one) => names.includes(one)) && state.readout.bar?.name === 'structural integrity', `with its readout and its structural integrity (${names.join(', ')}; ${state?.readout?.bar?.said})`);
  const pixels = await drawn(page);
  said(pixels > 2000, `the reticle, the leader and the label are drawn (${pixels} pixels)`);
  await shot(page, target, 'bubble');

  const was = { x: state.readout.x, y: state.readout.y };
  await page.waitForTimeout(700);
  state = await inspected(page);
  const moved = Math.hypot(state.readout.x - was.x, state.readout.y - was.y);
  said(state.id === target.id && moved > 1, `it follows the bubble as it drifts (${moved.toFixed(1)} px in 0.7 s, still on ${state.id})`);

  // Popped while locked: RUPTURE.
  await page.evaluate((id) => window.moonglassBubbles.probe().pop(id), target.id);
  await page.waitForFunction(() => window.moonglassBubbles.inspected()?.phase === 'rupture', null, { timeout: 2000 }).catch(() => {});
  said((await inspected(page))?.phase === 'rupture', 'popped, it says RUPTURE');
  await page.waitForFunction(() => window.moonglassBubbles.inspected()?.phase === 'none', null, { timeout: 3000 }).catch(() => {});
  said((await inspected(page))?.phase === 'none', 'and then it is gone');

  // Left: it fades.
  target = await pick(page);
  await page.mouse.move(target.x, target.y);
  await page.waitForFunction(() => window.moonglassBubbles.inspected()?.phase === 'locked', null, { timeout: 3000 }).catch(() => {});
  await page.mouse.move(30, 845);
  await page.waitForTimeout(500);
  said((await inspected(page))?.phase === 'none' && (await drawn(page)) === 0, 'the pointer gone from the bubble, it fades away');

  // Over the content, a button, or on the reduced tier: nothing.
  const field = await page.evaluate(() => { const box = document.querySelector('.glass .mg-composer-row').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; });
  await page.mouse.move(field.x, field.y);
  await page.waitForTimeout(300);
  said((await inspected(page))?.phase === 'none', 'nothing over the page’s content');
  const chip = await page.evaluate(() => { const box = document.querySelector('.choice').getBoundingClientRect(); return { x: box.x + 5, y: box.y + 5 }; });
  await page.mouse.move(chip.x, chip.y);
  await page.waitForTimeout(300);
  said((await inspected(page))?.phase === 'none', 'nothing over a button');
  await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
  await page.waitForTimeout(500);
  target = await pick(page);
  await page.mouse.move(target.x, target.y);
  await page.waitForTimeout(500);
  said((await inspected(page))?.phase === 'none', 'nothing on the reduced tier');
  await page.close();

  // A petal.
  const flowers = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  await flowers.goto(`${root}/flowers/?seed=4&density=2`);
  await flowers.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 30, null, { timeout: 30000 });
  let petal = null;
  for (let i = 0; i < 20 && !petal; i += 1) {
    const one = await pick(flowers);
    await flowers.mouse.move(one.x, one.y);
    await flowers.waitForTimeout(150);
    const now = await inspected(flowers);
    if (now?.phase === 'locking' || now?.phase === 'locked') petal = { one, now };
  }
  const fields = petal?.now.readout.fields.map(([name]) => name) ?? [];
  said(Boolean(petal) && /PETAL|BLOSSOM/.test(petal.now.readout.kind) && fields.includes('spin') && fields.includes('fall'), `a petal shows its own readout (${petal?.now.readout.kind}: ${fields.join(', ')})`);
  if (petal) {
    await flowers.waitForTimeout(250);
    if ((await inspected(flowers))?.phase === 'locked') await shot(flowers, petal.one, 'petal');
  }
  await flowers.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('inspect'));
