// Totals under a table's columns (moonglass-107), on the demo's Rules view: chosen from a column's menu, each stands under its
// own column, stays in sight however far the rows are scrolled, and comes to what the rows shown come to: it changes as a
// search narrows them. A column is offered what its kind has, and None takes its total away, and the line with the last; on a
// view shared with everybody, figures alone offer Save for everyone.
//
//   node test/totals.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('totals', said);
const browser = await launch();
const VIEW = '[data-view="rules"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('rules'));
  await page.waitForSelector(`${VIEW} .mg-row`);
  await viewOpened(page, { letGo: true });

  const head = (name) => page.locator(`${VIEW} .mg-table-head [role="columnheader"]:has-text("${name}")`).first();
  const choose = async (name, total) => {
    await head(name).click({ button: 'right' });
    await page.locator('.mg-menu-item:has-text("Total under it")').click();
    const lines = page.locator('.mg-menu[data-level="1"] .mg-menu-item');
    await lines.first().waitFor();
    const offered = (await lines.allInnerTexts()).map((one) => one.replace('✓', '').trim());
    await page.locator(`.mg-menu[data-level="1"] .mg-menu-item:has-text("${total}")`).click();
    await viewOpened(page);
    return offered;
  };
  const line = () => page.evaluate((view) => { const one = document.querySelector(`${view} .mg-table-totals`); return one && { words: one.innerText.replace(/\s+/g, ' ').trim(), bottom: Math.round(one.getBoundingClientRect().bottom), cells: [...one.querySelectorAll('[data-total]')].map((cell) => { const { left, width } = cell.getBoundingClientRect(); return { id: cell.dataset.total, left: Math.round(left), width: Math.round(width) }; }) }; }, VIEW);
  const table = page.locator(`${VIEW} .mg-table`);
  /** What the rows drawn come to in a column, by its place. */
  const summed = (name) =>
    page.evaluate(([view, name]) => {
      const heads = [...document.querySelectorAll(`${view} .mg-table-head [role="columnheader"]`)];
      const at = heads.findIndex((one) => one.textContent.includes(name));
      return [...document.querySelectorAll(`${view} .mg-row:not(.mg-band):not(.mg-row-new)`)].reduce((sum, row) => sum + Number(row.children[at]?.textContent.replace(/,/g, '') || 0), 0);
    }, [VIEW, name]);

  const none = await line();
  const numbers = await choose('Quantity', 'Sum');
  const words = await choose('Supplier', 'Different');
  const two = await line();
  const under = await head('Quantity').boundingBox();
  const whole = await summed('Quantity');
  said(none === null && numbers.join() === 'None,Sum,Average,Least,Most,Filled in,Empty' && words.join() === 'None,Filled in,Empty,Different', `no line before one is asked for, and each column is offered what its kind has (${numbers.length} and ${words.length})`);
  const sum = two.cells.find((one) => one.id === 'qty');
  said(Boolean(sum) && Math.abs(sum.left - under.x) < 2 && Math.abs(sum.width - under.width) < 2 && two.words.includes(`Sum ${whole.toLocaleString('en-GB')}`), `the sum stands under its column and is what the rows come to ("${two.words}")`);
  // The view is shared with everybody: its figures are the reader's draft until saved for everyone (gap 308).
  const draft = () => page.locator(`${VIEW} .mg-views-draft button:has-text("Save for everyone")`).count();
  const drafting = await draft();
  said(drafting === 1, `figures chosen on a shared view alone offer Save for everyone (${drafting})`);
  await page.mouse.move(700, 880);
  await pictures.look(page, 'totals', { clip: await table.boundingBox() });

  const box = await table.boundingBox();
  await table.evaluate((one) => (one.scrollTop = 60));
  await viewOpened(page);
  const scrolled = await line();
  said(scrolled.bottom <= Math.round(box.y + box.height) + 1 && scrolled.bottom >= Math.round(box.y + box.height) - 14, `it stays in sight as the rows are scrolled (${scrolled.bottom} of ${Math.round(box.y + box.height)})`);
  await table.evaluate((one) => (one.scrollTop = 0));

  await page.locator(`${VIEW} input[placeholder="Search"], ${VIEW} [aria-label*="earch"]`).first().click();
  await page.keyboard.type('Kestrel');
  await page.waitForFunction(([view, was]) => document.querySelector(`${view} .mg-table-totals`).innerText.replace(/\s+/g, ' ').trim() !== was, [VIEW, two.words], { timeout: 5000 });
  const narrowed = await line();
  const fewer = await summed('Quantity');
  said(fewer > 0 && fewer < whole && narrowed.words.includes(`Sum ${fewer.toLocaleString('en-GB')}`) && /Different 1\b/.test(narrowed.words), `narrowed by a search, it is what is left comes to ("${narrowed.words}")`);

  await choose('Quantity', 'None');
  const one = await line();
  await choose('Supplier', 'None');
  said(one.cells.length === 1 && (await line()) === null, 'None takes a total away, and the line goes with the last');
  said((await draft()) === 0, 'with none left the view is as it is shared, and nothing is offered to save');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('totals'));
