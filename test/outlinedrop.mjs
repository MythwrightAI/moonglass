// A line dragged in a side panel lands where it is aimed, scrolled or not (moonglass-371), on a page of its own: the tree
// itself scrolling, the whole outline scrolling, a box of the app's, lines of different heights, a wheel turned while a
// line is held, several carried, and a head that stays. Each drag says what the mark showed just before letting go and
// what the source was told. It needs `./build` (for the kit's sheets) and no server.
//
//   node test/outlinedrop.mjs

import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html data-theme="grid-iron"><body><div id="root"></div></body></html>');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/outlinedropcase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  // Put before any the panel puts, so that one scroll can be kept from it.
  await page.evaluate(() => window.addEventListener('scroll', (event) => window.mute && event.stopImmediatePropagation(), true));

  const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const show = async (options) => {
    await page.mouse.move(800, 600);
    await page.evaluate((options) => window.show(options), options);
    await page.waitForSelector('.mg-outline-line');
    await settle();
  };
  /** Scrolls the box that scrolls, whichever it is, by `by` pixels. */
  const scroll = async (by) => {
    await page.evaluate((by) => {
      const box = ['.mg-outline-tree', '.mg-outline', '.room'].map((one) => document.querySelector(one)).find((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight);
      box.scrollTop = by;
    }, by);
    await settle();
  };
  const boxOf = (id) => page.locator(`.mg-outline-line[data-line="${id}"]`).boundingBox();
  const marks = () => page.evaluate(() => [...document.querySelectorAll('.mg-outline-line[data-drop]')].map((one) => `${one.dataset.line} ${one.dataset.drop}`).join(', '));
  /** The line drawn at a point, as a person sees it. */
  const under = (x, y) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.mg-outline-line')?.dataset.line ?? null, [x, y]);
  const hold = async (id) => {
    const from = await boxOf(id);
    await page.mouse.move(from.x + 60, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + from.height / 2 + 9, { steps: 3 });
    await page.waitForSelector('.mg-outline-ghost');
  };
  const DOWN = { before: 0.15, inside: 0.5, after: 0.85 };
  const aim = async (line, where) => {
    const to = await boxOf(line);
    await page.mouse.move(to.x + 90, to.y + to.height * DOWN[where], { steps: 4 });
    await settle();
  };
  /** Lets go and says whether the mark, just before, and what the source was told are those of `line` and `where`. */
  const release = async (what, ids, line, where) => {
    const marked = await marks();
    await page.mouse.up();
    await settle();
    const [told, wanted] = await page.evaluate(([ids, line, where]) => [window.told.splice(0), window.placed(ids, line, where)], [ids, line, where]);
    const right = marked === `${line} ${where}` && told.length === 1 && JSON.stringify(told[0]) === JSON.stringify(wanted);
    said(right, `${what}: aimed ${line} ${where}; marked ${marked || 'nothing'}; told ${told.length === 1 ? `${told[0].parent ?? 'top'} at ${told[0].index}` : `${told.length} times`}${right ? '' : ` (wanted ${wanted.parent ?? 'top'} at ${wanted.index})`}`);
  };
  const drag = async (what, from, line, where) => {
    await hold(from);
    await aim(line, where);
    await release(what, [from], line, where);
  };

  // The tree itself scrolls, eight lines and more scrolled away, the head staying.
  await show({ sheet: 'tree' });
  await scroll(224);
  for (const where of ['before', 'inside', 'after']) await drag('the tree scrolled', 'l12', 'l18', where);

  // The whole outline scrolls, as the kit comes.
  await show({ sheet: 'outline' });
  await scroll(300);
  await drag('the outline scrolled', 'l14', 'l20', 'inside');

  // A box of the app's scrolls.
  await show({ sheet: 'app' });
  await scroll(300);
  await drag('a box of the app’s scrolled', 'l14', 'l20', 'before');

  // Heads of groups, small lines and lines of two rows, at the top and scrolled.
  await show({ sheet: 'outline', lines: 'mixed' });
  for (const where of ['before', 'inside', 'after']) await drag('group heads, small lines and two rows', 'l1', 'l7', where);
  await show({ sheet: 'tree', lines: 'mixed' });
  await scroll(400);
  const tall = await page.evaluate(() => {
    const room = document.querySelector('.mg-outline-tree').getBoundingClientRect();
    return [...document.querySelectorAll('.mg-outline-line:not(.mg-outline-line-section)')].filter((one) => one.getBoundingClientRect().top > room.top && one.getBoundingClientRect().bottom < room.bottom).map((one) => one.dataset.line);
  });
  await drag('the same, scrolled', tall[0], tall[4], 'inside');

  // A wheel turned while a line is held and the pointer still.
  await show({ sheet: 'tree' });
  await scroll(112);
  await hold('l7');
  await aim('l10', 'inside');
  const at = await boxOf('l10');
  const point = [at.x + 90, at.y + at.height / 2];
  await page.mouse.wheel(0, 140);
  await page.waitForFunction(() => document.querySelector('.mg-outline-tree').scrollTop === 252);
  await settle();
  const now = await under(...point);
  const followed = await marks();
  said(now === 'l15' && followed === 'l15 inside', `a wheel turned while holding: ${now} is now under the pointer and the mark is ${followed}`);
  await release('let go after the wheel', ['l7'], now, 'inside');

  // Scrolled and let go before the panel has heard of the scrolling.
  await show({ sheet: 'tree' });
  await hold('l3');
  await aim('l8', 'inside');
  const still = await boxOf('l8');
  await page.evaluate(() => {
    window.mute = true;
    document.querySelector('.mg-outline-tree').scrollTop = 140;
  });
  await settle();
  await page.mouse.up();
  await settle();
  const last = await under(still.x + 90, still.y + still.height / 2);
  await page.evaluate(() => (window.mute = false));
  const [late, wanted] = await page.evaluate(([line]) => [window.told.splice(0), window.placed(['l3'], line, 'inside')], [last]);
  said(last === 'l13' && JSON.stringify(late) === JSON.stringify([wanted]), `the landing is worked out again as it is let go: ${last} under the pointer, told ${late.map((one) => `${one.parent ?? 'top'} at ${one.index}`).join(', ') || 'nothing'}`);

  // Over the head that stays and under the box: the nearest line in sight, never one scrolled away behind.
  for (const sheet of ['tree', 'sticky']) {
    await show({ sheet });
    await scroll(280);
    const edges = await page.evaluate((sheet) => {
      const tree = document.querySelector('.mg-outline-tree').getBoundingClientRect();
      const room = document.querySelector(sheet === 'tree' ? '.mg-outline-tree' : '.mg-outline').getBoundingClientRect();
      const head = document.querySelector('.mg-outline-head').getBoundingClientRect();
      return { head: { x: head.x + 90, y: head.y + 6 }, top: sheet === 'tree' ? tree.top : head.bottom, bottom: room.bottom };
    }, sheet);
    const first = await under(edges.head.x, edges.top + 1);
    const lastSeen = await under(edges.head.x, edges.bottom - 1);
    await hold('l16');
    await page.mouse.move(edges.head.x, edges.head.y, { steps: 4 });
    await settle();
    const over = await marks();
    said(over.startsWith(`${first} `), `${sheet === 'tree' ? 'over the head that stays' : 'over a head that sticks in the box'}: the first line in sight is ${first}, the mark is ${over || 'nothing'}`);
    await page.mouse.move(edges.head.x, edges.bottom + 60, { steps: 4 });
    await settle();
    const below = await marks();
    said(below.startsWith(`${lastSeen} `), `under the box: the last line in sight is ${lastSeen}, the mark is ${below || 'nothing'}`);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  }

  // Past the last line of a short list is after the last.
  await show({ sheet: 'outline', count: 5 });
  await hold('l2');
  const foot = await boxOf('l5');
  await page.mouse.move(foot.x + 90, foot.y + foot.height + 90, { steps: 4 });
  await settle();
  await release('past the last line of a short list', ['l2'], 'l5', 'after');

  // Several lines carried in a scrolled tree.
  await show({ sheet: 'tree', several: true });
  await scroll(224);
  await page.click('.mg-outline-line[data-line="l11"]');
  await page.click('.mg-outline-line[data-line="l12"]', { modifiers: ['Control'] });
  await hold('l11');
  await aim('l17', 'after');
  await release('several carried, scrolled', ['l11', 'l12'], 'l17', 'after');

  // Thousands of lines: a move reads a few of their boxes.
  await show({ sheet: 'tree', count: 3000 });
  await scroll(28 * 1500);
  await hold('l1502');
  await page.evaluate(() => {
    const real = Element.prototype.getBoundingClientRect;
    window.read = 0;
    Element.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('mg-outline-line')) window.read += 1;
      return real.call(this);
    };
    window.unread = () => (Element.prototype.getBoundingClientRect = real);
  });
  const there = await page.evaluate(() => {
    const box = document.querySelector('.mg-outline-tree').getBoundingClientRect();
    return { x: box.x + 90, y: box.y + 180 };
  });
  await page.mouse.move(there.x, there.y);
  await settle();
  const read = await page.evaluate(() => (window.unread(), window.read));
  said(read > 0 && read <= 16, `one move over 3000 lines reads ${read} of their boxes`);
  await page.mouse.up();

  // Sorts put in order while their popover scrolls under the pointer.
  await page.mouse.move(800, 600);
  await page.evaluate(() => window.sorts());
  await settle();
  const handle = await page.locator('.mg-sort-handle').first().boundingBox();
  const second = await page.locator('.mg-sort-line').nth(1).boundingBox();
  const pitch = second.y - (await page.locator('.mg-sort-line').first().boundingBox()).y;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + 4, second.y + second.height * 0.75, { steps: 4 });
  await page.mouse.wheel(0, 2 * pitch);
  await page.waitForFunction((by) => Math.abs(document.querySelector('.room').scrollTop - by) < 2, 2 * pitch);
  await settle();
  await page.mouse.up();
  await settle();
  const sorted = await page.evaluate(() => window.told.splice(0));
  said(sorted.length === 1 && sorted[0].join() === 'f2,f3,f4,f1,f5,f6,f7,f8', `a sort held while its popover scrolls two lines goes two further, fourth (${sorted[0]?.join() ?? 'nothing told'})`);

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('outlinedrop'));
