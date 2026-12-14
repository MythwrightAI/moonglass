// Screenshots of the dock's tabs in every look and density, its list of all tabs, a tab mid-drag, the demo and the
// starter, each held to its baseline in docs/shots/baseline/ (decision 0024); --shots writes the plain shots into
// docs/shots/ (look at them, and commit them), --accept keeps new baselines once looked at. The demo is opened
// still, so nothing of the demo moves but its canvases and its frame-cost sparkline, which are left out.
//
//   node test/shots.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('shots', said);
/** What moves by itself in the still demo besides its canvases: the frame-cost sparkline. */
const MOVING = ['.mg-topbar .mg-spark'];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  // Still: the line paused with nothing built; the tier full, not auto, which settles by how fast frames are drawn.
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  const strip = async (name) => {
    const box = await page.locator('[data-group="main"]').boundingBox();
    await pictures.look(page, name, { clip: { x: box.x - 6, y: box.y - 6, width: Math.min(900, box.width + 12), height: 150 }, mask: MOVING });
  };
  // The theme by its command (the Line's settings draw it as a choice, once a row of buttons).
  const theme = (look) => page.evaluate((look) => window.moonglassDemo.app.run(`theme.${look}`), look);
  for (const look of ['moon', 'neutral', 'calm']) {
    await theme(look);
    await page.waitForTimeout(300);
    await strip(`tabs-${look}`);
  }
  await page.click('.mg-segments button:has-text("compact")');
  await page.waitForTimeout(300);
  await strip('tabs-compact');
  await page.click('.mg-segments button:has-text("comfortable")');
  await theme('moon');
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
  await pictures.look(page, 'tabs-all', { clip: { x: 230, y: 40, width: 760, height: 260 }, mask: MOVING });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.waitForTimeout(300);
  // A tab mid-drag: its ghost under the pointer, and the line where it would land.
  const tab = await page.locator('[data-group="main"] .mg-tab[role="tab"]:has-text("Orders")').boundingBox();
  const first = await page.locator('[data-group="main"] .mg-tab[role="tab"]').first().boundingBox();
  await page.mouse.move(tab.x + 20, tab.y + tab.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width + 10, first.y + 14, { steps: 8 });
  // The ghost is drawn at the pointer once a frame: the shot waits for the frame that puts it at the last move.
  await page.waitForFunction(
    ([x, y]) => {
      const at = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(document.querySelector('.mg-tab-ghost')?.style.transform ?? '');
      return Boolean(at) && Math.abs(Number(at[1]) - (x + 12)) < 1.5 && Math.abs(Number(at[2]) - (y + 8)) < 1.5;
    },
    [first.x + first.width + 10, first.y + 14],
    { timeout: 5000 },
  );
  await page.waitForTimeout(100);
  const box = await page.locator('[data-group="main"]').boundingBox();
  await pictures.look(page, 'tabs-drag', { clip: { x: box.x - 6, y: box.y - 6, width: 900, height: 150 }, mask: MOVING });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  // The pointer off every tab, so no tab's tooltip comes in partway through the shot (it did now and then).
  await page.mouse.move(700, 500);
  await page.waitForFunction(() => !document.querySelector('.mg-tip:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(300);
  await pictures.look(page, 'demo-1440x860', { mask: MOVING });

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
  await pictures.look(starter, 'starter-1280x760');
} finally {
  await browser.close();
}
process.exit(end('shots'));
