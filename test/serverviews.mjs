// A view the server shows (decision 0064), on the demo's Ledger views (Alt+H): a million entries whose views (a filter,
// sorts, a group, words searched) are worked out by a stand-in server, the page asking only for the count and the pages
// in sight. Each view as the server answers it: loading, then its rows and bands numbered; far down, one page more;
// the sorts and the filter kept to; a search; the server down said in the rows, then back. Its shot `serverviews` is
// held to a baseline.
//
//   node test/serverviews.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('serverviews', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const asked = () => page.evaluate(() => ({ ...window.moonglassDemo.ledgerServer.asked, fetched: window.moonglassDemo.ledgerFetched() }));
  const table = '.mg-view:not([hidden]) .mg-views-table .mg-table';
  const settled = () => page.waitForFunction((table) => document.querySelector(`${table} .mg-row`) && !document.querySelector(`${table} .mg-row-loading`), table, { timeout: 30_000 }).catch(() => {});
  const cells = (index) => page.evaluate(([table, index]) => [...(document.querySelector(`${table} .mg-row[aria-rowindex="${index + 2}"]`)?.querySelectorAll('[role="gridcell"], [role="rowheader"]') ?? [])].map((one) => one.textContent.trim()), [table, index]);
  const count = () => page.evaluate(() => document.querySelector('.mg-view:not([hidden]) .mg-views-count')?.textContent);
  const tab = (name) => page.click(`.mg-view:not([hidden]) .mg-views-tab:has-text("${name}")`);

  await page.keyboard.press('Alt+h');
  await page.waitForSelector(`${table} .mg-row`);
  await settled();
  const first = await asked();
  said((await count()) === '1000000 of 1000000' && first.fetched === 0 && first.rows <= 200, `All: ${await count()}, the server asked for ${first.rows} rows and the rows never fetched whole`);

  // Over 30, by cost down: the filter and the sort kept to by the server, numbered from 1.
  await tab('Over 30');
  await settled();
  const top = [await cells(0), await cells(1), await cells(2)];
  const costs = top.map((one) => Number(one.at(-1)));
  said(top.every((one) => Number(one.at(-2)) > 30) && costs[0] >= costs[1] && costs[1] >= costs[2] && top[0][0] === '1', `Over 30 keeps qty over 30, by cost down (${costs.join(', ')}), numbered from 1; ${await count()}`);

  // Far down a page at a time: the rows there come, only that page more asked.
  const before = (await asked()).rows;
  await page.evaluate((table) => (document.querySelector(table).scrollTop = 28 * 200_000), table);
  await page.waitForFunction((table) => document.querySelector(`${table} .mg-row[aria-rowindex="200002"]`), table, { timeout: 10_000 }).catch(() => {});
  await settled();
  const far = await asked();
  const there = await cells(200_000);
  said(there[0] === '200001' && far.rows - before <= 300 && far.fetched === 0, `200,000 rows down, row ${there[0]} came with ${far.rows - before} more rows asked`);

  // By supplier: bands from the server, each with its count, the rows numbered across them.
  await tab('By supplier');
  await settled();
  const band = await page.evaluate((table) => document.querySelector(`${table} .mg-band`)?.textContent.trim(), table);
  said(/^[A-Z][\w &]+ · \d+$/.test(band ?? '') && (await cells(1))[0] === '1', `By supplier: the server's bands (${band}), the rows numbered beneath`);

  // Words searched go to the server too.
  await tab('All');
  await settled();
  await page.click('.mg-view:not([hidden]) .mg-views-search');
  await page.keyboard.type('Primer Ferro');
  await page.waitForFunction(() => /^\d+ of 1000000$/.test(document.querySelector('.mg-view:not([hidden]) .mg-views-count')?.textContent ?? '') && document.querySelector('.mg-view:not([hidden]) .mg-views-count').textContent !== '1000000 of 1000000', null, { timeout: 30_000 }).catch(() => {});
  await settled();
  const found = await cells(0);
  said(found.includes('Primer') && found.includes('Ferro Works'), `words searched are the server's to find (${await count()}: ${found.slice(1, 4).join(', ')})`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'serverviews', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The server down: the view says so in its rows, and comes back when it answers again.
  await page.evaluate(() => window.moonglassDemo.ledgerDown(true));
  await tab('Over 30');
  await page.waitForSelector(`${table} .mg-row-failed`, { timeout: 10_000 }).catch(() => {});
  const down = await page.evaluate((table) => document.querySelector(`${table} .mg-row-failed`)?.textContent.trim(), table);
  await page.evaluate(() => window.moonglassDemo.ledgerDown(false));
  await page.waitForFunction((table) => !document.querySelector(`${table} .mg-row-failed`) && document.querySelector(`${table} .mg-row:not(.mg-row-loading)`), table, { timeout: 15_000 }).catch(() => {});
  said(/not answering/.test(down ?? '') && (await page.locator(`${table} .mg-row-failed`).count()) === 0, `the server down is said in the view (${down}), and it comes back`);

  // Gap 79: a view made elsewhere shows at once, the view shown kept; removed elsewhere, it goes.
  const names = () => page.evaluate(() => [...document.querySelectorAll('.mg-view:not([hidden]) .mg-views-tab')].map((one) => one.textContent.trim()));
  const shownTab = () => page.evaluate(() => document.querySelector('.mg-view:not([hidden]) .mg-views-tab[aria-selected="true"]')?.textContent.trim());
  const beforeTab = await shownTab();
  await page.evaluate(() => window.moonglassLedgerElsewhere());
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-view:not([hidden]) .mg-views-tab')].some((one) => one.textContent.includes('Made elsewhere')), null, { timeout: 3000 }).catch(() => {});
  const made = await names();
  const keptTab = await shownTab();
  await page.evaluate(() => window.moonglassLedgerElsewhere());
  await page.waitForFunction(() => ![...document.querySelectorAll('.mg-view:not([hidden]) .mg-views-tab')].some((one) => one.textContent.includes('Made elsewhere')), null, { timeout: 3000 }).catch(() => {});
  const gone = await names();
  said(made.some((one) => one.includes('Made elsewhere')) && keptTab === beforeTab && !gone.some((one) => one.includes('Made elsewhere')), `a view made elsewhere shows at once, ${beforeTab} still shown; removed elsewhere, it goes (${gone.join(', ')})`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('serverviews'));
