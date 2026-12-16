// A settings page as Mythwright's System draws it (gap 155), on the demo's System in its grid iron look: the page's title
// at 20 px over a list 200 px wide and the chosen section 24 px beside it; a line 4 by 8 px in and 28.8 px tall with its
// 14 px glyph, the chosen one bold on the raised grey; a group's heading at 11.5 px, 14 px under the group before it; the
// section boxed, its title at 15 px in the box's head 14 px in, its action at the right; ↓ and Home along the list, each
// at its own address, and the action pressed; in a short window the lines keep their height and the list scrolls. Its
// shot `system-page`.
//
//   node test/system.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('system', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .mg-settings-page[data-look="page"]';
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
  await palette('Open view: System');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-dialog-section`);
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash));

  const read = () =>
    page.evaluate((body) => {
      const root = document.querySelector(body);
      const box = (one) => {
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, background: s.backgroundColor, padding: s.padding, text: one.textContent };
      };
      const items = [...root.querySelectorAll('.mg-dialog-section')];
      const chosen = root.querySelector('.mg-dialog-section[aria-selected="true"]');
      const headings = [...root.querySelectorAll('.mg-settings-heading')];
      const second = headings[1];
      let before = second?.previousElementSibling;
      return {
        page: box(root),
        pagetitle: box(root.querySelector('.mg-settings-pagetitle')),
        list: box(root.querySelector('.mg-settings-list')),
        item: box(items.find((one) => one !== chosen)),
        chosen: box(chosen),
        glyph: box(root.querySelector('.mg-settings-glyph')),
        mark: box(root.querySelector('.mg-section-mark')),
        heading: box(headings[0]),
        groupGap: second && before ? second.getBoundingClientRect().top - before.getBoundingClientRect().bottom : null,
        firstItemTop: items[0].getBoundingClientRect().top,
        boxed: box(root.querySelector('.mg-settings-box')),
        title: box(root.querySelector('.mg-settings-title')),
        action: box(root.querySelector('.mg-settings-action')),
      };
    }, body);

  let at = await read();
  said(at.pagetitle.size === '20px' && at.pagetitle.weight === '650' && at.pagetitle.text === 'System' && near(at.pagetitle.top - at.page.top, 14), `the page's title is ${at.pagetitle.text} at ${at.pagetitle.size} and ${at.pagetitle.weight}, 14 px down`);
  said(near(at.list.width, 200) && near(at.heading.top - at.list.top, 4, 0.5), `the list is ${at.list.width} px wide, 4 px over its first heading`);
  said(near(at.item.height, 28.85, 0.1) && at.item.padding === '4px 8px' && at.item.size === '13px' && at.item.weight === '400' && near(at.item.left - at.list.left, 12), `a line is ${at.item.height.toFixed(2)} px tall, ${at.item.padding} in at ${at.item.size}, 12 px in from the list's left`);
  said(at.chosen.weight === '600' && near(at.mark.height, at.chosen.height, 0.5) && near(at.mark.top, at.chosen.top, 0.5), `the chosen one is bold (${at.chosen.weight}) with the raised grey under it (${at.mark.background})`);
  said(near(at.glyph.width, 14) && at.heading.size === '11.5px' && near(at.groupGap, 14, 0.5), `each line's glyph is ${at.glyph.width} px; a heading at ${at.heading.size}, ${at.groupGap?.toFixed(1)} px under the group before it`);
  said(at.title.size === '15px' && at.title.line === '21.75px' && near(at.title.left, at.boxed.left + 15, 0.5) && near(at.boxed.left - at.list.right, 44, 0.5) && near(at.boxed.top - at.pagetitle.bottom, 14, 0.5), `the section is boxed ${(at.boxed.left - at.list.right).toFixed(1)} px beside the list, its title at ${at.title.size} on ${at.title.line}, ${(at.title.left - at.boxed.left).toFixed(1)} px in`);
  said(near(at.title.top - at.boxed.top, 11, 0.5) && at.action === null, `a section with no action has its title ${(at.title.top - at.boxed.top).toFixed(1)} px under the box's top`);

  await page.mouse.move(1590, 990);
  await pictures.look(page, 'system-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.focus(`${body} .mg-dialog-section[aria-selected="true"]`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((body) => document.querySelector(`${body} .mg-settings-title`)?.textContent === 'Keyboard shortcuts', body, { timeout: 5000 });
  const keysAt = await hash();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((body) => document.querySelector(`${body} .mg-settings-title`)?.textContent === 'Tour', body, { timeout: 5000 });
  at = await read();
  said(keysAt === '#/system/keys' && (await hash()) === '#/system/tour', `↓ goes along the list, each at its own address (${keysAt}, then ${await hash()})`);
  said(at.action && near(at.action.height, 28, 0.5) && near(at.title.top - at.boxed.top, 1 + 10 + (28 - 21.75) / 2, 0.5) && near(at.boxed.right - at.action.right, 15, 0.5), `a section's action stands at the right of its title, ${at.action?.height} px tall, the title ${(at.title.top - at.boxed.top).toFixed(1)} px under the box's top`);
  await page.click(`${body} .mg-settings-action`);
  await page.waitForSelector('.mg-toast:has-text("The tour begins")');
  said(true, 'the action is pressed');
  await page.focus(`${body} .mg-dialog-section[aria-selected="true"]`);
  await page.keyboard.press('Home');
  await page.waitForFunction((body) => document.querySelector(`${body} .mg-settings-title`)?.textContent === 'Settings', body, { timeout: 5000 });
  said((await hash()) === '#/system', `Home goes back to the first, at the page's address (${await hash()})`);

  // In a window too short for the list, every line keeps its height and the list scrolls (gap 307).
  await page.setViewportSize({ width: 1600, height: 520 });
  const short = await page.evaluate(async (body) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const list = document.querySelector(`${body} .mg-settings-list`);
    return { lines: [...list.querySelectorAll('.mg-dialog-section')].map((one) => one.getBoundingClientRect().height), room: list.clientHeight, holds: list.scrollHeight };
  }, body);
  said(short.lines.every((one) => near(one, 28.85, 0.1)) && short.holds > short.room, `in a window 520 px tall each line is still 28.85 px (${short.lines.map((one) => one.toFixed(2)).join(', ')}) and the list scrolls (${short.holds} px in ${short.room})`);
  await page.setViewportSize({ width: 1600, height: 1000 });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('system'));
