// Filter and Sort begin with the column (moonglass-223), on the Order table in grid iron, measured on the classic client's
// picture: a box 260 px wide with a box to type in over the columns, a line of 31 px each with its mark, "Add a filter group"
// under them. A column found by a few letters, its rule asked for and added by the keys; Esc back to the columns and then away,
// the keyboard on the button again; a group made, said on a chip, opened from it and changed, the rule beside it taken away with
// the group left; Sort's column and its way by the keys, and Stop sorting; thirty columns inside the window; and a condition
// the kit does not know said over the rows in the app's words, left alone by a change beside it and taken away
// (moonglass-234). Each kind of column asked only what makes sense of it, and one an app says the ways of only those, a filter kept
// from before said and left (moonglass-237). The shots `pick-filter`, `pick-rule`, `pick-group`, `pick-sort`, `pick-ways` and
// `own-condition`.
//
//   node test/viewpick.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('viewpick', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-ordertable';
const pane = '.mg-view-pick[data-presence="shown"]';
const tool = (name) => `${view} .mg-viewtools [aria-label="${name}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Order table');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${view} .mg-row`);

  const columns = () => page.waitForSelector(`${pane} .mg-find-offer`);
  const offers = () => page.evaluate((pane) => [...document.querySelectorAll(`${pane} .mg-find-offer-title`)].map((one) => one.textContent).join(), pane);
  const gone = () => page.waitForSelector('.mg-view-pick', { state: 'detached', timeout: 5000 });
  const chips = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-views-chip`)].map((one) => one.textContent.replace('×', '').trim()).join(' | '), view);
  const rows = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-table-rows .mg-row [role="gridcell"]:first-child`)].map((one) => /\d{4}/.exec(one.textContent)?.[0]).join(), view);
  const has = (selector) => page.waitForFunction((selector) => document.activeElement?.matches(selector), selector, { timeout: 5000 }).then(() => true, () => false);
  const shot = async (name) => {
    const b = await page.locator(view).boundingBox();
    await pictures.look(page, name, { clip: { x: b.x, y: b.y, width: Math.min(b.width, 760), height: 420 } });
  };

  // The columns, as the classic lists them.
  await page.click(tool('Filter'));
  await columns();
  await has('.mg-find-offers-box');
  await page.mouse.move(1490, 890);
  await viewOpened(page);
  const laid = await page.evaluate(([pane, button]) => {
    const box = (one) => one.getBoundingClientRect();
    const root = document.querySelector(pane);
    const lines = [...root.querySelectorAll('.mg-find-offer')];
    return { width: box(root).width, under: box(root).top - box(document.querySelector(button)).bottom, find: box(root.querySelector('input')).height, over: box(root.querySelector('input')).bottom <= box(lines[0]).top, hint: root.querySelector('input').placeholder, tall: box(lines[0]).height, marks: lines.every((one) => one.querySelector('.mg-find-offer-mark svg')), apart: box(lines.at(-1)).top - box(lines.at(-2)).bottom, lit: root.querySelectorAll('[aria-selected="true"]').length };
  }, [pane, tool('Filter')]);
  said((await offers()) === 'Title,Stage,Due,Total,Add a filter group' && laid.marks, `Filter opens the columns, each with its mark, and a group under them (${await offers()})`);
  said(near(laid.width, 260) && near(laid.find, 28) && laid.over && near(laid.tall, 31) && near(laid.apart, 10) && laid.hint === 'Filter by…' && laid.under >= 0 && laid.under < 8, `${laid.width} px wide, the box to type in ${laid.find} over the columns, a line ${laid.tall}, the group ${laid.apart} under them`);
  said(laid.lit === 0, 'opened by a press, no line is lit');
  await shot('pick-filter');

  // A rule, by the keys.
  await page.keyboard.type('st');
  await page.waitForFunction((pane) => document.querySelectorAll(`${pane} .mg-find-offer`).length === 1, pane);
  said((await offers()) === 'Stage', `a few letters leave the column (${await offers()})`);
  await page.keyboard.press('Enter');
  said(await has('.mg-view-picked-value input[type=checkbox]'), 'Enter picks it, the keyboard on its value, a choice of its own');
  await shot('pick-rule');
  const height = selector => page.locator(pane + ' ' + selector).first().evaluate(el => el.offsetHeight);
  said(near((await page.locator(pane).boundingBox()).width, 340) && await height('.mg-select') === 26 && await height('.mg-filter-values label') === 28, 'a rule is 340 wide with a 26 high way and 28 high values');
  const checks = page.locator(pane + ' input[type=checkbox]');
  said(await checks.count() === 4, 'Stage offers four values to tick');
  if (await checks.count()) {
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    said(await rows() === '1001,1002,1005,1006', 'two checks show either stage');
    await page.keyboard.press('Space');
    said(await rows() === '1001,1006', 'unticking removes just that stage');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
  }
  await page.keyboard.press('Escape');
  await columns();
  said(await has('.mg-find-offers-box'), 'Esc goes back to the columns');
  await page.keyboard.press('Escape');
  await gone();
  said(await has(tool('Filter')), 'and Esc again closes it, the keyboard on Filter');
  await page.keyboard.press('Enter');
  await columns();
  await page.keyboard.type('title');
  await page.keyboard.press('Enter');
  await has('.mg-view-picked-value input');
  const nothing = await page.locator(`${pane} button[type="submit"]`).isDisabled();
  await page.keyboard.type('Order 1002');
  await page.keyboard.press('Enter');
  await gone();
  said(nothing && (await chips()) === 'Title is Order 1002' && (await rows()) === '1002', `what is typed and Enter add it, and nothing typed adds nothing (${await chips()}; ${await rows()})`);

  // A group: made, said on a chip, changed from it, and left as the rule beside it goes.
  await page.click(tool('Filter'));
  await columns();
  await page.click(`${pane} .mg-find-offer:last-child`);
  await page.waitForSelector(`${pane} .mg-view-group .mg-filter-line`);
  await page.fill(`${pane} [aria-label="Value of rule 1"]`, 'Order 1003');
  await page.click(`${pane} .mg-filter-add:not(.mg-filter-add-group)`);
  await page.fill(`${pane} [aria-label="Value of rule 2"]`, 'Order 1002');
  await page.mouse.move(1490, 890);
  const inside = await page.evaluate((pane) => { const b = document.querySelector(pane).getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight; }, pane);
  await shot('pick-group');
  await page.click(`${pane} .mg-view-group-foot button`);
  await gone();
  said(inside && (await chips()) === 'Title is Order 1002 | Title is Order 1003 or Title is Order 1002' && (await rows()) === '1002', `a group is a chip that says it (${await chips()})`);
  await page.click(`${view} .mg-views-chip >> nth=0 >> button[aria-label^="Remove"]`);
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-views-chip`).length === 1, view, { timeout: 3000 }).catch(() => {});
  said((await chips()) === 'Title is Order 1003 or Title is Order 1002' && (await rows()) === '1002,1003', `the rule beside it taken away, the group stays (${await chips()}; ${await rows()})`);
  await page.click(`${view} .mg-views-chip-group`);
  await page.waitForSelector(`${pane} .mg-view-group`);
  await page.click(`${pane} .mg-filter-out >> nth=1`);
  await page.click(`${pane} .mg-view-group-foot button:has-text("Save")`);
  await gone();
  said((await chips()) === 'Title is Order 1003' && (await rows()) === '1003', `pressed, it opens and is changed (${await chips()})`);
  await page.click(`${view} .mg-views-chip button[aria-label^="Remove the group"]`);

  // Sort: the column, then which way.
  await page.click(tool('Sort'));
  await columns();
  said((await offers()) === 'Title,Stage,Due,Total', `Sort opens each column once (${await offers()})`);
  await page.mouse.move(1490, 890);
  await shot('pick-sort');
  await page.keyboard.type('sta');
  await page.keyboard.press('Enter');
  const add = page.getByRole('button', { name: 'Add a sort', exact: true });
  await add.waitFor({ timeout: 2000 });
  await add.press('Enter');
  const lines = page.locator('.mg-sort-line');
  await lines.last().locator('select').first().selectOption('total');
  said(await rows() === '1006,1001,1002,1005,1004,1003', 'Total breaks ties in Stage');
  await page.mouse.move(1490, 890);
  await shot('pick-sorts');
  said(await height('.mg-sort-line select') === 28 && await height('.mg-sort-handle') === 26, 'a sort has 28 high fields and a 26 high handle');
  const grips = lines.locator('button:first-child');
  await grips.last().dragTo(grips.first(), { targetPosition: { x: 5, y: 2 } });
  said(await rows() === '1006,1004,1002,1001,1005,1003', 'dragging Total up orders all rows by it');
  await grips.first().press('ArrowDown');
  said(await rows() === '1006,1004,1002,1001,1005,1003', 'an arrow without Alt moves no sort');
  await grips.first().press('Alt+ArrowDown');
  said(await rows() === '1006,1001,1002,1005,1004,1003', 'Alt and down restore Stage first');
  await lines.last().locator('button:last-child').press('Enter');
  said(await lines.count() === 1, 'one sort remains');
  await page.getByRole('button', { name: 'Stop sorting', exact: true }).click();
  await gone();
  said((await rows()) === '1001,1002,1003,1004,1005,1006', 'Stop sorting puts them back');

  // Thirty columns.
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-many' }));
    box.style.cssText = 'position:fixed;inset:0;z-index:40;background:var(--mg-panel-solid)';
    const fields = Array.from({ length: 30 }, (_, at) => ({ id: `c${at}`, name: `Column ${at + 1}`, width: 90 }));
    preact.render(jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source: { fields, count: () => 1, read: () => [{}] }, label: 'Many', rowKey: () => 'one', bar: 'icons', views: [{ id: 'all', name: 'All', shared: true }] }), box);
  });
  await page.click('#check-many [aria-label="Sort"]');
  await columns();
  await page.keyboard.press('ArrowUp');
  const many = await page.evaluate((pane) => { const root = document.querySelector(pane); const b = root.getBoundingClientRect(); const last = root.querySelector('[aria-selected="true"]'); const l = last?.getBoundingClientRect(); return { inside: b.bottom <= innerHeight, last: last?.textContent, seen: Boolean(l) && l.bottom <= b.bottom && l.top >= b.top }; }, pane);
  said(many.inside && many.last === 'Column 30' && many.seen, `thirty columns stay inside the window, ↑ to the last in sight (${many.last})`);
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-many')), document.querySelector('#check-many').remove()));

  // What each kind of column is asked (moonglass-237).
  const listed = async (label) => {
    await page.click(`${pane} [aria-label="${label}"]`);
    await page.waitForSelector('.mg-listbox-pop[data-presence="shown"] [role="option"]');
    return page.evaluate(() => [...document.querySelectorAll('.mg-listbox-pop[data-presence="shown"] [role="option"]')].map((one) => one.textContent).join(', '));
  };
  const shut = async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-listbox-pop', { state: 'detached', timeout: 5000 });
  };
  const asked = {};
  for (const name of ['Title', 'Stage', 'Due', 'Total']) {
    await page.click(tool('Filter'));
    await columns();
    await page.click(`${pane} .mg-find-offer:has-text("${name}")`);
    await page.waitForSelector(`${pane} [aria-label="How"]`);
    asked[name] = await listed('How');
    if (name === 'Title') {
      await page.mouse.move(1490, 890);
      await viewOpened(page);
      await shot('pick-ways');
    }
    await shut();
    await page.keyboard.press('Escape');
    await columns();
    // The column box takes focus on the next frame. Esc must reach that box.
    await page.waitForSelector(`${pane} .mg-find-offers-box:focus`, { timeout: 5000 });
    await page.keyboard.press('Escape');
    await gone();
  }
  const ordered = 'is, is not, >, <, ≥, ≤, is empty, is not empty';
  said(asked.Title === 'is, is not, contains, does not contain, is empty, is not empty' && asked.Stage === 'is, is not, is empty, is not empty' && asked.Due === ordered && asked.Total === ordered, `each kind of column is asked only what makes sense of it (${JSON.stringify(asked)})`);

  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-ways' }));
    box.style.cssText = 'position:fixed;left:200px;top:100px;width:760px;height:460px;z-index:40;background:var(--mg-panel-solid)';
    const rows = [['Oak', 'a', true], ['Elm', 'b', false], ['Ash', 'c', null]].map(([title, notes, done]) => ({ title, notes, done }));
    const source = { fields: [{ id: 'title', name: 'Title', ways: ['is'] }, { id: 'notes', name: 'Notes', ways: [] }, { id: 'done', name: 'Done', kind: 'checkbox' }], count: () => rows.length, read: (from, to) => rows.slice(from, to) };
    const old = [{ id: 'all', name: 'All', shared: false, filter: { join: 'all', rules: [{ join: 'any', rules: [{ field: 'title', op: 'contains', value: 'a' }] }] } }];
    const Ways = () => { const [views, set] = hooks.useState(old); return jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source, label: 'Ways', rowKey: (row) => row.title, bar: 'icons', views, onViews: set }); };
    preact.render(jsx.jsx(Ways, {}), box);
  });
  await page.waitForSelector('#check-ways .mg-row');
  const ways = () => page.evaluate(() => [...document.querySelectorAll('#check-ways .mg-views-chip')].map((one) => one.textContent.replace('×', '').trim()).join(' | ') + ': ' + [...document.querySelectorAll('#check-ways .mg-table-rows .mg-row')].map((one) => /Oak|Elm|Ash/.exec(one.textContent)?.[0]).join());
  const before = await ways();
  await page.click('#check-ways .mg-views-chip-group');
  await page.waitForSelector(`${pane} .mg-view-group`);
  const holds = await listed('How rule 1 holds');
  await shut();
  said(before === 'Title contains a: Oak,Ash' && holds === 'is, contains', `a filter kept from before is said and filters as it did, its way offered beside what the app says (${before}; ${holds})`);
  await page.keyboard.press('Escape');
  await gone();
  await page.click('#check-ways .mg-views-chip button[aria-label^="Remove"]');
  await page.waitForFunction(() => !document.querySelector('#check-ways .mg-views-chip'), null, { timeout: 3000 }).catch(() => {});
  await page.click('#check-ways [aria-label="Filter"]');
  await columns();
  const may = await offers();
  await page.click(`${pane} .mg-find-offer:has-text("Title")`);
  await page.waitForSelector(`${pane} [aria-label="How"]`);
  const only = await listed('How');
  await shut();
  said(may === 'Title,Done,Add a filter group' && only === 'is', `an app says which ways a column takes and no other is offered, and one that takes none is not listed (${may}; ${only})`);
  await page.keyboard.press('Escape');
  await columns();
  await page.click(`${pane} .mg-find-offer:has-text("Done")`);
  await page.waitForSelector(`${pane} [aria-label="How"]`);
  const ticks = await listed('How');
  await page.click('.mg-listbox-pop [role="option"]:has-text("is ticked")');
  await page.waitForSelector('.mg-listbox-pop', { state: 'detached', timeout: 5000 });
  await page.click(`${pane} button[type="submit"]`);
  await gone();
  said(ticks === 'is not ticked, is ticked' && (await ways()) === 'Done is ticked: Oak', `a box is ticked or not, and its chip says so (${ticks}; ${await ways()})`);
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-ways')), document.querySelector('#check-ways').remove()));

  // A condition of the app's own (moonglass-234).
  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-own' }));
    box.style.cssText = 'position:fixed;left:200px;top:100px;width:760px;height:360px;z-index:40;background:var(--mg-panel-solid)';
    const rows = [['Order 1001', 'new'], ['Order 1002', 'paid'], ['Order 1003', 'sent'], ['Order 1004', 'returned']].map(([title, stage]) => ({ title, stage }));
    const source = { fields: [{ id: 'title', name: 'Title' }, { id: 'stage', name: 'Stage' }], count: () => rows.length, read: (from, to) => rows.slice(from, to), holds: (row, rule) => rule.with.includes(row.stage) };
    window.ownKept = [{ id: 'all', name: 'All', shared: false, filter: { join: 'all', rules: [{ own: 'any-of', says: 'Stage is any of paid, sent', with: ['paid', 'sent'] }, { field: 'title', op: 'is not', value: 'Order 1003' }, { own: 'unsaid', with: ['new', 'paid', 'sent'] }] } }];
    const Own = () => { const [views, set] = hooks.useState(window.ownKept); return jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source, label: 'Own', rowKey: (row) => row.title, bar: 'icons', views, onViews: (next) => ((window.ownKept = next), set(next)), table: { look: 'grid' } }); };
    preact.render(jsx.jsx(Own, {}), box);
  });
  await page.waitForSelector('#check-own .mg-row');
  const own = () => page.evaluate(() => ({ chips: [...document.querySelectorAll('#check-own .mg-views-chip')].map((one) => one.textContent.replace('×', '').trim()).join(' | '), rows: [...document.querySelectorAll('#check-own .mg-table-rows .mg-row [role="gridcell"]:first-child')].map((one) => /\d{4}/.exec(one.textContent)?.[0]).join(), count: document.querySelector('#check-own [aria-label="Filter"] .mg-icon-count')?.textContent, kept: JSON.stringify(window.ownKept[0].filter.rules.map((one) => one.own ?? one.field)) }));
  const told = await own();
  await page.mouse.move(1490, 890);
  await pictures.look(page, 'own-condition', { clip: await page.locator('#check-own').boundingBox() });
  said(told.chips === 'Stage is any of paid, sent | Title is not Order 1003 | Another condition' && told.rows === '1002' && told.count === '3', `a condition the kit does not know is said over the rows, and one with no words is said to be there (${told.chips}; ${told.rows})`);
  const takeAway = async (nth, left) => {
    await page.click(`#check-own .mg-views-chip >> nth=${nth} >> button[aria-label^="Remove"]`);
    await page.waitForFunction((left) => document.querySelectorAll('#check-own .mg-views-chip').length === left, left, { timeout: 3000 }).catch(() => {});
    return own();
  };
  const beside = await takeAway(1, 2);
  said(beside.kept === '["any-of","unsaid"]' && beside.rows === '1002,1003', `a rule beside it taken away leaves it as it was (${beside.kept}; ${beside.rows})`);
  const away = await takeAway(0, 1);
  said(away.kept === '["unsaid"]' && away.rows === '1001,1002,1003', `its × takes it away and its rows come back (${away.rows})`);
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-own')), document.querySelector('#check-own').remove()));

  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  // A saved rule emptied while it is changed: its chip goes, and the popover stands by Filter, not in the window's corner.
  await page.click(tool('Filter'));
  await columns();
  await page.click(pane + ' .mg-find-offer:has-text("Stage")');
  await checks.first().check();
  await page.keyboard.press('Escape');
  await columns();
  await page.locator(pane + ' .mg-find-offers-box').press('Escape');
  await gone();
  await page.click(`${view} .mg-views-chip-group`);
  await checks.first().uncheck();
  await page.waitForFunction((view) => !document.querySelector(`${view} .mg-views-chip`), view, { timeout: 3000 });
  const by = await page.locator(tool('Filter')).boundingBox();
  const stood = await page.locator(pane).boundingBox();
  said(near(stood.x, by.x) && stood.y > by.y, `a rule with nothing ticked stands by Filter (${stood.x}, ${stood.y} beside ${by.x}, ${by.y})`);
  await checks.nth(1).check();
  said(await chips() === 'Stage is paid', `another ticked is a rule again (${await chips()})`);
  await page.locator(pane + ' .mg-rule-remove').click();
  await gone();
  await page.waitForFunction((filter) => document.activeElement === document.querySelector(filter), tool('Filter'), { timeout: 3000 }).then(() => said(true, 'taken away from inside, the keyboard goes back to Filter'), () => said(false, 'taken away from inside, the keyboard goes back to Filter'));
  await page.click(tool('Filter'));
  await columns();
  await page.click(pane + ' .mg-find-offer:has-text("Title")');
  const text = page.locator(pane + ' input[aria-label="Value"]');
  await text.fill('Order 1003');
  await page.waitForFunction(view => document.querySelector(view + ' .mg-views-chip')?.textContent.includes('1003'), view, { timeout: 3000 });
  await text.fill('Order 1005');
  await text.press('Tab');
  said(await rows() === '1005', 'a pause adds the rule and Tab replaces it immediately');
  await text.fill('Order 1004');
  await text.press('Escape');
  await columns();
  said(await rows() === '1004', 'leaving the editor applies the last key');
  await page.locator(pane + ' .mg-find-offers-box').press('Escape');
  await gone();
  await page.click(view + ' [aria-label^="Remove the rule"]');
  await page.click(tool('Filter'));
  await columns();
  await page.click(pane + ' .mg-find-offer:has-text("Due")');
  await page.locator(pane + ' button[aria-label="Day"]').click();
  await page.getByRole('option', { name: 'Past week' }).click();
  said(await chips() === 'Due is Past week', 'a relative date keeps its words');
  await page.locator(pane + ' button[aria-label="Day"]').click();
  await page.getByRole('option', { name: 'Exact date' }).click();
  await text.fill('2026-12-19');
  await text.press('Enter');
  said(await rows() === '1002', 'an exact date matches its own day');
  await text.press('Escape');
  await columns();
  await page.locator(pane + ' .mg-find-offers-box').press('Escape');
  await gone();
  await page.click(view + ' [aria-label^="Remove the rule"]');
  // Two rows per page. A folded group and the second page of another exercise both resets.
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-priority' }));
    box.style.cssText = 'position:fixed;inset:0;z-index:80;background:var(--mg-panel-solid)';
    const rows = Array.from({ length: 64 }, (_, n) => ({ area: n < 32 ? 'East' : 'West', rank: String(n % 8), name: String(n) }));
    const fields = [{ id: 'area', name: 'Area' }, { id: 'rank', name: 'Rank', kind: 'choice' }, { id: 'name', name: 'Name' }];
    const source = { fields, count: () => rows.length, read: (a, b) => rows.slice(a, b) };
    window.showPriority = sortsMany => preact.render(jsx.jsx(kit.TableViews, {
      app: window.moonglassDemo.app, source, sortsMany, label: 'Regions', rowKey: row => row.name, bar: 'icons',
      pages: { size: 2 }, folds: { folded: ['West'], onFold: () => {} },
      views: [{ id: 'all', name: 'All', shared: false, group: 'area', sorts: [{ field: 'area', dir: 'up' }] }],
    }), box);
    window.showPriority('Only one column is indexed.');
  });
  const table = page.locator('#check-priority');
  const pageNumber = table.locator('.mg-turn input').first();
  const next = table.getByLabel('Next page').first();
  const west = table.locator('.mg-band-fold').filter({ hasText: 'West' });
  const fits = () => page.locator(pane).evaluate(el => {
    const b = el.getBoundingClientRect();
    return b.left >= 0 && b.right <= innerWidth && el.scrollWidth <= el.clientWidth;
  });
  await next.click();
  await table.locator('[aria-label="Sort"]').click();
  said(await add.isDisabled() && await add.getAttribute('title') === 'Only one column is indexed.', 'a source can explain its one sort limit');
  await page.evaluate(() => window.showPriority(true));
  await add.click();
  said(await fits() && await pageNumber.inputValue() === '1' && await west.getAttribute('aria-expanded') === 'false', 'a second sort fits at 390 and resets the page without opening West');
  await lines.first().locator('select').first().press('Escape');
  await gone();
  await next.click();
  await table.locator('[aria-label="Filter"]').click();
  await page.locator(pane + ' .mg-find-offer').filter({ hasText: 'Rank' }).click();
  await page.getByLabel('Find values').fill('1');
  said(await checks.count() === 1 && await fits(), 'eight distinct values from the rows can be searched at 390');
  await checks.first().check();
  said(await pageNumber.inputValue() === '1' && await west.getAttribute('aria-expanded') === 'false', 'a tick resets the page and keeps West folded');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('viewpick'));
