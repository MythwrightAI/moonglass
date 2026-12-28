// A narrow table drawn as cards (gap 56), on the demo's Crew (Alt+Shift+C), Inspections (Alt+Shift+I) and Orders: below
// the width the app sets of the table's own room, each row a card of its fields, a line each said by its field's name,
// the first its title, a row's menu at the card's corner, every card as tall as one measures and one under another with
// the same room; the heads out of sight but read out; wide again, a table as before. The keys still move along the rows
// and edit a cell, and the Orders' 2,400 rows are still windowed: few drawn, End reaching the last. Its shot
// `table-cards` is held to a baseline.
//
//   node test/cards.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('cards', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');

  // The Crew, its room narrowed below the app's 560 px.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+C');
  const crew = '.mg-view:not([hidden]) .mg-table[data-look="list"]';
  await page.waitForSelector(`${crew} .mg-row`);
  const wide = await page.evaluate((crew) => document.querySelector(crew).hasAttribute('data-cards'), crew);
  await page.evaluate(() => (document.querySelector('.mg-view:not([hidden]) .demo-crew').style.width = '480px'));
  await page.waitForSelector(`${crew}[data-cards] .mg-row:not(.mg-band)`, { timeout: 3000 }).catch(() => {});
  const cards = await page.evaluate((crew) => {
    const table = document.querySelector(crew);
    const rows = [...table.querySelectorAll('.mg-row:not(.mg-band)')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    const card = rows[0];
    const cells = [...card.querySelectorAll('[role="gridcell"][data-label]')];
    const label = (cell) => getComputedStyle(cell, '::before').content.replace(/"/g, '');
    const menu = card.querySelector('.mg-cell-menu').getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const head = table.querySelector('.mg-table-head').getBoundingClientRect();
    const heights = [...new Set(rows.map((one) => Math.round(one.getBoundingClientRect().height)))];
    const gaps = [];
    for (let at = 1; at < rows.length; at += 1) {
      const above = rows[at - 1];
      // Cards one after the other in a band; a band's heading between them is passed over.
      const between = [...table.querySelectorAll('.mg-band')].some((band) => band.getBoundingClientRect().top >= above.getBoundingClientRect().bottom && band.getBoundingClientRect().bottom <= rows[at].getBoundingClientRect().top);
      if (!between) gaps.push(Math.round(rows[at].getBoundingClientRect().top - above.getBoundingClientRect().bottom));
    }
    return {
      title: cells[0].querySelector('.mg-cell-title')?.textContent ?? cells[0].textContent,
      titleLabel: label(cells[0]),
      labels: cells.slice(1).map(label),
      values: cells.slice(1).map((one) => one.textContent.trim()),
      lines: cells.map((one) => Math.round(one.getBoundingClientRect().top - box.top)),
      menuAtCorner: box.right - menu.right < 16 && menu.top - box.top < 12,
      width: Math.round(box.width),
      tableWidth: Math.round(table.clientWidth),
      bordered: getComputedStyle(card).borderTopWidth === '1px',
      headHidden: head.width <= 1 && head.height <= 1,
      headRead: table.querySelectorAll('[role="columnheader"]').length,
      heights,
      gaps: [...new Set(gaps)],
      band: Math.round(table.querySelector('.mg-band:not(.mg-band-roomed)').getBoundingClientRect().height),
      bandRow: parseFloat(getComputedStyle(table).getPropertyValue('--mg-band-row')),
    };
  }, crew);
  said(!wide && cards.title === 'ana-lima' && cards.titleLabel === 'none' && cards.labels.join(',') === 'Role,Now,Station' && cards.values.join(',') === 'Lead,on shift,Body weld', `narrower than the app's width, each row a card: its title (${cards.title}), then a line a field said by its name (${cards.labels.join(', ')}: ${cards.values.join(', ')})`);

  // In every look, a card stands on the panel's ground, never an ink of the look's (gap 77: Mythwright's card ink).
  const grounds = await page.evaluate((crew) => {
    const root = document.documentElement;
    const was = { theme: root.dataset.theme, light: root.dataset.light };
    const out = [];
    for (const theme of [was.theme, 'grid-iron', 'rose-pine', 'tokyo-midnight']) {
      for (const light of [false, true]) {
        if (theme) root.dataset.theme = theme;
        if (light) root.dataset.light = '';
        else delete root.dataset.light;
        const probe = document.createElement('span');
        probe.style.background = 'var(--mg-panel-solid)';
        document.querySelector(crew).append(probe);
        const panel = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const card = [...document.querySelectorAll(`${crew} .mg-row:not(.mg-band):not([aria-selected="true"])`)][0];
        // Read where the row's ground has come to, not part way through its fade.
        card.getAnimations().forEach((one) => one.finish());
        out.push({ look: `${theme}${light ? ' light' : ''}`, kept: getComputedStyle(card).backgroundColor === panel });
      }
    }
    if (was.theme) root.dataset.theme = was.theme;
    else delete root.dataset.theme;
    if (was.light === undefined) delete root.dataset.light;
    else root.dataset.light = was.light;
    return out;
  }, crew);
  said(grounds.every((one) => one.kept), `in every look a card stands on the panel's ground (${grounds.filter((one) => !one.kept).map((one) => one.look).join(', ') || 'all ' + grounds.length})`);
  said(cards.lines.every((one, at) => at === 0 || one > cards.lines[at - 1]) && cards.menuAtCorner && cards.bordered && Math.abs(cards.width - cards.tableWidth) <= 1, `the lines one under another, the row's menu at the card's corner, a card as wide as the table (${cards.width} of ${cards.tableWidth} px) with its border`);
  said(cards.headHidden && cards.headRead === 4 && cards.heights.length === 1 && cards.gaps.length === 1 && cards.gaps[0] === 8 && cards.band === cards.bandRow && cards.band < cards.heights[0], `the heads out of sight but there to be read (${cards.headRead}); every card ${cards.heights.join(', ')} px tall, ${cards.gaps.join(', ')} px between them, a band's heading a line tall (${cards.band} px)`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'table-cards', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // A long field name ends before its value (moonglass-394): no ink between the name's room and the value, the values
  // still in one line, and the name read out whole.
  const long = 'Station where the work is done today';
  const named = await page.evaluate(([crew, long]) => {
    const cells = [...document.querySelector(`${crew} .mg-row:not(.mg-band)`).querySelectorAll('[role="gridcell"][data-label]')].slice(1);
    cells.at(-1).dataset.label = long;
    const starts = cells.map((cell) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return range.getBoundingClientRect().left;
    });
    const box = cells.at(-1).getBoundingClientRect();
    return { from: box.left + parseFloat(getComputedStyle(cells.at(-1), '::before').width), to: starts.at(-1), top: box.top, height: box.height, starts: starts.map(Math.round) };
  }, [crew, long]);
  const gap = readPng(await page.screenshot({ clip: { x: Math.ceil(named.from) + 1, y: named.top, width: Math.max(1, Math.floor(named.to - named.from) - 2), height: Math.floor(named.height) } }));
  let marks = 0;
  for (let y = 0; y < gap.height; y += 1) for (let x = 0; x < gap.width; x += 1) for (let c = 0; c < 3; c += 1) marks = Math.max(marks, Math.abs(gap.data[(y * gap.width + x) * 4 + c] - gap.data[y * gap.width * 4 + c]));
  const tree = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree');
  const heard = tree.nodes.some((node) => new RegExp(long, 'i').test(node.name?.value ?? ''));
  said(marks < 8 && named.to - named.from > 8 && new Set(named.starts).size === 1 && heard, `a long field name ends before its value (${(named.to - named.from).toFixed(0)} px between, ink ${marks}), the values in one line (${named.starts.join(', ')}), and it is read out whole (${heard})`);

  // Wide again, a table as before.
  await page.evaluate(() => (document.querySelector('.mg-view:not([hidden]) .demo-crew').style.width = ''));
  await page.waitForFunction((crew) => !document.querySelector(crew).hasAttribute('data-cards'), crew, { timeout: 3000 }).catch(() => {});
  const again = await page.evaluate((crew) => {
    const table = document.querySelector(crew);
    const head = table.querySelector('.mg-table-head').getBoundingClientRect();
    return { cards: table.hasAttribute('data-cards'), head: Math.round(head.height), label: table.querySelector('[role="gridcell"]').hasAttribute('data-label') };
  }, crew);
  said(!again.cards && again.head > 20 && !again.label, `wide again, a table as it was (heads ${again.head} px tall, no labels on its cells)`);

  // The Inspections as cards: the keys along the rows and a cell edited.
  await page.keyboard.press('Alt+Shift+I');
  const grid = '.mg-view:not([hidden]) .mg-table[data-look="grid"]';
  await page.waitForSelector(`${grid} .mg-row`);
  await page.evaluate((grid) => (document.querySelector(grid).style.width = '440px'), grid);
  await page.waitForSelector(`${grid}[data-cards]`, { timeout: 3000 }).catch(() => {});
  await page.locator(grid).focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  const chosen = await page.evaluate((grid) => {
    const at = document.querySelector(`${grid} .mg-at`);
    return { label: at?.dataset.label, text: at?.textContent, row: at?.closest('.mg-row')?.querySelector('[role="gridcell"]')?.textContent, inSight: (() => { const box = at.getBoundingClientRect(); const room = document.querySelector(grid).getBoundingClientRect(); return box.top >= room.top && box.bottom <= room.bottom; })() };
  }, grid);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${grid} .mg-cell-edit`, { timeout: 3000 }).catch(() => {});
  const editing = await page.evaluate((grid) => document.querySelector(`${grid} .mg-cell-edit`)?.dataset.label ?? null, grid);
  await page.keyboard.press('Escape');
  await page.locator(grid).focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${grid} .mg-cell-edit input, ${grid} .mg-cell-edit textarea`, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Weld seams on both sills');
  await page.keyboard.press('Enter');
  await page.waitForFunction((grid) => [...document.querySelectorAll(`${grid} [role="gridcell"]`)].some((one) => one.textContent === 'Weld seams on both sills'), grid, { timeout: 3000 }).catch(() => {});
  const kept = await page.evaluate((grid) => [...document.querySelectorAll(`${grid} [role="gridcell"]`)].some((one) => one.textContent === 'Weld seams on both sills'), grid);
  said(chosen.label === 'Station' && chosen.row === 'Weld seams on the sills' && chosen.inSight && editing === 'Station' && kept, `the keys still move along the cards and their lines (${chosen.row}: ${chosen.label}), Enter edits a line in place (${editing}), and a title written is kept`);
  await page.evaluate((grid) => (document.querySelector(grid).style.width = ''), grid);

  // The Orders as cards: 2,400 rows, still windowed.
  await page.click('[data-group="main"] [role="tab"]:has-text("Orders")');
  const orders = '.mg-view:not([hidden]) .mg-table[aria-label="Orders"]';
  await page.waitForSelector(`${orders} .mg-row`);
  await page.evaluate((orders) => (document.querySelector(orders).style.width = '420px'), orders);
  await page.waitForSelector(`${orders}[data-cards]`, { timeout: 3000 }).catch(() => {});
  await page.locator(orders).focus();
  await page.keyboard.press('End');
  await page.waitForFunction((orders) => [...document.querySelectorAll(`${orders} .mg-row`)].some((one) => one.textContent.includes('SO-54399')), orders, { timeout: 3000 }).catch(() => {});
  const windowed = await page.evaluate((orders) => {
    const table = document.querySelector(orders);
    const last = [...table.querySelectorAll('.mg-row')].find((one) => one.textContent.includes('SO-54399'));
    const room = table.getBoundingClientRect();
    const box = last?.getBoundingClientRect();
    return { drawn: table.querySelectorAll('.mg-row').length, last: Boolean(last), inSight: Boolean(box) && box.top >= room.top - 0.5 && box.bottom <= room.bottom + 0.5, tall: Math.round(table.scrollHeight) };
  }, orders);
  said(windowed.drawn < 60 && windowed.last && windowed.inSight && windowed.tall > 2400 * 100, `2,400 orders as cards still windowed: ${windowed.drawn} drawn, the end reached by the keys and in sight (${windowed.tall} px in all)`);
  await page.evaluate((orders) => (document.querySelector(orders).style.width = ''), orders);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('cards'));
