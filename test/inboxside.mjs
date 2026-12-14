// The inbox and Saved as Mythwright's side panel draws them (gaps 154 and 174), on the demo's Side inbox in its grid iron
// look: the panel's name at 14 px and 700, what waits said at 12 px with Mark all as read 26 px tall; a line 7 px over
// and under and 16 px in, its sender at 12.5 px on 18.125 (700 unread, 500 read) and when at 11.5 px faint on its first
// row, its words at 12.5 px on 1.35 on two lines at most under them, the unread dot at its left; Saved under its way
// back, each line where it was said under its words; Mark all as read, the keys along the lines and Enter, the way
// back pressed. Its shot `inbox-side`.
//
//   node test/inboxside.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('inboxside', said);
const browser = await launch();
const inbox = '.mg-view:not([hidden]) [data-demo-inbox]';
const saved = '.mg-view:not([hidden]) [data-demo-saved]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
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
  await palette('Open view: Side inbox');
  await page.waitForSelector(`${saved} .mg-inbox-line`);

  const read = (root) =>
    page.evaluate((root) => {
      const box = (one) => {
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, background: s.backgroundColor, radius: s.borderTopLeftRadius, padding: s.padding, text: one.textContent, disabled: one.disabled };
      };
      const ink = (name) => {
        const probe = document.createElement('span');
        probe.style.color = `var(${name})`;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const el = document.querySelector(root);
      const lines = [...el.querySelectorAll('.mg-inbox-line')];
      return {
        faint: ink('--mg-faint'),
        text: ink('--mg-text'),
        list: box(el.querySelector('.mg-inbox-lines')),
        name: box(el.querySelector('.mg-inbox-top')),
        back: box(el.querySelector('.mg-inbox-back')),
        said: box(el.querySelector('.mg-inbox-head-said')),
        all: box(el.querySelector('.mg-inbox-all')),
        lines: lines.map((one) => ({
          box: box(one),
          title: box(one.querySelector('.mg-inbox-title')),
          words: box(one.querySelector('.mg-inbox-said')),
          when: box(one.querySelector('.mg-inbox-meta > span:last-child')),
          where: box(one.querySelector('.mg-inbox-where')),
          dot: box(one.querySelector('.mg-inbox-dot')),
        })),
      };
    }, root);

  let at = await read(inbox);
  const [long, , short] = at.lines;
  said(at.name.size === '14px' && at.name.weight === '700' && /Inbox/.test(at.name.text) && at.said.size === '12px' && at.said.text === '2 unread' && near(at.all.height, 26) && at.all.size === '12px', `the panel's name at ${at.name.size} and ${at.name.weight}, what waits said at ${at.said.size} (${at.said.text}) with ${at.all.text} ${at.all.height} px tall`);
  said(long.title.size === '12.5px' && long.title.line === '18.125px' && long.title.weight === '700' && short.title.weight === '500', `a line's sender at ${long.title.size} on ${long.title.line}, ${long.title.weight} unread and ${short.title.weight} read`);
  said(long.words.size === '12.5px' && long.words.line === '16.875px' && near(long.words.height, 33.75, 0.2) && near(long.box.height, 66.875, 0.2), `its words at ${long.words.size} on ${long.words.line}, two lines at most, the line ${long.box.height.toFixed(2)} px tall`);
  said(long.when.size === '11.5px' && long.when.line === '16.675px' && long.when.colour === at.faint && near(long.when.right, long.box.right - 4, 0.5), `when at ${long.when.size} on ${long.when.line} in the faint ink at the row's end`);
  said(long.box.padding === "7px 4px 7px 16px" && near(long.box.left - at.list.left, 6) && near(long.dot.left - long.box.left, 6) && near(long.dot.top - long.box.top, 13) && long.dot.radius === '50%' && long.dot.background === at.text && near(short.box.height, 50, 0.2), `a line is ${long.box.padding} in, 6 px in from the list, its unread dot 6 by 13 px in`);

  at = await read(saved);
  const one = at.lines[0];
  said(at.back && /Saved/.test(at.name.text) && at.name.size === '14px', `Saved stands under its way back (${at.back?.text.trim()}) at ${at.name.size}`);
  said(one.where.size === '11.5px' && one.where.line === '16.675px' && one.where.colour === at.faint && near(at.lines[1].box.height, 67.675, 0.2), `a saved line says where it was said at ${one.where.size} on ${one.where.line}, faint; the line ${at.lines[1].box.height.toFixed(2)} px tall`);

  await page.mouse.move(1590, 990);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'inbox-side', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.click(`${inbox} .mg-inbox-all`);
  await page.waitForFunction((inbox) => document.querySelector(`${inbox} .mg-inbox-head-said`)?.textContent === 'All read', inbox, { timeout: 5000 });
  at = await read(inbox);
  said(at.all.disabled && at.lines.every((one) => one.title.weight === '500'), 'Mark all as read reads every line and is then not to be pressed');
  await page.focus(`${inbox} .mg-inbox-line[tabindex="0"]`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-toast:has-text("Ana: opened")');
  said(true, '↓ and Enter open the next line');
  await page.click(`${saved} .mg-inbox-back`);
  await page.waitForSelector('.mg-toast:has-text("Back to the inbox")');
  said(true, "Saved's way back is pressed");
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('inboxside'));
