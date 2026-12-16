// A press ends on what it began on (moonglass-168), though the lines under it are drawn anew between the button going down
// and coming up. A menu is asked for again by its app while one of its lines is pressed, with a line more below it, above
// it, and with the same: opened at a point and from a button, the line pressed runs, once, and no other; the line lit stays
// the one it was. So does a line of any list whose lines have keys of their own, as a button moved on by what came above
// it, and a row of a table, cards or a calendar given a `rowKey`. A press carried to another line, one let go after its line
// is gone, and one over which something opened, run nothing.
//
//   node test/pressed.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    const { menus } = window.moonglassDemo.app;
    menus.add({ id: 'check.lines', title: 'Lines', items: () => window.lines.map((id) => ({ id, label: `Line ${id}`, run: () => window.ran.push(id) })) });
    window.ask = (from) => menus.show('check.lines', { x: 420, y: 300 }, null, false, from ? { from: document.querySelector('.mg-search') } : {});
  });
  const opened = () => page.waitForSelector('.mg-menu-layer:not([data-presence="leaving"]) .mg-menu-item');
  const shut = () => page.waitForFunction(() => !document.querySelector('.mg-menu-layer:not([data-presence="leaving"])'));
  const open = async (from) => {
    await page.evaluate((from) => ((window.ran = []), (window.lines = ['a', 'b', 'c']), window.ask(from)), from);
    await opened();
    await viewOpened(page);
    // It pops in: a line is where it will be pressed only once it has.
    await page.evaluate(() => Promise.all(document.querySelector('.mg-menu-layer').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {}))));
  };
  const on = async (words) => {
    const box = await page.locator(`.mg-menu-layer:not([data-presence="leaving"]) .mg-menu-item:has-text("${words}")`).boundingBox();
    await page.mouse.move(box.x + 24, box.y + box.height / 2);
  };
  // Asked for again as an app does when what the menu holds has come: with no word of what opened it, which is kept.
  const anew = async (lines) => {
    await page.evaluate((lines) => ((window.lines = lines), window.ask(false)), lines);
    await viewOpened(page);
  };
  const ran = () => page.evaluate(() => window.ran.join());

  const lost = [];
  for (const from of [false, true]) {
    for (const [what, lines] of [['a line more below', ['a', 'b', 'c', 'd']], ['a line more above', ['n', 'a', 'b', 'c']], ['two more above', ['m', 'n', 'a', 'b', 'c']], ['one gone above', ['b', 'c']], ['the same lines', ['a', 'b', 'c']]]) {
      await open(from);
      await on('Line b');
      await page.mouse.down();
      await anew(lines);
      await page.mouse.up();
      await viewOpened(page);
      const did = await ran();
      const still = await page.evaluate(() => window.moonglassDemo.app.menus.open !== null);
      if (did !== 'b' || still) lost.push(`${from ? 'from a button' : 'at a point'}, ${what}: ran ${did || 'nothing'}${still ? ', and it stays open' : ''}`);
      await page.evaluate(() => window.moonglassDemo.app.menus.hide());
      await shut();
    }
  }
  said(lost.length === 0, `a line pressed as its menu is drawn anew runs, once, and the menu closes (${lost.join('; ') || 'at a point and from a button, five ways each'})`);

  // The line lit is the one it was, by the keys too.
  await open(false);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await anew(['n', 'a', 'b', 'c']);
  const lit = await page.locator('.mg-menu-item[data-current]').allInnerTexts();
  await page.keyboard.press('Enter');
  said(lit.length === 1 && /Line b/.test(lit[0]) && (await ran()) === 'b', `the line lit stays lit with another above it, and Enter runs it (${lit.join()})`);
  await shut();

  // What runs nothing.
  await open(false);
  await on('Line b');
  await page.mouse.down();
  await on('Line c');
  await page.mouse.up();
  const carried = await ran();
  await on('Line b');
  await page.mouse.down();
  await anew(['a', 'c']);
  await page.mouse.up();
  const gone = await ran();
  said(carried === '' && gone === '', `a press carried to another line, and one whose line is gone, run nothing (${carried || 'nothing'}; ${gone || 'nothing'})`);
  await page.evaluate(() => window.moonglassDemo.app.menus.hide());
  await shut();

  // Any button moved on by what came above it.
  const moved = await page.evaluate(() => {
    const list = document.createElement('div');
    list.id = 'check-list';
    list.style.cssText = 'position:fixed;left:500px;top:200px;z-index:9999;display:grid';
    for (const id of ['one', 'two']) {
      const line = document.createElement('button');
      line.textContent = id;
      line.style.height = '30px';
      line.onclick = () => (window.lines = `${window.lines} ${id}`);
      list.append(line);
    }
    document.body.append(list);
    window.lines = '';
    const box = list.lastChild.getBoundingClientRect();
    return { x: box.x + 10, y: box.y + 15 };
  });
  await page.mouse.move(moved.x, moved.y);
  await page.mouse.down();
  await page.evaluate(() => document.querySelector('#check-list').prepend(Object.assign(document.createElement('button'), { textContent: 'new', style: 'height:60px', onclick: () => (window.lines = `${window.lines} new`) })));
  await page.mouse.up();
  const one = (await page.evaluate(() => window.lines)).trim();
  // Something opened over it as it was pressed: it has not moved, and the press is not its.
  await page.evaluate(() => (window.lines = ''));
  const now = await page.locator('#check-list button:has-text("two")').boundingBox();
  await page.mouse.move(now.x + 10, now.y + 10);
  await page.mouse.down();
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('div'), { id: 'check-over', style: 'position:fixed;inset:0;z-index:10000' })));
  await page.mouse.up();
  const under = (await page.evaluate(() => window.lines)).trim();
  await page.evaluate(() => (document.querySelector('#check-over').remove(), document.querySelector('#check-list').remove()));
  said(one === 'two' && under === '', `so does any button moved on by what came above it (${one || 'nothing'}); one that something opened over runs nothing (${under || 'nothing'})`);
  // The kit's own rows, known by a key: a table's, cards side by side and one a line, a month's and a week's. Another row
  // comes above the one pressed; the one pressed is the one opened. And a table given no key has nothing to go by.
  const missed = [];
  for (const kind of ['table', 'cards', 'list', 'month', 'week']) {
    const at = await page.evaluate((kind) => {
      const { preact, jsx, kit } = window.moonglassParts;
      document.querySelector('#check-rows')?.remove();
      const box = Object.assign(document.createElement('div'), { id: 'check-rows' });
      box.style.cssText = 'position:fixed;left:300px;top:120px;width:640px;height:520px;z-index:9998;background:#222;overflow:auto';
      document.body.append(box);
      window.opened = [];
      const row = (id) => ({ id, name: `Row ${id}`, day: '2026-12-15', when: '2026-12-15 09:00' });
      const name = { id: 'name', name: 'Name' };
      const open = (one) => window.opened.push(one.id);
      const rowKey = (one) => one.id;
      window.rows = (ids) => {
        const rows = ids.map(row);
        const shown = rows.map((row, index) => ({ row, index }));
        const props = {
          table: [kit.TableView, { label: 'Rows', rowKey, source: { fields: [name], count: () => rows.length, read: (from, to) => rows.slice(from, to) }, onChoose: (index) => open(rows[index]) }],
          cards: [kit.Cards, { label: 'Cards', rowKey, shown, fields: [name], title: name, onOpen: open, cover: () => ({ edge: 'none', body: 'a picture' }) }],
          list: [kit.Cards, { label: 'List', rowKey, shown, fields: [name], title: name, list: true, picked: { rows: new Set(), last: null }, onPick: (next) => next.rows.forEach((index) => open(rows[index])) }],
          month: [kit.CalendarView, { label: 'Month', rowKey, shown, date: { id: 'day', name: 'Day', kind: 'date' }, title: name, today: '2026-12-15', onOpen: open }],
          week: [kit.CalendarView, { label: 'Week', rowKey, shown, span: 'week', date: { id: 'day', name: 'Day', kind: 'date' }, title: name, today: '2026-12-15', onOpen: open }],
        }[kind];
        preact.render(jsx.jsx(props[0], props[1]), box);
      };
      window.rows(['a', 'b']);
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const says = (one) => one.textContent.includes('Row b');
        const line = { table: '.mg-row', cards: '.mg-card', list: '.mg-card', month: '.mg-month-chip', week: '.mg-week-row' }[kind];
        const found = [...box.querySelectorAll(line)].find(says);
        const press = (kind === 'cards' ? found.querySelector('.mg-card-cover') : kind === 'list' ? found.querySelector('.mg-pick') : kind === 'table' ? found.querySelector('.mg-cell:not(.mg-frozen)') : found).getBoundingClientRect();
        done({ x: press.x + Math.min(20, press.width / 2), y: press.y + press.height / 2 });
      })));
    }, kind);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.evaluate(() => window.rows(['n', 'a', 'b']));
    await viewOpened(page);
    await page.mouse.up();
    await viewOpened(page);
    const got = await page.evaluate(() => window.opened.join());
    if (got !== 'b') missed.push(`${kind}: ${got || 'nothing'}`);
  }
  await page.evaluate(() => document.querySelector('#check-rows').remove());
  said(missed.length === 0, `a row pressed as another comes above it is the one opened (${missed.join('; ') || 'a table, cards, a list, a month, a week'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('pressed'));
