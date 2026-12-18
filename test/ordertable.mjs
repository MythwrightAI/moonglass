// The Order table in grid iron: a table as the classic client draws it (moonglass-209), measured on its picture. The title 420 px
// and the rest 130, a title too long for its column ending in three dots at any width; totals in the words' letters from the
// left, their head with them; a stage a tag 21 px tall at 12.5 px, 7 px in, in the tones the classic has; one line and no
// second beside it between two heads, their names in the dim ink; the foot in the faint ink. A stage chosen from a list of tags
// by a press and by the keys, Esc leaving it; the same tag in the row opened. A column's menu with Insert left and Insert right,
// each putting the new column where it says. The shots `order-table`, `order-tags` and `order-insert`.
//
//   node test/ordertable.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('ordertable', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-ordertable';
const table = `${view} .mg-table`;
const list = '.mg-popup:not([data-presence="leaving"]) .mg-tagselect-list';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const cell = (row, column) => `${table} .mg-row[aria-rowindex="${row + 2}"] [role="gridcell"]:nth-child(${column + 1})`;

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
  await page.waitForSelector(`${table} .mg-row`);
  await page.mouse.move(1490, 890);

  const laid = await page.evaluate((table) => {
    const root = document.querySelector(table);
    const ink = (colour) => { const probe = document.createElement('span'); probe.style.color = colour; root.append(probe); const out = getComputedStyle(probe).color; probe.remove(); return out; };
    const heads = [...root.querySelectorAll('.mg-table-head [role="columnheader"]')];
    const rows = [...root.querySelectorAll('.mg-row')];
    const cells = (row) => [...row.querySelectorAll('[role="gridcell"]')];
    const title = cells(rows[0])[0].querySelector('.mg-cell-words');
    const total = cells(rows[0])[3];
    const words = total.querySelector('.mg-cell-words');
    const tags = rows.map((row) => cells(row)[1].querySelector('.mg-choice-tag'));
    const tag = tags[0].getBoundingClientRect();
    const edge = getComputedStyle(heads[0].querySelector('.mg-col-edge'), '::after').backgroundColor;
    return {
      dim: ink('var(--mg-dim)'), faint: ink('var(--mg-faint)'),
      widths: heads.map((one) => one.getBoundingClientRect().width),
      cut: [title.scrollWidth > title.clientWidth, getComputedStyle(title).textOverflow, title.getBoundingClientRect().right <= cells(rows[0])[0].getBoundingClientRect().right],
      figure: [getComputedStyle(total).fontFamily === getComputedStyle(cells(rows[0])[2]).fontFamily, getComputedStyle(total).fontSize === getComputedStyle(cells(rows[0])[2]).fontSize, words.getBoundingClientRect().left - total.getBoundingClientRect().left],
      head: heads[3].querySelector('.mg-head-icon').getBoundingClientRect().left - heads[3].getBoundingClientRect().left,
      tag: [tag.height, getComputedStyle(tags[0]).fontSize, tag.left - cells(rows[0])[1].getBoundingClientRect().left, tag.top + tag.height / 2 - (rows[0].getBoundingClientRect().top + 16.5)],
      tones: tags.map((one) => `${one.textContent} ${one.dataset.tone}`).join(', '),
      names: getComputedStyle(heads[0].querySelector('.mg-head-name')).color,
      edge,
      foot: [getComputedStyle(root.querySelector('.mg-table-foot-add')).color, getComputedStyle(root.querySelector('.mg-table-foot-count')).color, getComputedStyle(root.querySelector('.mg-table-foot-count')).fontSize],
    };
  }, table);
  said(near(laid.widths[0], 420) && laid.widths.slice(1, 4).every((one) => near(one, 130)), `the title ${laid.widths[0]} px wide, the rest ${laid.widths.slice(1, 4).join(', ')}`);
  said(laid.cut[0] && laid.cut[1] === 'ellipsis' && laid.cut[2], 'a title longer than its column ends in three dots inside it');
  said(laid.figure[0] && laid.figure[1] && near(laid.figure[2], 10) && near(laid.head, 10), `a total in the words' letters, ${laid.figure[2]} px in from its column's left, its head ${laid.head} px in with it`);
  said(near(laid.tag[0], 21) && laid.tag[1] === '12.5px' && near(laid.tag[2], 10) && near(laid.tag[3], 0, 1), `a stage a tag ${laid.tag[0]} px tall at ${laid.tag[1]}, ${laid.tag[2]} px in, in its row's middle`);
  said(laid.tones === 'new 7, paid 6, sent 8, returned 1, paid 6, new 7', `in the classic's tones (${laid.tones})`);
  said(laid.names === laid.dim && laid.edge === 'rgba(0, 0, 0, 0)', `the heads' names in the dim ink (${laid.names}), no second line beside the one between them (${laid.edge})`);
  said(laid.foot[0] === laid.faint && laid.foot[1] === laid.faint && laid.foot[2] === '12px', `the foot in the faint ink, the count at ${laid.foot[2]}`);
  await pictures.look(page, 'order-table', { clip: await page.locator(view).boundingBox() });

  // Narrow and wide: the edge of the title dragged to 90 px, then to 900, its words cut inside it and then whole.
  const widen = async (to) => {
    // Wider than the table's room, the edge is past it: the table is scrolled along until it is in sight, as a person does.
    await page.evaluate((table) => {
      const head = document.querySelector(`${table} [role="columnheader"]`);
      let box = head.parentElement;
      while (box && !(box.scrollWidth > box.clientWidth && /auto|scroll/.test(getComputedStyle(box).overflowX))) box = box.parentElement;
      if (box) box.scrollLeft += Math.max(0, head.getBoundingClientRect().right + 40 - box.getBoundingClientRect().right);
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, table);
    const head = await page.locator(`${table} [role="columnheader"]`).first().boundingBox();
    // A pixel inside its end: what of the edge stands past it is cut off by the cell, and a press there is the next head's.
    const from = head.x + head.width - 1;
    await page.mouse.move(from, head.y + 12);
    await page.mouse.down();
    await page.mouse.move(from + to - head.width, head.y + 12, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(([table, to]) => Math.abs(document.querySelector(`${table} [role="columnheader"]`).getBoundingClientRect().width - to) <= 2, [table, to], { timeout: 3000 });
    return page.evaluate((table) => [...document.querySelectorAll(`${table} .mg-row`)].map((row) => { const one = row.querySelector('[role="gridcell"]'); const words = one.querySelector('.mg-cell-words'); return { inside: words.getBoundingClientRect().right <= one.getBoundingClientRect().right, cut: words.scrollWidth > words.clientWidth }; }), table);
  };
  const thin = await widen(90);
  const wide = await widen(900);
  said(thin.every((one) => one.inside) && thin[0].cut && wide.every((one) => one.inside && !one.cut), 'at 90 px the titles are cut inside their column, at 900 px none is');
  await widen(420);
  await page.evaluate((table) => { for (const one of document.querySelectorAll(`${table}, ${table} *`)) one.scrollLeft = 0; }, table);

  // A stage from its list of tags, by a press, by the keys, and left as it was by Esc.
  const tagAt = () => page.evaluate((at) => document.querySelector(`${at} .mg-choice-tag`).getBoundingClientRect().left, cell(1, 1));
  const stood = await tagAt();
  await page.dblclick(cell(1, 1));
  await page.waitForSelector(`${list} [data-value="sent"] .mg-choice-tag`);
  said(near(await tagAt(), stood), `the tag stands where it stood as its list opens (${stood} px, then ${await tagAt()})`);
  const offered = await page.evaluate((list) => [...document.querySelectorAll(`${list} li`)].map((one) => one.textContent).join(), list);
  const lit = await page.evaluate((list) => document.querySelector(`${list} [data-current]`)?.dataset.value, list);
  const b = await page.locator(view).boundingBox();
  await pictures.look(page, 'order-tags', { clip: { x: b.x, y: b.y, width: Math.min(b.width, 760), height: 420 } });
  said(offered === '—,new,paid,sent,returned' && lit === 'paid', `its list is tags too, the one it has lit (${offered}; ${lit})`);
  await page.click(`${list} [data-value="sent"]`);
  await page.waitForFunction((at) => document.querySelector(at)?.textContent === 'sent', cell(1, 1), { timeout: 3000 });
  await page.waitForFunction((table) => document.activeElement?.matches(table), table, { timeout: 3000 });
  said(true, 'one pressed is written, the keyboard on the table again');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} [data-current][data-value="sent"]`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((at) => document.querySelector(at)?.textContent === 'returned', cell(1, 1), { timeout: 3000 });
  const under = await page.evaluate((table) => document.querySelector(`${table} .mg-at`)?.closest('.mg-row').getAttribute('aria-rowindex'), table);
  said(under === '4', `Enter opens it, ↓ and Enter write the next and go down (row ${under})`);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} [data-current]`);
  await page.keyboard.press('Home');
  await page.keyboard.press('Escape');
  await page.waitForFunction((table) => document.activeElement?.matches(table), table, { timeout: 3000 });
  said((await page.locator(cell(1, 1)).textContent()) === 'returned', 'Esc leaves it as it was');

  // The row opened says it in the same tag.
  await page.hover(cell(2, 0));
  await page.click(`${cell(2, 0)} .mg-cell-open`);
  await page.waitForSelector(`${view} .demo-ordertable-side .mg-tagselect .mg-choice-tag`);
  const beside = await page.evaluate(([one, two]) => [one, two].map((at) => { const tag = document.querySelector(at); return `${tag.textContent} ${tag.dataset.tone} ${getComputedStyle(tag).backgroundColor} ${tag.getBoundingClientRect().height}`; }), [`${view} .demo-ordertable-side .mg-choice-tag`, `${cell(2, 1)} .mg-choice-tag`]);
  said(beside[0] === beside[1], `the row opened has the same tag (${beside[0]})`);

  // Insert left and Insert right.
  const heads = () => page.evaluate((table) => [...document.querySelectorAll(`${table} .mg-head-name`)].map((one) => one.textContent).join(), table);
  const menu = '.mg-menu-layer[data-presence="shown"] .mg-menu[data-look="column"]';
  const insert = async (column, line, want) => {
    await page.click(`${table} [role="columnheader"][data-menu-context="${column}"]`);
    await page.waitForSelector(menu);
    const marks = await page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-menu-item`)].filter((one) => /^(Insert|Freeze|Total)/.test(one.textContent)).map((one) => Boolean(one.querySelector('.mg-menu-mark svg'))), menu);
    if (column === 'due') {
      const box = await page.locator(menu).boundingBox();
      await page.mouse.move(1490, 890);
      await pictures.look(page, 'order-insert', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });
    }
    await page.click(`${menu} .mg-menu-item:has-text("${line}")`);
    await page.waitForFunction(([table, want]) => [...document.querySelectorAll(`${table} .mg-head-name`)].map((one) => one.textContent).join() === want, [table, want], { timeout: 3000 }).catch(() => {});
    said((await heads()) === want && marks.length === 4 && marks.every(Boolean), `${line} of ${column}: ${await heads()}`);
  };
  await insert('due', 'Insert left', 'Title,Stage,Column 1,Due,Total');
  await insert('stage', 'Insert right', 'Title,Stage,Column 2,Column 1,Due,Total');
  const kept = await page.evaluate((table) => [...document.querySelectorAll(`${table} [role="columnheader"]`)].slice(0, 6).map((one) => Math.round(one.getBoundingClientRect().width)).join(), table);
  said(kept === '420,130,130,130,130,130', `each column keeps its own width (${kept})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('ordertable'));
