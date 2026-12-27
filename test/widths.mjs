// Each view keeps its own column widths (moonglass-219), on a table drawn over the demo whose views an app keeps: an edge pulled in a
// view of one's own, told to the app as a change of it; another view as it was, and the first as it was left on coming back; a
// press that pulls nothing making no change; a column moved and hidden keeping its width; a width somebody else changes seen at
// once; in a shared view a draft till saved for everyone, the rows chosen still chosen and the server's view not asked again; two
// presses on the edge, and Usual width in the column's menu by the keys, putting it back.
//
//   node test/widths.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const near = (a, b) => Math.abs(a - b) <= 1;

try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'widths' }));
    cover.style.cssText = 'position:fixed;inset:0;z-index:60;padding:24px;background:var(--mg-bg);display:flex;flex-direction:column';
    const rows = ['Frame', 'Body', 'Paint', 'Wheels'].map((title, n) => ({ title, stage: n % 2 ? 'sent' : 'new', total: n * 10 }));
    window.widths = { calls: [], kept: [], shown: null, reads: 0, give: null };
    const source = { fields: [{ id: 'title', name: 'Title' }, { id: 'stage', name: 'Stage' }, { id: 'total', name: 'Total', kind: 'number' }], count: () => rows.length, read: (from, to) => ((window.widths.reads += 1), rows.slice(from, to)), stands: () => 'here' };
    const first = [{ id: 'all', name: 'All', shared: false }, { id: 'ballots', name: 'Ballots', shared: false }, { id: 'team', name: 'Team', shared: true }];
    const Kept = () => {
      const [views, setViews] = hooks.useState(first);
      window.widths.kept = views;
      window.widths.give = setViews;
      return jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source, label: 'Widths', rowKey: (row) => row.title, bar: 'icons', views, onWidths: (all) => window.widths.calls.push(all), onViews: setViews, onShown: (view) => (window.widths.shown = view), table: { look: 'grid', picks: true } });
    };
    preact.render(jsx.jsx(Kept, {}), cover);
  });
  const root = '#widths';
  await page.waitForSelector(`${root} .mg-row`);
  const settled = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const wide = () => page.evaluate((root) => Object.fromEntries([...document.querySelectorAll(`${root} .mg-table-head [role="columnheader"][data-menu-context]`)].map((one) => [one.dataset.menuContext, Math.round(one.getBoundingClientRect().width)])), root);
  const keptOf = (id) => page.evaluate((id) => window.widths.kept.find((one) => one.id === id)?.widths ?? null, id);
  const edgeOf = async (field) => {
    const b = await page.locator(`${root} [role="columnheader"][data-menu-context="${field}"] .mg-col-edge`).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const pull = async (field, by) => {
    const at = await edgeOf(field);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + by / 2, at.y, { steps: 4 });
    await page.mouse.move(at.x + by, at.y, { steps: 4 });
    await settled();
    await page.mouse.up();
    await settled();
  };
  const go = async (name) => {
    await page.click(`${root} .mg-viewtab:has-text("${name}")`);
    await page.waitForFunction(([root, name]) => document.querySelector(`${root} .mg-viewtab[aria-selected="true"]`)?.textContent.trim() === name, [root, name]);
    await settled();
  };
  const draft = () => page.locator(`${root} .mg-views-draft`).count();

  const calls = () => page.evaluate(() => window.widths.calls);
  const cell = page.locator('#widths .mg-row .mg-cell[role=gridcell]').first();
  await cell.click();
  const marked = () => page.locator('#widths .mg-cell.mg-at').first().evaluate((one) => getComputedStyle(one).boxShadow !== 'none');
  const pointed = await marked();
  await page.keyboard.press('ArrowDown');
  said(!pointed && await marked(), 'a cell is unmarked after a press and marked from the first arrow key');
  const usual = await wide();
  const still = await edgeOf('title');
  await page.mouse.click(still.x, still.y);
  await settled();
  said((await keptOf('all')) === null, 'a press on an edge that pulls nothing changes no view');
  await pull('title', 200);
  const pulled = await wide();
  const told = await calls();
  said(told.length === 1 && Object.keys(told[0]).length === 3 && Object.entries(pulled).every(([key, width]) => near(told[0][key], width)), 'one report of all shown widths by field on release');
  said(near(pulled.title, usual.title + 200) && near((await keptOf('all'))?.title ?? 0, pulled.title), `an edge pulled is a change of the view, told to the app (${usual.title} to ${pulled.title} px, kept ${(await keptOf('all'))?.title})`);
  await go('Ballots');
  const other = await wide();
  await pull('stage', 60);
  const otherPulled = await wide();
  await go('All');
  const back = await wide();
  await go('Ballots');
  const again = await wide();
  said(near(other.title, usual.title) && near(back.title, pulled.title) && near(back.stage, usual.stage) && near(again.stage, otherPulled.stage), `each view has its own after going back and forth (All ${back.title} and ${back.stage}, Ballots ${again.title} and ${again.stage})`);

  // Somebody else's, a column moved, and one hidden and shown again.
  await page.evaluate(() => window.widths.give((was) => was.map((one) => (one.id === 'ballots' ? { ...one, widths: { stage: 240 } } : one))));
  await settled();
  said(near((await wide()).stage, 240), `a width somebody else changes is seen at once (${(await wide()).stage} px)`);
  await page.evaluate(() => window.widths.give((was) => was.map((one) => (one.id === 'ballots' ? { ...one, order: ['stage', 'title', 'total'] } : one))));
  await settled();
  const moved = await wide();
  await page.evaluate(() => window.widths.give((was) => was.map((one) => (one.id === 'ballots' ? { ...one, hidden: ['stage'] } : one))));
  await settled();
  const hidden = await wide();
  await page.evaluate(() => window.widths.give((was) => was.map((one) => (one.id === 'ballots' ? { ...one, hidden: [] } : one))));
  await settled();
  said(near(moved.stage, 240) && hidden.stage === undefined && near((await wide()).stage, 240), 'a column moved, or hidden and shown again, keeps its width');

  // A shared view: a draft, the rows chosen kept and nothing read anew.
  await go('Team');
  // A row's box is there as the row is pointed at.
  await page.locator(`${root} .mg-row`).nth(1).hover();
  await page.locator(`${root} .mg-row`).nth(1).locator('.mg-pick-box').click();
  const reads = await page.evaluate(() => window.widths.reads);
  await pull('title', 80);
  const chosen = await page.locator(`${root} .mg-row-picked`).count();
  said((await draft()) === 1 && (await keptOf('team')) === null, 'in a shared view it is yours alone, with Save for everyone offered');
  said(chosen === 1 && (await page.evaluate(() => window.widths.reads)) === reads, `the rows chosen stay chosen (${chosen}) and the rows are not read again`);
  await page.click(`${root} .mg-views-draft .mg-button:has-text("Save for everyone")`);
  await settled();
  said((await draft()) === 0 && near((await keptOf('team'))?.title ?? 0, usual.title + 80), `saved, it is everyone's (${(await keptOf('team'))?.title} px)`);

  // Back to the usual: two presses, and the column's menu by the keys.
  const edge = await edgeOf('title');
  const beforeReset = (await calls()).length;
  await page.mouse.dblclick(edge.x, edge.y);
  await settled();
  said((await calls()).length === beforeReset + 1 && near((await calls()).at(-1).title, usual.title), 'one report of widths after a double press');
  said(near((await wide()).title, usual.title) && (await draft()) === 1, `two presses on the edge put it back to the usual (${(await wide()).title} px)`);
  await go('Ballots');
  await page.locator(`${root} [role="columnheader"][data-menu-context="stage"]`).focus();
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]');
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]')].map((one) => one.textContent.trim()));
  const at = (await lines()).indexOf('Usual width');
  await page.keyboard.press('Home');
  for (let n = 0; n < at; n += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await settled();
  // It stands first since it was moved, where the usual width is the first column's.
  said(at > 0 && near((await wide()).stage, usual.title) && (await keptOf('ballots')) === null, `so does Usual width in its menu, by the keys (${(await wide()).stage} px)`);
  await page.waitForFunction(() => !document.querySelector('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  await page.locator(`${root} [role="columnheader"][data-menu-context="stage"]`).focus();
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]');
  said(!(await lines()).includes('Usual width'), 'and is not offered where a column is at its usual width');

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('widths'));
