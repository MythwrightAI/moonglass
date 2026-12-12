// Screenshots of the dock's tabs in every look and density, its list of all tabs, a tab mid-drag, and the starter,
// into docs/shots/: run after changing how tabs look, look at them, and commit them.
//
//   node test/shots.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'shots');
const browser = await launch();
const { said, end } = reporter();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.keyboard.press('p');
  const strip = async (name) => {
    const box = await page.locator('[data-group="main"]').boundingBox();
    await page.screenshot({ path: join(out, `${name}.png`), clip: { x: box.x - 6, y: box.y - 6, width: Math.min(900, box.width + 12), height: 150 } });
  };
  for (const look of ['moon', 'neutral', 'calm']) {
    await page.click(`.mg-segments button:has-text("${look}")`);
    await page.waitForTimeout(300);
    await strip(`tabs-${look}`);
  }
  await page.click('.mg-segments button:has-text("compact")');
  await page.waitForTimeout(300);
  await strip('tabs-compact');
  await page.click('.mg-segments button:has-text("comfortable")');
  await page.click('.mg-segments button:has-text("moon")');
  // Many tabs in a narrow group: the strip scrolls with faded edges, and lists them all. The dock is plain data, so
  // the views of the bottom group are moved into the main one by hand.
  await page.evaluate(() => {
    const app = window.moonglassDemo.app;
    const moved = [];
    const take = (node) => (node.kind === 'group' ? (node.id === 'bottom' ? (moved.push(...node.tabs), { ...node, tabs: [] }) : node) : { ...node, first: take(node.first), second: take(node.second) });
    const give = (node) => (node.kind === 'group' ? (node.id === 'main' ? { ...node, tabs: [...node.tabs, ...moved] } : node) : { ...node, first: give(node.first), second: give(node.second) });
    app.setDock((was) => ({ ...was, root: give(take(was.root)) }));
  });
  await page.setViewportSize({ width: 1000, height: 760 });
  await page.waitForTimeout(400);
  await page.locator('[data-group="main"] .mg-tabs-all-button').click().catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, 'tabs-all.png'), clip: { x: 230, y: 40, width: 760, height: 260 } });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.waitForTimeout(300);
  // A tab mid-drag: its ghost under the pointer, and the line where it would land.
  const tab = await page.locator('[data-group="main"] [role="tab"]:has-text("Orders")').boundingBox();
  const first = await page.locator('[data-group="main"] [role="tab"]').first().boundingBox();
  await page.mouse.move(tab.x + 20, tab.y + tab.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width + 10, first.y + 14, { steps: 8 });
  await page.waitForTimeout(250);
  const box = await page.locator('[data-group="main"]').boundingBox();
  await page.screenshot({ path: join(out, 'tabs-drag.png'), clip: { x: box.x - 6, y: box.y - 6, width: 900, height: 150 } });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.screenshot({ path: join(out, 'demo-1440x860.png') });

  const starter = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  await starter.goto(`${address}/starter/`);
  await starter.waitForTimeout(800);
  const missing = await unreachable(starter);
  said(missing.length === 0, `the starter's every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);
  await starter.click('.mg-surface', { position: { x: 120, y: 90 } });
  await starter.keyboard.press('Shift+ArrowRight');
  await starter.waitForTimeout(200);
  const x = await starter.locator('.mg-prop-number:has-text("X") input').inputValue();
  said(x === '70', `in the starter, a click selects an item and Shift and an arrow nudge it (x ${x})`);
  await starter.screenshot({ path: join(out, 'starter-1280x760.png') });
  said(true, `shots in ${out}`);
} finally {
  await browser.close();
}
process.exit(end('shots'));
