// Columns that stay while the rest are scrolled sideways (moonglass-107), on the demo's Orders in a narrow window: frozen up to
// a column from its menu, that one and those before it keep their place, head, cells and total alike, and what passes under
// them is not seen through; widened, those after it move with it; the keys bring a cell beside them and not under them;
// it is a change of the view like any other, undone by Unfreeze; and a panel too narrow for them scrolls whole.
//
//   node test/frozen.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { compareImages } from '../src/check/imagediff.mjs';
import { readPng } from '../src/check/png.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('frozen', said);
const browser = await launch();
const TABLE = '[data-view="orders"] .mg-table';

try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('orders'));
  await page.waitForSelector(`${TABLE} .mg-row`);
  await viewOpened(page, { letGo: true });
  const names = await page.locator(`${TABLE} .mg-table-head .mg-cell`).allInnerTexts();
  const choose = async (column, line) => {
    await page.locator(`${TABLE} .mg-table-head .mg-cell`).nth(column).click({ button: 'right' });
    await page.locator(`.mg-menu-item:has-text("${line}")`).click();
    await page.waitForFunction(() => !document.querySelector('.mg-menu'));
    await viewOpened(page);
  };
  /** Where each column's head and its third row's cell stand from the table's own left, and what is behind the cell. */
  const stand = () =>
    page.locator(TABLE).evaluate((table) => {
      const left = table.getBoundingClientRect().left;
      const heads = [...table.querySelector('.mg-table-head').children];
      const row = [...table.querySelectorAll('.mg-row:not(.mg-band)')][2];
      const at = (one) => Math.round(one.getBoundingClientRect().left - left);
      return { scrolled: Math.round(table.scrollLeft), heads: heads.map(at), cells: [...row.children].map(at), held: [...row.children].filter((one) => one.matches('.mg-held')).length, wide: table.scrollWidth >= table.clientWidth + 100 };
    });
  const across = (px) => page.locator(TABLE).evaluate((table, px) => new Promise((done) => ((table.scrollLeft = px), requestAnimationFrame(() => requestAnimationFrame(done)))), px);

  const before = await stand();
  await across(60);
  const numbers = await stand();
  said(numbers.heads[0] === before.heads[0] && numbers.cells[0] === before.cells[0] && numbers.cells[1] === before.cells[1] - 60, `the column of numbers stays, frozen or not (${numbers.cells.slice(0, 3).join(', ')})`);
  await choose(2, 'Freeze up to here');
  await across(100);
  const frozen = await stand();
  said(before.wide && frozen.scrolled === 100 && frozen.held === 2 && [0, 1, 2].every((n) => frozen.heads[n] === before.heads[n] && frozen.cells[n] === before.cells[n]) && frozen.cells[3] === before.cells[3] - 100, `frozen up to ${names[2]}, ${names[1]} and it stay as the rest are scrolled (${frozen.cells.slice(0, 5).join(', ')}, from ${before.cells.slice(0, 5).join(', ')})`);

  // Nothing of what passes under them is seen: the same pixels, scrolled or not.
  const strip = await page.locator(TABLE).evaluate((table) => { const { left, top } = table.getBoundingClientRect(); const last = table.querySelector('.mg-row:not(.mg-band) .mg-held-last').getBoundingClientRect(); return { x: left + 1, y: top + 32, width: last.right - left - 3, height: 200 }; });
  await page.mouse.move(1170, 850);
  const under = await page.screenshot({ clip: strip });
  await across(37);
  const other = await page.screenshot({ clip: strip });
  const { differ } = compareImages(readPng(under), readPng(other));
  said(differ < 12, `what passes under them is not seen through them (${differ} px differ, scrolled 37 px or 100)`);
  await across(100);
  await pictures.look(page, 'frozen-columns', { clip: await page.locator(TABLE).boundingBox() });

  // A row pointed at wears its tint under them too.
  const tints = await page.locator(`${TABLE} .mg-row:not(.mg-band)`).nth(3).evaluate((row) => getComputedStyle(row.querySelector('.mg-held')).backgroundImage);
  await page.locator(`${TABLE} .mg-row:not(.mg-band)`).nth(3).locator('.mg-cell').nth(4).hover();
  const pointed = await page.locator(`${TABLE} .mg-row:not(.mg-band)`).nth(3).evaluate((row) => getComputedStyle(row.querySelector('.mg-held')).backgroundImage);
  said(tints !== pointed, 'a row pointed at is lit across them too');

  // Widened, the next moves with it.
  const edge = await page.locator(`${TABLE} .mg-table-head .mg-cell`).nth(1).locator('.mg-col-edge').boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + 8);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + 30, edge.y + 8, { steps: 4 });
  await page.mouse.up();
  await viewOpened(page);
  const wider = await stand();
  said(wider.heads[2] === frozen.heads[2] + 30 && wider.cells[2] === wider.heads[2] && wider.cells[1] === frozen.cells[1], `${names[1]} made 30 px wider, ${names[2]} stands 30 further on (${wider.cells[2]})`);

  // By the keys, a cell beside them is brought out from under them.
  await across(0);
  await page.locator(`${TABLE} .mg-row:not(.mg-band)`).nth(1).locator('.mg-cell').nth(3).click();
  await across(100);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await viewOpened(page);
  const brought = await page.locator(TABLE).evaluate((table) => { const at = table.querySelector('.mg-at').getBoundingClientRect(); return Math.round(at.left - table.querySelector('.mg-row:not(.mg-band) .mg-held-last').getBoundingClientRect().right); });
  said(brought >= 0, `the arrows bring a cell out beside them, not under them (${brought} px clear)`);

  // Too narrow: it scrolls whole.
  const narrow = await page.locator(TABLE).evaluate(async (table) => {
    const box = table.parentElement;
    const was = box.style.cssText;
    box.style.maxWidth = '500px';
    const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await wait(); await wait();
    const held = table.querySelectorAll('.mg-row:not(.mg-band)')[1].querySelectorAll('.mg-held').length;
    box.style.cssText = was;
    await wait(); await wait();
    return { held, width: 500, again: table.querySelectorAll('.mg-row:not(.mg-band)')[1].querySelectorAll('.mg-held').length };
  });
  said(narrow.held === 0 && narrow.again === 2, `in ${narrow.width} px, its rows cards, none has to stay, and both do again when it is wide (${narrow.held}, then ${narrow.again})`);

  await across(0);
  await choose(2, 'Unfreeze');
  await across(100);
  const free = await stand();
  said(free.held === 0 && free.cells[1] === before.cells[1] - 100, `Unfreeze lets them all scroll again (${free.held}; ${free.cells.slice(0, 3).join(', ')})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('frozen'));
