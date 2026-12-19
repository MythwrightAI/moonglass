// A table's looks (decision 0076, gaps 37 and 41), on the demo's Inspections (Alt+Shift+I) and Crew (Alt+Shift+C): the
// grid with no column of numbers, heads in the words' case at 12.5 px with their kind's icon, the first field bold, the
// columns filling the width with + at the end, rows of 34 px with lines between the columns, a foot with + New and the
// count, the keys still moving from cell to cell; and the list in columns with no numbers, bands named in capitals with
// their count apart, the first field bold in the link's ink, the app's own cell, a menu at each line's end by pointer
// and keys, a rule between lines, rows of two lines (a name over a faint line) as tall as they measure, and the app's own
// rows under a band's heading (gap 54), the band's rows straight after them. Its shots `table-grid` and `table-list` are held to baselines.
//
//   node test/grids.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('grids', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  const menuItems = () => page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]')].map((one) => one.textContent.trim()));
  const waitMenu = () => page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]', { timeout: 3000 }).catch(() => {});
  const menuGone = () => page.waitForFunction(() => !document.querySelector('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});

  // The grid.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+I');
  const grid = '.mg-view:not([hidden]) .mg-table[data-look="grid"]';
  await page.waitForSelector(`${grid} .mg-row`);
  const laid = await page.evaluate((grid) => {
    const table = document.querySelector(grid);
    const head = table.querySelector('.mg-table-head');
    const heads = [...head.querySelectorAll('[role="columnheader"]')];
    const first = heads[0];
    const row = table.querySelector('.mg-row');
    const lead = row.querySelector('[role="gridcell"]');
    const second = row.querySelectorAll('[role="gridcell"]')[1];
    return {
      numbers: table.querySelectorAll('.mg-number, .mg-frozen').length,
      heads: heads.map((one) => one.textContent),
      icons: heads.filter((one) => one.querySelector('.mg-head-icon svg')).length,
      size: parseFloat(getComputedStyle(head).fontSize),
      case: getComputedStyle(head).textTransform,
      leadWeight: getComputedStyle(lead).fontWeight,
      otherWeight: getComputedStyle(second).fontWeight,
      filled: Math.abs(head.getBoundingClientRect().right - table.getBoundingClientRect().right + (table.offsetWidth - table.clientWidth)) < 1.5,
      add: head.querySelector('.mg-cell-add [aria-label="New field"]') !== null,
      height: Math.round(row.getBoundingClientRect().height),
      lined: getComputedStyle(second).borderLeftWidth,
      foot: table.querySelector('.mg-table-foot')?.textContent,
    };
  }, grid);
  said(laid.numbers === 0 && laid.heads.join(',') === 'Title,Station,Result,Due' && laid.icons === 4 && laid.size === 12.5 && laid.case === 'none', `no column of numbers; heads in the words' case at ${laid.size} px, each with its kind's icon (${laid.heads.join(', ')})`);
  said(laid.leadWeight === '600' && laid.otherWeight === '400' && laid.filled && laid.add && laid.height === 34 && laid.lined === '1px', `the first field bold (${laid.leadWeight}), the columns filling the width with + at the end, rows of ${laid.height} px with lines between the columns`);
  said(laid.foot === 'New inspection5 inspections', `a foot with + New and the count (${laid.foot})`);

  // The keys still move from cell to cell; the foot's + adds a row, counted.
  await page.locator(`${grid} .mg-row [role="gridcell"]`).first().click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  const at = await page.evaluate((grid) => document.querySelector(`${grid} .mg-cell.mg-at`)?.textContent, grid);
  await page.locator(`${grid} .mg-table-foot-add`).click();
  // Under the views the foot's + begins the New row through the view's source (gap 52): a title written, Enter adds it.
  await page.waitForSelector(`${grid} .mg-cell-edit input`, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('Inspection 6');
  await page.keyboard.press('Enter');
  await page.waitForFunction((grid) => document.querySelector(`${grid} .mg-table-foot`)?.textContent.endsWith('6 inspections'), grid, { timeout: 3000 }).catch(() => {});
  const added = await page.evaluate((grid) => ({ foot: document.querySelector(`${grid} .mg-table-foot`).textContent, rows: document.querySelectorAll(`${grid} .mg-row`).length }), grid);
  await page.locator(`${grid} .mg-cell-add button`).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A new field')), null, { timeout: 3000 }).catch(() => {});
  const field = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A new field')));
  said(at === 'Body weld' && added.rows === 6 && added.foot.endsWith('6 inspections') && field, `the keys move from cell to cell (${at}); the foot's + added a row (${added.rows}, ${added.foot.replace('New inspection', '')}); + at the heads' end is the app's`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'table-grid', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The list in columns.
  await page.keyboard.press('Alt+Shift+C');
  const list = '.mg-view:not([hidden]) .mg-table[data-look="list"]';
  await page.waitForSelector(`${list} .mg-row`);
  const lines = await page.evaluate((list) => {
    const table = document.querySelector(list);
    const band = table.querySelector('.mg-band-apart');
    const row = table.querySelector('.mg-row:not(.mg-band)');
    const lead = row.querySelector('[role="gridcell"]');
    return {
      numbers: table.querySelectorAll('.mg-number, .mg-frozen').length,
      band: band && { name: band.querySelector('.mg-band-name').textContent, shown: getComputedStyle(band.querySelector('.mg-band-name')).textTransform, count: band.querySelector('.mg-band-count').textContent, countInk: getComputedStyle(band.querySelector('.mg-band-count')).color, nameInk: getComputedStyle(band.querySelector('.mg-band-name')).color },
      lead: { text: (lead.querySelector('.mg-cell-title') ?? lead).textContent, weight: getComputedStyle(lead).fontWeight, ink: getComputedStyle(lead).color, link: (() => { const probe = document.createElement('span'); probe.style.color = 'var(--mg-link, var(--mg-accent))'; table.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; })() },
      dot: row.querySelector('.demo-doing .demo-dot') !== null,
      height: Math.round(row.getBoundingClientRect().height),
      rule: getComputedStyle(row).borderBottomColor === getComputedStyle(document.documentElement).getPropertyValue('--mg-line').trim() || getComputedStyle(row).borderBottomWidth === '1px',
      menus: table.querySelectorAll('.mg-row:not(.mg-band) .mg-cell-menu [aria-haspopup="menu"]').length,
    };
  }, list);
  said(lines.numbers === 0 && lines.band?.name === 'Body weld' && lines.band.shown === 'uppercase' && lines.band.count === '2 people' && lines.band.countInk !== lines.band.nameInk, `no numbers; a band named in capitals (${lines.band?.name}) with its count apart in the faint ink (${lines.band?.count})`);
  said(lines.lead.text === 'ana-lima' && lines.lead.weight === '600' && lines.lead.ink === lines.lead.link && lines.dot && lines.height > 40 && lines.rule && lines.menus === 5, `the name bold in the link's ink (${lines.lead.ink}), the app's own cell (a dot), a rule between lines, a menu at each line's end (${lines.menus})`);

  // Rows of two lines: the name over a faint line, the row as tall as the two measure, still windowed by arithmetic.
  const two = await page.evaluate((list) => {
    const table = document.querySelector(list);
    const rows = [...table.querySelectorAll('.mg-row')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    const row = rows.find((one) => !one.classList.contains('mg-band'));
    const lines = row.querySelector('.mg-cell-two');
    const cell = lines.parentElement;
    const room = getComputedStyle(cell);
    const natural = lines.getBoundingClientRect().height + parseFloat(room.paddingTop) + parseFloat(room.paddingBottom) + 1;
    const sub = row.querySelector('.mg-cell-sub');
    const gaps = rows.slice(1).map((one, at) => Math.round(one.getBoundingClientRect().top - rows[at].getBoundingClientRect().bottom));
    return { title: row.querySelector('.mg-cell-title').textContent, sub: sub.textContent, subSize: parseFloat(getComputedStyle(sub).fontSize), height: row.getBoundingClientRect().height, natural, gaps: [...new Set(gaps)] };
  }, list);
  const tones = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-cell-sub`)].map((one) => ({ tone: one.dataset.tone ?? null, ink: getComputedStyle(one).color })), list);
  said(tones[0].tone === 'good' && tones[2].tone === 'warn' && tones[3].tone === null && tones[0].ink !== tones[3].ink, `a faint line in a tone (gap 53): ${tones.map((one) => one.tone ?? 'none').join(', ')}`);
  said(two.title === 'ana-lima' && two.sub === 'since 06:00' && two.subSize === 12 && Math.abs(two.height - two.natural) < 0.5 && two.height > 40 && two.gaps.join() === '0', `rows of two lines: ${two.title} over "${two.sub}" at ${two.subSize} px, each row ${two.height.toFixed(1)} px, as tall as its lines measure, one under the other`);

  // The app's own rows under a band's heading (gap 54): each line under the heading, the band's rows under them, the
  // list still one row after another; a band with none has no room.
  const shifts = await page.evaluate((list) => {
    const table = document.querySelector(list);
    const bands = [...table.querySelectorAll('.mg-band')].map((band) => ({ name: band.querySelector('.mg-band-name').textContent, lines: [...band.querySelectorAll('.mg-band-under-line')].map((one) => one.querySelector('.demo-shift-open').textContent), box: band.getBoundingClientRect(), head: band.querySelector('.mg-band-cell').getBoundingClientRect(), under: band.querySelector('.mg-band-under')?.getBoundingClientRect() ?? null }));
    const weld = bands.find((one) => one.name === 'Body weld');
    const next = [...table.querySelectorAll('.mg-row:not(.mg-band)')].find((one) => one.textContent.includes('ana-lima')).getBoundingClientRect();
    return { bands: bands.map(({ name, lines }) => ({ name, lines })), headTall: weld.head.height, row: Number(getComputedStyle(table).getPropertyValue('--mg-row').replace('px', '')), underFits: weld.under && Math.abs(weld.under.bottom - weld.box.bottom) < 1.5 && Math.abs(weld.under.top - weld.head.bottom) < 0.5, nextAt: next.top - weld.box.bottom };
  }, list);
  const named = (name) => shifts.bands.find((one) => one.name === name)?.lines.join(', ');
  said(named('Body weld') === 'Weld cell' && named('Paint booth') === 'Booth crew, Night cover' && named('Final check') === '' && Math.abs(shifts.headTall - shifts.row) < 0.5 && shifts.underFits && Math.abs(shifts.nextAt) < 0.5, `the app's rows under a band's heading (gap 54): ${named('Body weld')}; ${named('Paint booth')}; none under Final check; the heading a row tall, the band's rows straight after (${shifts.nextAt.toFixed(1)} px)`);
  await page.locator(`${list} [aria-label="How many on Weld cell"]`).focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Weld cell takes 3')), null, { timeout: 3000 }).catch(() => {});
  const took = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).find((one) => one.includes('Weld cell')));
  await page.locator(`${list} [aria-label="How many on Night cover"]`).focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('9');
  await page.keyboard.press('Escape');
  const putBack = await page.evaluate((list) => document.querySelector(`${list} [aria-label="How many on Night cover"]`).value, list);
  said(/Weld cell takes 3/.test(took ?? '') && putBack === '1', `a line of the app's own takes the keys as its own: Enter kept a count (${took}), Esc put another back (${putBack})`);
  await page.evaluate(() => document.activeElement?.blur());

  // Gap 59: the page's mark before its title, and each line's icon buttons before its menu, named by their tips and
  // reached by the keys; one left out of a line keeps its room.
  const tools = await page.evaluate((list) => {
    const table = document.querySelector(list);
    const title = document.querySelector('.mg-view:not([hidden]) .mg-page-compact .mg-page-title');
    const mark = title.querySelector('.mg-page-mark');
    const rows = [...table.querySelectorAll('.mg-row:not(.mg-band)')];
    const lefts = rows.map((one) => Math.round(one.querySelector('.mg-cell-tools').getBoundingClientRect().left));
    const menu = rows[0].querySelector('.mg-cell-menu').getBoundingClientRect();
    const cell = rows[0].querySelector('.mg-cell-tools').getBoundingClientRect();
    return {
      mark: Boolean(mark?.querySelector('svg')) && mark.getBoundingClientRect().right <= title.getBoundingClientRect().left + mark.getBoundingClientRect().width + 12 && title.textContent === 'Crew',
      named: [...rows[0].querySelectorAll('.mg-cell-tools button')].map((one) => `${one.getAttribute('aria-label')}:${one.dataset.tip ?? one.getAttribute('title') ?? ''}`),
      off: [...rows.find((one) => one.textContent.includes('dev-rao')).querySelectorAll('.mg-cell-tools > *')].map((one) => one.tagName.toLowerCase()),
      inLine: new Set(lefts).size === 1,
      beforeMenu: cell.right <= menu.left + 0.5,
    };
  }, list);
  await page.locator(`${list} .mg-cell-tools button`).first().focus();
  await page.keyboard.press('Tab');
  const tabbed = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A link to ana-lima copied')), null, { timeout: 3000 }).catch(() => {});
  const pressed = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A link to ana-lima copied')));
  said(tools.mark && tools.named.join() === 'Follow ana-lima:Follow ana-lima,Copy a link to ana-lima:Copy a link to ana-lima' && tools.off.join() === 'button,span' && tools.inLine && tools.beforeMenu && tabbed === 'Copy a link to ana-lima' && pressed, `the page's mark before its title; each line's icon buttons before its menu, named by their tips (${tools.named.map((one) => one.split(':')[0]).join(', ')}), one left out keeping its room, Tab along them and Enter pressing one`);
  await page.evaluate(() => document.activeElement?.blur());

  // A line's menu by the pointer, then by the keys.
  await page.locator(`${list} .mg-cell-menu button`).first().click();
  await waitMenu();
  const byPointer = await menuItems();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mg-menu'), null, { timeout: 3000 }).catch(() => {});
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await page.locator(`${list} .mg-cell-menu button`).nth(2).focus();
  await page.keyboard.press('Enter');
  await waitMenu();
  const byKeys = await menuItems();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await menuGone();
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('cleo-varga')), null, { timeout: 3000 }).catch(() => {});
  const done = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).find((one) => one.includes('cleo-varga')));
  said(byPointer[0] === 'Message ana-lima' && /^More for row/.test(back ?? '') && byKeys[0] === 'Message cleo-varga' && /A message to cleo-varga/.test(done ?? ''), `a line's menu by the pointer (${byPointer.join(', ')}), Esc giving the keyboard back; by the keys for another line (${done})`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'table-list', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // A row begun by the app (moonglass-225): no + in sight, far down a long table, its first column a box to tick.
  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-new' }));
    box.style.cssText = 'position:fixed;left:200px;top:100px;width:640px;height:380px;z-index:900;display:flex;flex-direction:column;background:var(--mg-panel-solid)';
    const rows = Array.from({ length: 200 }, (_, at) => ({ title: `Order ${at + 1}`, done: false }));
    let heard = () => {};
    const source = { fields: [{ id: 'done', name: 'Done', kind: 'checkbox', editable: true, width: 80 }, { id: 'title', name: 'Title', editable: true, width: 300 }], count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here', listen: (fn) => ((heard = fn), () => {}), add: (row) => void (rows.push(row), heard()) };
    const editing = new kit.ViewEditing();
    window.newRows = rows;
    const New = () => {
      const [views, set] = hooks.useState([{ id: 'all', name: 'All', shared: false }]);
      window.newLayout = (layout) => set([{ ...views[0], layout }]);
      return jsx.jsxs(preact.Fragment, { children: [
        jsx.jsx('button', { type: 'button', id: 'check-new-button', onClick: () => (window.newAnswer = editing.addRow()), children: 'New' }),
        jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source, label: 'Begun', rowKey: (row) => row.title, bar: 'icons', views, onViews: set, editing, table: { look: 'grid', foot: { adding: 'Elsewhere', onAdd: () => {} } } }),
      ] });
    };
    preact.render(jsx.jsx(New, {}), box);
  });
  await page.waitForSelector('#check-new .mg-row');
  const line = '#check-new .mg-cell-edit input';
  const begun = () => page.evaluate((line) => {
    const all = [...document.querySelectorAll(line)];
    const b = all[0]?.getBoundingClientRect();
    const table = document.querySelector('#check-new [role="grid"]').getBoundingClientRect();
    return { lines: all.length, on: document.activeElement === all[0], value: all[0]?.value, label: all[0]?.getAttribute('aria-label'), seen: Boolean(b) && b.top >= table.top && b.bottom <= table.bottom, answer: window.newAnswer, rows: window.newRows.length };
  }, line);
  await page.click('#check-new-button');
  await page.waitForFunction((line) => document.activeElement === document.querySelector(line), line, { timeout: 3000 }).catch(() => {});
  const opened = await begun();
  said(opened.answer === true && opened.lines === 1 && opened.on && opened.seen && opened.label === 'Title', `a row begun by the app opens in sight under two hundred, the keyboard in its first box (${JSON.stringify(opened)})`);
  await page.keyboard.type('Order new');
  await page.click('#check-new-button');
  await page.waitForFunction((line) => document.activeElement === document.querySelector(line), line, { timeout: 3000 }).catch(() => {});
  const twice = await begun();
  said(twice.lines === 1 && twice.on && twice.value === 'Order new', `pressed twice, New opens one row and keeps its words (${twice.lines}, ${twice.value})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(line, { state: 'detached', timeout: 3000 }).catch(() => {});
  const gone = await begun();
  await page.focus('#check-new-button');
  await page.keyboard.press('Enter');
  await page.waitForFunction((line) => document.activeElement === document.querySelector(line), line, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('Order 201');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.newRows.length === 201, null, { timeout: 3000 }).catch(() => {});
  const written = await page.evaluate(() => JSON.stringify(window.newRows.slice(200)));
  said(gone.lines === 0 && gone.rows === 200 && written === '[{"title":"Order 201"}]', `Esc leaves nothing behind, and by the keys one is written and added (${gone.rows} rows, then ${written})`);
  await page.evaluate(() => window.newLayout('gallery'));
  await page.waitForSelector('#check-new [data-layout="gallery"]');
  await page.click('#check-new-button');
  const none = await page.evaluate(() => window.newAnswer);
  said(none === false, `a view with no rows to write in says so, and the app does something else (${none})`);
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-new')), document.querySelector('#check-new').remove()));

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('grids'));
