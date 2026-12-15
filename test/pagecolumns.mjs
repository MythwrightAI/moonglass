// The Page columns (moonglass-126, M8), measured as Mythwright's page lays its columns (`layoutblocks.css`): 10 px over
// and under the row, columns 20 px apart and as wide as each other, a column's blocks 8 px apart, three even, and one over
// another in a box under 560 px. The handle between two: dragged 100 px by the pointer, the widths following and the app
// told once as it is let go; Esc mid-drag putting them back and telling nothing; by the keys, Tab to it, → 2%, Shift+→
// 8%, Home to the least. At flat the same. The shot `page-columns`.
//
//   node test/pagecolumns.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pagecolumns', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-pagecolumns';
const first = `${view} > .mg-columns:first-child`;

async function open(tier) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Page columns');
  await page.waitForSelector(`${first} .mg-columns-edge`);
  // The view is given the keyboard a frame after it is drawn (its first stop, the handle): waited for and let go, so the
  // shot shows the row at rest, its handle unlit.
  await page.waitForFunction((view) => Boolean(document.querySelector(view)?.closest('[data-view]')?.contains(document.activeElement)), view, { timeout: 5000 });
  await page.evaluate(() => document.activeElement?.blur());
  return { page, errors };
}

const widths = (page, row = first) => page.evaluate((row) => [...document.querySelectorAll(`${row} > .mg-columns-column`)].map((one) => one.getBoundingClientRect().width), row);
const toldOf = (page) => page.evaluate((view) => { const one = document.querySelector(`${view} .demo-pagecolumns-said`); return { shares: one.dataset.shares, told: Number(one.dataset.told) }; }, view);
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

for (const tier of ['full', 'flat']) {
  const { page, errors } = await open(tier);
  try {
    const laid = await page.evaluate((first) => {
      const row = document.querySelector(first);
      const style = getComputedStyle(row);
      const column = row.querySelector('.mg-columns-column');
      const blocks = [...column.querySelector('.mg-prose').children].slice(0, 2).map((one) => one.getBoundingClientRect());
      const three = [...document.querySelectorAll('.mg-view:not([hidden]) .demo-pagecolumns > .mg-columns[aria-label="Three stations"] > .mg-columns-column')].map((one) => one.getBoundingClientRect().width);
      const narrow = document.querySelector('.mg-view:not([hidden]) .demo-pagecolumns-narrow .mg-columns');
      const lines = [...narrow.querySelectorAll('.mg-columns-column')].map((one) => one.getBoundingClientRect());
      return { gap: style.columnGap, margin: `${style.marginTop} ${style.marginBottom}`, columnGap: getComputedStyle(column).rowGap, three, stacked: narrow.dataset.stacked !== undefined && lines[1].top >= lines[0].bottom && near(lines[0].left, lines[1].left), handles: narrow.querySelectorAll('.mg-columns-edge').length };
      function near(a, b) { return Math.abs(a - b) < 0.6; }
    }, first);
    const two = await widths(page);
    said(laid.gap === '20px' && laid.margin === '10px 10px' && laid.columnGap === '8px' && near(two[0], two[1]), `${tier}: two columns as wide as each other (${two.map((one) => one.toFixed(1)).join(', ')}) 20 px apart, 10 px over and under, their blocks 8 px apart`);
    said(laid.three.length === 3 && near(laid.three[0], laid.three[2]) && near(laid.three[0], laid.three[1]), `${tier}: three even, with no handle (${laid.three.map((one) => one.toFixed(1)).join(', ')})`);
    said(laid.stacked && laid.handles === 0, `${tier}: in a box under 560 px the columns stand one over another, no handle between them`);
    if (tier === 'full') await pictures.look(page, 'page-columns', { clip: await page.locator(view).boundingBox() });

    // The pointer: dragged 100 px, the app told once as it is let go.
    const edge = await page.locator(`${first} .mg-columns-edge`).boundingBox();
    const x = edge.x + edge.width / 2;
    const y = edge.y + 20;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i += 1) await page.mouse.move(x + i * 10, y);
    const during = await toldOf(page);
    await page.mouse.up();
    await page.waitForFunction((view) => document.querySelector(`${view} .demo-pagecolumns-said`).dataset.told === '1', view, { timeout: 3000 });
    const dragged = await widths(page);
    said(during.told === 0 && near(dragged[0] - two[0], 100, 1.5) && near(dragged[1] - two[1], -100, 1.5), `${tier}: the handle dragged 100 px moves the edge with it (${dragged.map((one) => one.toFixed(1)).join(', ')}), the app told once, as it is let go`);

    // Esc mid-drag puts them back, telling nothing.
    const box = await page.locator(`${first} .mg-columns-edge`).boundingBox();
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    for (let i = 1; i <= 5; i += 1) await page.mouse.move(box.x + box.width / 2 - i * 20, y);
    await page.waitForFunction(([first, was]) => document.querySelector(`${first} > .mg-columns-column`).getBoundingClientRect().width < was - 50, [first, dragged[0]], { timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(([first, was]) => Math.abs(document.querySelector(`${first} > .mg-columns-column`).getBoundingClientRect().width - was) < 0.6, [first, dragged[0]], { timeout: 3000 });
    await page.mouse.up();
    const after = await toldOf(page);
    said(after.told === 1, `${tier}: Esc mid-drag puts the edge back where it was and tells the app nothing`);

    // The keys.
    await page.focus(`${first} .mg-columns-edge`);
    const keyed = async (key) => {
      const was = (await toldOf(page)).told;
      await page.keyboard.press(key);
      await page.waitForFunction(([view, was]) => Number(document.querySelector(`${view} .demo-pagecolumns-said`).dataset.told) > was, [view, was], { timeout: 3000 });
      return (await toldOf(page)).shares.split(' ').map(Number);
    };
    const start = (await toldOf(page)).shares.split(' ').map(Number);
    const right = await keyed('ArrowRight');
    const far = await keyed('Shift+ArrowRight');
    const home = await keyed('Home');
    const label = await page.evaluate((first) => document.querySelector(`${first} .mg-columns-edge`).getAttribute('aria-label'), first);
    said(near(right[0] - start[0], 0.02, 0.002) && near(far[0] - right[0], 0.08, 0.002) && near(home[0], 0.15, 0.002) && label === 'Columns at 15% and 85%', `${tier}: by the keys, → moves the edge 2%, Shift+→ 8%, Home to the least, said "${label}"`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('pagecolumns'));
