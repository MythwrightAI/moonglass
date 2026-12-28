// A row open beside its table (moonglass-226), drawn in grid iron: the row on the look's third grey once it is opened, the keyboard
// on it and on another, and the same row once the table is sorted and a row has come above it; its Due a value 25.6 px tall with a
// calendar 24 px beside it, typed, refused in a sentence, put back by Esc, chosen by a press and by the keys; the column of
// the + that adds a field at the table's right edge, 40 px wide with its line through every row, as the others are scrolled under
// it, pressed there, and after the last column at the end. The
// shots `row-open` and `row-open-light`. The columns fade before the +, and each cell the keys reach is seen whole beside
// it and the fade, while a double press scrolls no further than the cell it began on (moonglass-394).
//
//   node test/openrow.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { fadesBefore } from './edgefade.mjs';
import { ownPage } from './ownpage.mjs';
import { alongRow, seenWhole } from './seenwhole.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('openrow', said);
const browser = await launch();
const box = '#check-open';
const grid = `${box} [role="grid"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-open' }));
    box.style.cssText = 'position:fixed;left:100px;top:80px;width:800px;height:360px;z-index:60;display:grid;grid-template-columns:480px 1fr;background:var(--mg-panel-solid)';
    let heard = () => {};
    window.openRows = [['Order 1001', 3, '2026-12-12'], ['Order 1002', 9, '2026-12-19'], ['Order 1003', 5, '2026-12-28']].map(([title, total, due]) => ({ title, total, due, stage: 'new' }));
    window.openTell = () => heard();
    window.openTold = [];
    const source = { fields: [{ id: 'title', name: 'Title', width: 220, editable: true }, { id: 'stage', name: 'Stage', width: 140 }, { id: 'due', name: 'Due', width: 140, editable: true }, { id: 'total', name: 'Total', width: 140, kind: 'number' }], count: () => window.openRows.length, read: (from, to) => window.openRows.slice(from, to), stands: () => 'here', listen: (fn) => ((heard = fn), () => {}), get change() { return window.openWrites ? (row, id, value) => ((window.openRows[row][id] = value), heard(), true) : undefined; } };
    const Beside = () => {
      const [open, setOpen] = hooks.useState(null);
      const [views, setViews] = hooks.useState([{ id: 'all', name: 'All', shared: false }]);
      const [, again] = hooks.useState(0);
      window.openSort = (dir) => setViews([{ ...views[0], sorts: [{ field: 'total', dir }] }]);
      window.openClose = () => setOpen(null);
      window.openTotals = () => setViews([{ ...views[0], totals: { title: 'filled', stage: 'filled', due: 'filled', total: 'filled' } }]);
      const row = window.openRows.find((one) => one.title === open);
      const write = (id, value) => {
        window.openTold.push(value);
        if (value === '2026-12-25') return 'The yard is shut that day.';
        row[id] = value;
        heard();
        again((n) => n + 1);
        return null;
      };
      return jsx.jsxs(preact.Fragment, { children: [
        jsx.jsx('div', { style: 'display:flex;flex-direction:column;min-width:0;min-height:0', children: jsx.jsx(kit.TableViews, { app: window.moonglassDemo.app, source, label: 'Orders beside', rowKey: (one) => one.title, bar: 'icons', views, onViews: setViews, onOpen: (one) => setOpen(one.title), table: { look: 'grid', openButton: 'Open', openRow: open, onAddField: () => (window.openAdded = true) } }) }),
        jsx.jsx('aside', { style: 'border-left:1px solid var(--mg-line);padding:16px', children: row && jsx.jsx(kit.Inspector, { look: 'details', today: '2026-12-20', parts: [{ title: 'Fields', fields: [{ id: 'title', label: 'Title', value: row.title }, { id: 'due', label: 'Due', value: row.due, kind: 'date' }] }], onChange: write }, row.title) }),
      ] });
    };
    preact.render(jsx.jsx(Beside, {}), box);
    window.openAfresh = () => (preact.render(null, box), preact.render(jsx.jsx(Beside, {}), box));
  });
  await page.waitForSelector(`${grid} .mg-row`);
  // A row's ground eases: read once it has.
  const grounds = async () => {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.waitForFunction((box) => !document.querySelector(box).getAnimations({ subtree: true }).some((one) => one.playState === 'running'), box, { timeout: 3000 }).catch(() => {});
    return page.evaluate((grid) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.background = 'var(--mg-switch-off)';
      const grey = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return [...document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).filter((one) => getComputedStyle(one).backgroundColor === grey).map((one) => `${one.querySelector('[role="gridcell"]').textContent.replace('Open', '')}${one.getAttribute('aria-current') === 'true' ? '' : ' (unsaid)'}`).join();
    }, grid);
  };
  const order = () => page.evaluate((grid) => [...document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => /\d{4}/.exec(one.textContent)[0]).join(), grid);

  const none = await grounds();
  const second = page.locator(`${grid} .mg-row`, { hasText: 'Order 1002' });
  await second.hover();
  await second.locator('.mg-cell-open').click();
  await page.waitForSelector(`${box} .mg-inspect-day`);
  const opened = await grounds();
  await page.focus(grid);
  await page.keyboard.press('ArrowDown');
  const moved = await grounds();
  said(none === '' && opened === 'Order 1002' && moved === 'Order 1002', `the row open beside its table stands on grey, the keyboard on it or on another (${opened}; ${moved})`);
  await page.evaluate(() => window.openSort('down'));
  await page.waitForFunction((grid) => /1002/.test([...document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0].textContent), grid, { timeout: 3000 }).catch(() => {});
  const sorted = [await order(), await grounds()];
  await page.evaluate(() => (window.openRows.unshift({ title: 'Order 1000', total: 99, due: '', stage: 'new' }), window.openTell()));
  await page.waitForFunction((grid) => document.querySelectorAll(`${grid} .mg-table-rows .mg-row`).length === 4, grid, { timeout: 3000 }).catch(() => {});
  const come = [await order(), await grounds()];
  said(sorted.join(': ') === '1002,1003,1001: Order 1002' && come.join(': ') === '1000,1002,1003,1001: Order 1002', `sorted, and with a row come above it, the same row is marked (${sorted.join(': ')}; ${come.join(': ')})`);

  // The + at the edge.
  const edge = () => page.evaluate((grid) => {
    const table = document.querySelector(grid);
    const add = table.querySelector('.mg-table-head .mg-cell-add').getBoundingClientRect();
    const last = [...table.querySelectorAll('.mg-table-head [role="columnheader"]')].at(-1).getBoundingClientRect();
    const right = table.getBoundingClientRect().left + table.clientLeft + table.clientWidth;
    const rows = [...table.querySelectorAll('.mg-row > .mg-cell-add')].map((one) => ({ box: one.getBoundingClientRect(), over: document.elementFromPoint(right - 20, one.getBoundingClientRect().top + 10)?.closest('.mg-cell-add') === one, solid: !/, 0\)$|^transparent$/.test(getComputedStyle(one).backgroundColor) || getComputedStyle(one).backgroundImage !== 'none' }));
    return { wide: add.width, rows: rows.length > 0 && rows.every((one) => Math.abs(one.box.right - add.right) < 0.6 && one.over), solid: rows.every((one) => one.solid), off: right - add.right, clear: add.left - last.right, more: table.dataset.more !== undefined, hit: Boolean(document.elementFromPoint(add.left + add.width / 2, add.top + add.height / 2)?.closest('.mg-cell-add')) };
  }, grid);
  const before = await edge();
  await page.click(`${grid} .mg-cell-add button`);
  const added = await page.evaluate(() => window.openAdded === true);
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 1e6), grid);
  await page.waitForFunction((grid) => document.querySelector(grid).dataset.more === undefined, grid, { timeout: 3000 }).catch(() => {});
  const after = await edge();
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
  said(before.rows && before.solid && after.rows && near(before.wide, 40), `its column of ${before.wide} px stays with it in every row, over what passes under`);
  said(before.more && near(before.off, 0) && before.hit && before.clear < 0 && added && !after.more && near(after.off, 0) && after.clear >= -0.6, `the + stays at the table's right edge and is pressed there, and at the end covers no column (${before.off}, then ${after.off} px from it, ${after.clear} after the last)`);

  // The day.
  const day = `${box} .mg-inspect-day`;
  const laid = await page.evaluate((day) => { const at = (one) => document.querySelector(`${day} ${one}`).getBoundingClientRect(); const [input, button] = [at('input'), at('.mg-field-button')]; return { tall: input.height, calendar: button.width, beside: button.left - input.right, level: button.top + button.height / 2 - input.top - input.height / 2 }; }, day);
  said(near(laid.tall, 25.6) && near(laid.calendar, 24) && near(laid.beside, 2) && near(laid.level, 0), `a day is a value ${laid.tall.toFixed(1)} px tall with a calendar ${laid.calendar} px beside it`);
  await page.mouse.move(1190, 790);
  await page.evaluate(() => document.activeElement?.blur());
  const shot = async (name) => pictures.look(page, name, { clip: await page.locator(box).boundingBox() });
  await shot('row-open');
  await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
  const light = await grounds();
  await shot('row-open-light');
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  said(light === 'Order 1002', `in the light look too (${light})`);
  const wrong = () => page.locator(`${box} .mg-inspect-wrong`).textContent({ timeout: 1000 }).catch(() => null);
  await page.fill(`${day} input`, 'next week');
  await page.keyboard.press('Enter');
  const unread = await wrong();
  await page.keyboard.press('Escape');
  await page.waitForFunction((box) => !document.querySelector(`${box} .mg-inspect-wrong`), box, { timeout: 3000 }).catch(() => {});
  const back = await page.inputValue(`${day} input`);
  await page.fill(`${day} input`, '2026-12-25');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${box} .mg-inspect-wrong`, { timeout: 3000 }).catch(() => {});
  const shut = await wrong();
  await page.keyboard.press('Escape');
  const told = await page.evaluate(() => window.openTold.join());
  said(unread?.includes('is not a date') && back === '2026-12-19' && shut === 'The yard is shut that day.' && told === '2026-12-25', `a day that cannot be read, or that the app refuses, is said under it and Esc puts the old one back (${unread}; ${shut})`);
  await page.click(`${day} .mg-field-button`);
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '2026-12-19', null, { timeout: 3000 }).catch(() => {});
  await page.click(`${day} .mg-calendar-day[aria-label="2026-12-22"]`);
  await page.waitForFunction((day) => document.querySelector(`${day} input`).value === '2026-12-22' && document.activeElement === document.querySelector(`${day} input`), day, { timeout: 3000 }).catch(() => {});
  const pressed = await page.evaluate(() => window.openTold.at(-1));
  await page.waitForSelector(`${day} .mg-calendar`, { state: 'detached', timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '2026-12-22', null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '2026-12-23', null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.openTold.at(-1) === '2026-12-23', null, { timeout: 3000 }).catch(() => {});
  const keyed = await page.evaluate(() => window.openTold.at(-1));
  said(pressed === '2026-12-22' && keyed === '2026-12-23', `a day is chosen in its calendar, by a press and by the keys (${pressed}, ${keyed})`);
  await page.evaluate(() => window.openClose());
  await page.waitForFunction((box) => !document.querySelector(`${box} .mg-inspect-day`), box, { timeout: 3000 }).catch(() => {});
  said((await grounds()) === '', 'closed, no row is marked');

  // The columns fade before the + (moonglass-392): the head, a line and the totals, dark and light.
  await page.evaluate(() => (document.activeElement?.blur(), window.openTotals()));
  await page.waitForSelector(`${grid} .mg-table-totals [data-total]`);
  await page.mouse.move(1190, 790);
  for (const look of ['dark', 'light']) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), look === 'light');
    await grounds();
    const fade = await fadesBefore(page, grid, { edge: '.mg-table-head .mg-cell-add', lines: ['.mg-table-rows .mg-row', '.mg-table-head', '.mg-table-totals'] });
    said(fade.ok, `${look}: a long word is fainter towards the + and gone at it, in a row, the head and the totals, and whole at the end (${fade.told})`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  const under = await page.evaluate((grid) => {
    const row = document.querySelector(`${grid} .mg-table-rows .mg-row`);
    const add = row.querySelector('.mg-cell-add').getBoundingClientRect();
    const [x, y] = [add.left - 10, add.top + add.height / 2];
    const cell = document.elementFromPoint(x, y)?.closest('.mg-cell');
    return { x, y, cell: Boolean(cell) && !cell.matches('.mg-cell-add') };
  }, grid);
  await page.mouse.click(under.x, under.y);
  const chosen = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.mg-cell')?.classList.contains('mg-at'), [under.x, under.y]);
  said(under.cell && chosen === true, `a press 10 px left of the + is the cell's under the fade (${under.cell}, ${chosen})`);

  // Cells seen whole beside the + (moonglass-394), in a table drawn afresh, the long words gone.
  await page.evaluate(() => window.openAfresh());
  await page.waitForSelector(`${grid} .mg-row`);
  const wide = async (px) => {
    await page.evaluate(([box, px]) => {
      const one = document.querySelector(box);
      one.style.width = `${px + 320}px`;
      one.style.gridTemplateColumns = `${px}px 1fr`;
    }, [box, px]);
    await page.waitForFunction(([grid, px]) => Math.abs(document.querySelector(grid).getBoundingClientRect().width - px) < 2, [grid, px]);
    await grounds();
    await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
    await grounds();
  };
  // The keyboard on the first column of the first row, the table at its start.
  const start = async () => {
    await page.focus(grid);
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key);
    await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
    await grounds();
  };
  for (const px of [520, 400]) {
    await wide(px);
    await start();
    const along = await alongRow(page, grid, 3);
    said(along.ok, `${px} px: → along a row and ← back, each cell seen whole beside the + (${along.told})`);
  }

  // A double press on what is seen of a cut cell, clear of the fade and in it: that cell is written in, or that row opened.
  const cell = (row, column) => `${grid} [data-cell-row="${row}"][data-cell-column="${column}"]`;
  // A point `back` px left of the + on a cell's line.
  const point = (row, column, back) =>
    page.evaluate(([one, add, back]) => {
      const box = document.querySelector(one).getBoundingClientRect();
      return { x: document.querySelector(add).getBoundingClientRect().left - back, y: box.top + box.height / 2 };
    }, [cell(row, column), `${grid} .mg-table-head .mg-cell-add`, back]);
  const at = () => page.evaluate((grid) => {
    const one = document.querySelector(`${grid} .mg-cell-edit`) ?? document.querySelector(`${grid} .mg-cell.mg-at`);
    const row = one.closest('.mg-row');
    // The row's number is in its title, a box while that is written in.
    const title = row.querySelector('[data-cell-column="0"]') ?? row.querySelector('[role="gridcell"]');
    return `${/\d{4}/.exec(title.querySelector('input')?.value ?? title.textContent)?.[0]}:${[...row.children].indexOf(one)}`;
  }, grid);
  const names = () => page.evaluate((grid) => [...document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => /\d{4}/.exec(one.textContent)[0]), grid);
  // The table drawn again, its cells to be written in or not.
  const afresh = async (writes) => {
    await page.evaluate((writes) => ((window.openWrites = writes), window.openAfresh()), writes);
    await page.waitForSelector(`${grid}${writes ? '.mg-table-edits' : ''} .mg-row`);
  };
  const opens = [];
  const writes = [];
  for (const back of [60, 8]) {
    await afresh(false);
    await wide(520);
    await start();
    const spot = await point(1, 2, back);
    await page.mouse.dblclick(spot.x, spot.y);
    const opened = await page.evaluate((grid) => /\d{4}/.exec(document.querySelector(`${grid} .mg-row[data-open]`)?.textContent ?? '')?.[0], grid);
    const seen = await seenWhole(page, grid, { fade: 0 });
    opens.push({ ok: opened === (await names())[1] && (await at()) === `${opened}:2` && seen.ok, told: `${back} px before the +: ${opened} opened, at ${await at()}, ${seen.told}` });

    await afresh(true);
    await wide(520);
    await start();
    const again = await point(1, 2, back);
    await page.mouse.dblclick(again.x, again.y);
    await page.waitForSelector(`${grid} .mg-cell-edit`, { timeout: 3000 }).catch(() => {});
    const written = await seenWhole(page, grid, { fade: 0 });
    writes.push({ ok: (await at()) === `${(await names())[1]}:2` && written.ok && (await page.locator(`${grid} .mg-cell-edit`).count()) === 1, told: `${back} px before the +: ${await at()}, ${written.told}` });
    await page.keyboard.press('Escape');
  }
  said(opens.every((one) => one.ok), `a double press on a cut cell opens its row and no other (${opens.map((one) => one.told).join('; ')})`);
  said(writes.every((one) => one.ok), `a double press on a cut cell writes in it and no other (${writes.map((one) => one.told).join('; ')})`);

  // A press on a cut cell, in the fade, then ↓: the cell under it is seen whole.
  await wide(520);
  await start();
  const cut = await point(0, 2, 8);
  await page.mouse.click(cut.x, cut.y);
  await page.keyboard.press('ArrowDown');
  const down = await seenWhole(page, grid);
  said(down.ok && down.column === 2, `a press on a cut cell, then ↓: seen whole (${down.told})`);

  // Scrolled away by hand, then a letter or Enter: the cell and the caret are seen.
  const away = [];
  for (const [key, column] of [['z', 0], ['Enter', 0], ['z', 2], ['Enter', 2]]) {
    await wide(400);
    await start();
    for (let n = 0; n < column; n += 1) await page.keyboard.press('ArrowRight');
    await page.evaluate(([grid, to]) => (document.querySelector(grid).scrollLeft = to), [grid, column ? 0 : 1e6]);
    await grounds();
    await page.keyboard.press(key);
    await page.waitForSelector(`${grid} .mg-cell-edit input`, { timeout: 3000 }).catch(() => {});
    const seen = await seenWhole(page, grid, { fade: 0 });
    const caret = await page.evaluate((grid) => document.activeElement === document.querySelector(`${grid} .mg-cell-edit input`), grid);
    away.push({ ok: seen.ok && seen.column === column && caret, told: `${key} in column ${column}: ${seen.told}` });
    await page.keyboard.press('Escape');
  }
  said(away.every((one) => one.ok), `scrolled away by hand, then a letter or Enter: the cell written in is seen (${away.map((one) => one.told).join('; ')})`);

  // A cell wider than what is free: a press leaves it, the keys show its beginning.
  await wide(230);
  await start();
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 60), grid);
  await grounds();
  // Left of the row's Open button, which stands at the cell's right.
  const spot = await point(1, 0, 150);
  await page.mouse.dblclick(spot.x, spot.y);
  await page.waitForSelector(`${grid} .mg-cell-edit`, { timeout: 3000 }).catch(() => {});
  const stayed = await page.evaluate((grid) => document.querySelector(grid).scrollLeft, grid);
  const wider = await at();
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowDown');
  const shown = await seenWhole(page, grid);
  said(stayed === 60 && wider === `${(await names())[1]}:0` && shown.ok && shown.scrolled === 0, `a cell wider than what is free is not moved by a double press (${stayed} px, ${wider}), and ↓ shows its beginning (${shown.scrolled} px)`);

  // A table that fits never scrolls.
  await wide(760);
  await start();
  const fits = [await page.evaluate((grid) => document.querySelector(grid).scrollWidth - document.querySelector(grid).clientWidth, grid)];
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) await page.keyboard.press(key);
  fits.push(await page.evaluate((grid) => document.querySelector(grid).scrollLeft, grid));
  await page.click(cell(2, 3));
  fits.push(await page.evaluate((grid) => document.querySelector(grid).scrollLeft, grid));
  said(fits.every((one) => one === 0), `a table that fits never scrolls, by the keys or by a press (${fits.join(', ')})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('openrow'));
