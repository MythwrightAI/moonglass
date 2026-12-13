// Rows chosen and rows fetched (decision 0034), on the demo's Orders and Ledger: a grouped view numbering its rows of
// data only; rows chosen by a click on their number, Shift and a click, Ctrl and a click, Shift and the arrows,
// Shift+Space, Ctrl+A and let go with Esc; the bar with the app's actions, one done and one refused with its sentence;
// the ledger of a million rows read a page at a time, loading where it has not come, a page that could not be had said
// in its rows and fetched again by itself. Its shot is held to a baseline.
//
//   node test/rows.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('rows', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.click('[data-group="main"] .mg-tab[role="tab"]:has-text("Orders")');
  await page.waitForSelector('.mg-views-tab');
  await page.waitForTimeout(300);
  const table = page.locator('.mg-views-table .mg-table');
  const bar = () => page.evaluate(() => { const one = document.querySelector('.mg-bulk:not([data-presence="leaving"])'); return one ? one.querySelector('.mg-bulk-said').textContent : null; });
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);
  const numberOf = (n) => page.locator('.mg-views-table .mg-row:not(.mg-band)').nth(n).locator('.mg-number');
  const rowsSaid = () => page.evaluate(() => [...document.querySelectorAll('.mg-views-table .mg-row')].slice(0, 8).map((row) => (row.classList.contains('mg-band') ? `[${row.textContent.trim()}]` : row.querySelector('.mg-number-said')?.textContent)));

  // A grouped view numbers its rows of data only.
  await page.click('.mg-views-tab:has-text("By state")');
  await page.waitForTimeout(300);
  const grouped = await rowsSaid();
  const numbers = grouped.filter((one) => !one.startsWith('['));
  said(grouped[0].startsWith('[') && numbers.slice(0, 3).join(',') === '1,2,3', `a grouped view numbers its rows of data only, the bands unnumbered (${grouped.slice(0, 5).join(' ')})`);
  await page.click('.mg-views-tab:has-text("All orders")');
  await page.waitForTimeout(300);

  // A click on a row's number chooses it; Shift and a click the range; Ctrl and a click one more; Esc lets them go.
  await numberOf(1).click();
  await page.waitForTimeout(250);
  const one = await bar();
  await numberOf(4).click({ modifiers: ['Shift'] });
  const four = await bar();
  await page.locator('.mg-views-table .mg-row:not(.mg-band)').nth(8).locator('[role="gridcell"]').nth(1).click({ modifiers: ['Control'] });
  const five = await bar();
  said(one === '1 row chosen' && four === '4 rows chosen' && five === '5 rows chosen', `a click on a number, Shift and a click, Ctrl and a click choose rows (${one}; ${four}; ${five})`);
  await pictures.look(page, 'rows-chosen', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await table.focus();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  said((await bar()) === null, 'Esc in the table lets the rows go, and the bar leaves');

  // The keys: Shift and the arrows stretch from the row the keys are on; Shift+Space toggles; Ctrl+A chooses every row.
  await page.locator('.mg-views-table .mg-row:not(.mg-band)').nth(2).locator('[role="gridcell"]').nth(1).click();
  await table.focus();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  const stretched = await bar();
  await page.keyboard.press('Shift+Space');
  const toggled = await bar();
  await page.keyboard.press('Control+a');
  const every = await bar();
  said(stretched === '3 rows chosen' && toggled === '2 rows chosen' && every === '2,400 rows chosen', `Shift and the arrows, Shift+Space and Ctrl+A choose by the keys (${stretched}; ${toggled}; ${every})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);

  // An action on the rows chosen: refused with its sentence where one has shipped, done where none has.
  const stateOf = (n) => page.locator('.mg-views-table .mg-row:not(.mg-band)').nth(n).locator('[role="gridcell"]').nth(3).textContent();
  await numberOf(0).click();
  await page.waitForTimeout(250);
  const offered = await page.locator('.mg-bulk-action').allTextContents();
  const shippedFirst = (await stateOf(0)) === 'Shipped';
  await page.click('.mg-bulk-action:has-text("Put on hold")');
  await page.waitForTimeout(300);
  const refusedOrDone = await toast();
  said(offered.join(', ') === 'Mark shipped, Put on hold' && (shippedFirst ? /has shipped: it cannot be put on hold/.test(refusedOrDone ?? '') : (await stateOf(0)) === 'On hold'), `the bar offers the app's actions for these rows; one refused says why (${refusedOrDone})`);
  if (shippedFirst) await page.click('.mg-bulk-clear');
  await page.waitForTimeout(300);
  await numberOf(5).click();
  await numberOf(6).click();
  await page.waitForTimeout(200);
  await page.click('.mg-bulk-action:has-text("Mark shipped")');
  await page.waitForTimeout(400);
  said((await stateOf(5)) === 'Shipped' && (await stateOf(6)) === 'Shipped' && (await bar()) === null && /Mark shipped: 2 rows/.test((await toast()) ?? ''), `an action done changes the rows and lets them go (${await toast()})`);

  // The ledger: a million rows, loading where they have not come, then drawn; far down, the same.
  await page.keyboard.press('Alt+j');
  await page.waitForSelector('[aria-label="Ledger"] .mg-row');
  const loadingFirst = await page.locator('[aria-label="Ledger"] .mg-row-loading').count();
  await page.waitForFunction(() => !document.querySelector('[aria-label="Ledger"] .mg-row-loading'), null, { timeout: 5000 });
  const first = await page.locator('[aria-label="Ledger"] .mg-row').first().locator('[role="gridcell"]').first().textContent();
  await page.evaluate(() => (document.querySelector('[aria-label="Ledger"]').scrollTop = 28 * 500_000));
  await page.waitForTimeout(100);
  const loadingFar = await page.locator('[aria-label="Ledger"] .mg-row-loading').count();
  await page.waitForFunction(() => !document.querySelector('[aria-label="Ledger"] .mg-row-loading'), null, { timeout: 5000 });
  const far = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Ledger"] .mg-row')].map((row) => row.querySelector('[role="gridcell"]')?.textContent ?? '').find((text) => /^L-05000/.test(text)) ?? null);
  said(loadingFirst > 0 && first === 'L-0000001' && loadingFar > 0 && far !== null, `a million rows read a page at a time: loading, then drawn, at the top and half way (${first}, ${far})`);

  // A page that could not be had is said in its rows, and fetched again by itself once it may be.
  await page.evaluate(() => window.moonglassDemo.ledgerDown(true));
  await page.evaluate(() => (document.querySelector('[aria-label="Ledger"]').scrollTop = 28 * 800_000));
  await page.waitForSelector('[aria-label="Ledger"] .mg-row-failed', { timeout: 5000 });
  const failed = await page.locator('[aria-label="Ledger"] .mg-row-failed').first().textContent();
  await page.evaluate(() => window.moonglassDemo.ledgerDown(false));
  const back = await page.waitForFunction(() => !document.querySelector('[aria-label="Ledger"] .mg-row-failed, [aria-label="Ledger"] .mg-row-loading'), null, { timeout: 6000 }).then(() => true, () => false);
  said(/not answering/.test(failed ?? '') && back, `a page that could not be had says why in its rows, and comes by itself once the server answers (${failed?.slice(-60)})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('rows'));
