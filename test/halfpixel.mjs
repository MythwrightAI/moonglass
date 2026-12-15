// Rows and a label a half pixel off the kit's own, as Mythwright has them (gap 158), on the demo's Viewers in its
// grid iron look: a table's rows 33.2 px where the app gives that height (Mythwright's plain tables, its analytics'
// viewers), laid one under the next with no pixel rounded away; a field's label at 12.5 px on 18.125 where the app sets
// `--mg-field-label-size` (its workspace's name), and 12 where it does not. Its shot `half-pixel`, the part alone.
//
//   node test/halfpixel.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('halfpixel', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) .demo-smallparts [data-part="half"]';
const near = (a, b, by = 0.05) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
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
  await palette('Open view: Viewers');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-row`);
  await page.locator(part).scrollIntoViewIfNeeded();

  const read = await page.evaluate((part) => {
    const root = document.querySelector(part);
    const rows = [...root.querySelectorAll('.mg-row')].map((one) => one.getBoundingClientRect());
    const label = getComputedStyle(root.querySelector('.mg-field-label'));
    const probe = document.createElement('span');
    probe.className = 'mg-field-label';
    document.body.append(probe);
    const elsewhere = { fontSize: getComputedStyle(probe).fontSize, weight: getComputedStyle(probe).fontWeight };
    // Gap 239: the label's weight as a variable an app sets, as a card type's at 600.
    probe.style.setProperty('--mg-field-label-weight', '600');
    elsewhere.set = getComputedStyle(probe).fontWeight;
    probe.remove();
    return { heights: rows.map((one) => one.height), steps: rows.slice(1).map((one, at) => one.top - rows[at].top), label: [label.fontSize, label.lineHeight], usual: elsewhere.fontSize, weight: elsewhere.weight, set: elsewhere.set };
  }, part);
  said(read.heights.length === 3 && read.heights.every((one) => near(one, 33.2)), `the rows ${read.heights.join(', ')} px tall`);
  said(read.steps.every((one) => near(one, 33.2)), `each row 33.2 px under the one before (${read.steps.map((one) => one.toFixed(2)).join(', ')})`);
  said(read.label.join(' ') === '12.5px 18.125px', `a label at ${read.label[0]} on ${read.label[1]} where the app sets its size`);
  said(read.usual === '12px', `and the kit's own elsewhere (${read.usual})`);
  said(read.weight === '400' && read.set === '600', `its weight as it was (${read.weight}), or the app's by its variable (${read.set})`);

  // The keys still go row to row in a table of fractional rows.
  await page.locator(`${part} .mg-row [role="gridcell"]`).first().click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const third = () => page.evaluate((part) => document.querySelector(`${part} .mg-cell.mg-at`)?.closest('.mg-row') === document.querySelectorAll(`${part} .mg-row`)[2], part);
  await page.waitForFunction((part) => document.querySelector(`${part} .mg-cell.mg-at`)?.closest('.mg-row') === document.querySelectorAll(`${part} .mg-row`)[2], part, { timeout: 3000 }).catch(() => {});
  said(await third(), '↓ goes row to row');

  const box = await page.locator(part).boundingBox();
  await page.mouse.move(10, 990);
  await pictures.look(page, 'half-pixel', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('halfpixel'));
