// A table's views (decision 0031), on the demo's Orders: the views as tabs, one with a rule; a search; a column's menu
// sorting, grouping into bands, hiding and showing; a shared view changed for one person only (Reset, Save for
// everyone); a rule added by + Filter and taken away; a view renamed and duplicated from its menu. Its shot is held to
// a baseline.
//
//   node test/views.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('views', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.click('[data-group="main"] [role="tab"]:has-text("Orders")');
  await page.waitForSelector('.mg-views-tab');
  await page.waitForTimeout(300);
  const count = () => page.locator('.mg-views-count').textContent();
  const column = (name) => page.evaluate((name) => {
    const heads = [...document.querySelectorAll('.mg-views-table [role="columnheader"]')].map((one) => one.textContent.trim());
    const at = heads.indexOf(name);
    return at < 0 ? null : [...document.querySelectorAll('.mg-views-table .mg-row:not(.mg-band)')].slice(0, 12).map((row) => row.children[at]?.textContent.trim());
  }, name);
  const head = (name) => page.locator(`.mg-views-table [role="columnheader"]:has-text("${name}")`);
  const menu = async (name, item) => {
    await head(name).click({ button: 'right' });
    await page.waitForTimeout(200);
    await page.click(`.mg-menu-item:has-text("${item}")`);
    await page.waitForTimeout(250);
  };
  const draftBar = () => page.locator('.mg-views-draft').count();

  // The views as tabs; one with a rule shows only what keeps to it.
  const all = await count();
  await page.click('.mg-views-tab:has-text("Coupes")');
  await page.waitForTimeout(250);
  const coupes = await count();
  const models = await column('Model');
  said(all === '2400 of 2400' && /^\d+ of 2400$/.test(coupes ?? '') && models.length > 0 && models.every((one) => one === 'Coupe GT'), `a view's rule keeps only the rows that keep to it (${coupes}; ${new Set(models).size} model shown)`);

  // A search keeps the rows that hold every word.
  await page.fill('.mg-views-search', 'Lyon');
  await page.waitForTimeout(250);
  const dealers = await column('Dealer');
  said(dealers.length > 0 && dealers.every((one) => one === 'Lyon'), `a search keeps the rows that hold its words (${await count()})`);
  await page.fill('.mg-views-search', '');

  // A column's menu sorts; on a shared view that is a draft for you only, until reset.
  await menu('Model', 'Sort descending');
  const sorted = await column('Order');
  const chip = await page.locator('.mg-views-chip').allTextContents();
  const drafting = await draftBar();
  await page.click('.mg-views-draft button:has-text("Reset")');
  await page.waitForTimeout(250);
  said(drafting === 1 && chip.some((one) => /Model ↓/.test(one)) && (await draftBar()) === 0 && (await page.locator('.mg-views-chip:has-text("Model ↓")').count()) === 0, `a column's menu sorts; on a shared view it is changed for you only, and Reset puts it back (${chip.join(' · ')})`);

  // Grouped into bands, then saved for everyone.
  await page.click('.mg-views-tab:has-text("All orders")');
  await page.waitForTimeout(250);
  await menu('State', 'Group by State');
  const bands = await page.locator('.mg-views-table .mg-band').allTextContents();
  await pictures.look(page, 'views-grouped', { mask: ['.mg-topbar .mg-spark'] });
  await page.click('.mg-views-draft button:has-text("Save for everyone")');
  await page.waitForTimeout(250);
  said(bands.length > 0 && /· \d+$/.test(bands[0]) && (await draftBar()) === 0 && (await page.locator('.mg-views-chip:has-text("Grouped by State")').count()) === 1, `a column's menu groups the rows into bands with their counts, and Save for everyone keeps it (${bands[0]})`);

  const reload = async () => {
    await page.reload();
    await page.waitForSelector('.mg-views-tab');
    await viewOpened(page);
  };
  await reload();
  said(await page.locator('.mg-views-table .mg-band').count() > 0 && !await draftBar(), 'Save for everyone keeps the grouping after reload');

  // + Filter adds a rule; its chip's × takes it away.
  await page.click('.mg-views-filter');
  await page.waitForTimeout(250);
  await page.click('.mg-view-pick .mg-find-offer:has-text("Dealer")');
  await page.waitForSelector('.mg-view-picked-value');
  // A choice's value is one of its own, words are typed.
  if (await page.locator('.mg-view-picked-value input').count()) await page.fill('.mg-view-picked-value input', 'Oslo');
  else {
    await page.click('.mg-view-picked-value .mg-select');
    await page.click('.mg-listbox [role="option"]:has-text("Oslo")');
  }
  await page.click('.mg-view-pick button:has-text("Add")');
  await page.waitForTimeout(300);
  const filtered = await count();
  const oslo = await column('Dealer');
  await page.click('.mg-views-chip button[aria-label^="Remove the rule"]');
  await page.waitForTimeout(250);
  said(oslo.length > 0 && oslo.every((one) => one === 'Oslo') && filtered !== '2400 of 2400' && (await count()) === '2400 of 2400', `+ Filter adds a rule (${filtered}), and its chip's × takes it away`);

  // A column hidden and shown again.
  await menu('Colour', 'Hide Colour');
  const hidden = await head('Colour').count();
  await menu('Model', 'Show every column');
  said(hidden === 0 && (await head('Colour').count()) === 1, 'a column is hidden from its menu, and shown again with every column');

  // A view renamed and duplicated from its tab's menu.
  await page.click('.mg-views-tab:has-text("By state")', { button: 'right' });
  await page.waitForTimeout(200);
  await page.click('.mg-menu-item:has-text("Rename")');
  await page.waitForTimeout(250);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('States');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.click('.mg-views-tab:has-text("States")', { button: 'right' });
  await page.waitForTimeout(200);
  await page.click('.mg-menu-item:has-text("Duplicate")');
  await page.waitForTimeout(250);
  const tabs = await page.locator('.mg-views-tab').allTextContents();
  said(tabs.some((one) => one.startsWith('States')) && tabs.some((one) => one.startsWith('States copy')), `a view is renamed and duplicated from its tab's menu (${tabs.join(', ')})`);
  const names = () => page.locator('.mg-views-tab').allTextContents();
  await reload();
  said((await names()).includes('States'), 'the renamed view stays renamed after reload');
  await page.click('.mg-views-add');
  await reload();
  said((await names()).includes('View 7'), 'the new view survives reload');
  await page.click('.mg-views-tab:has-text("View 7")', { button: 'right' });
  await page.click('.mg-menu-item:has-text("Remove")');
  await reload();
  const remaining = await names();
  said(!remaining.includes('View 7') && remaining.includes('States copy'), 'only the removed view is gone after reload');

  for (const broken of ['{', '[{"id":"bad","name":"Broken","shared":true,"sorts":[null]}]']) {
    await page.evaluate(value => localStorage.setItem('moonglass-demo-orders', value), broken);
    await reload();
    said((await names()).includes('By state') && await count() === all, 'broken saved views give the starting Orders');
  }
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await reload();
  await page.click('.mg-views-add');
  said((await names()).includes('View 6'), 'a view can be added with storage full');
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('refused'); } }));
  await page.reload();
  await page.click('[data-group="main"] [role="tab"]:has-text("Orders")');
  await page.click('.mg-views-add');
  said((await names()).includes('View 6'), 'a view can be added with storage refused');
  await page.keyboard.press('Alt+h');
  await page.waitForSelector('.mg-views-tab:has-text("Over 30")');
  await viewOpened(page);
  await page.click('.mg-view:not([hidden]) .mg-views-add');
  said(await page.locator('.mg-toasts').getByText('Changes to these views last only until the page closes.').isVisible(), 'Ledger tells you its views last only for this page');
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('views'));
