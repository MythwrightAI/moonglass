// A press ends on what it began on (moonglass-168), though the lines under it are drawn anew between the button going down
// and coming up. A menu is asked for again by its app while one of its lines is pressed, with a line more below it, above
// it, and with the same: opened at a point and from a button, the line pressed runs, once, and no other; the line lit stays
// the one it was. So does a line of any list whose lines have keys of their own, as a button moved on by what came above
// it. A press carried to another line, one let go after its line is gone, and one over which something opened, run nothing.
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
  said(one === 'two' && under === '', `so does any button moved on by what came above it (${one || 'nothing'}); one that something opened over runs nothing (${under || 'nothing'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('pressed'));
