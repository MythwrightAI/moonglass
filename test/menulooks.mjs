// A menu's looks (decision 0135, gaps 150 and 172), on the demo's Menus in its grid iron look. A lane's menu as
// Mythwright's row menu: 320 px wide, 4 px in, a heading at 12 px on 17.4 in the dim ink and 600, lines 28 px with a
// 22 px mark's room before each, the bot's rule at 12 px on 16.2 with its face, the check at the end in the dim ink; a
// line chosen by the keys. Who takes part as its people: 280 px, a name in bold at 13 px over what they are at 12 px on
// 17.4 in the faint ink, a line 49.2 px, the app's letters on a face, a line adding somebody 7 by 10 px in, its words
// wrapping whole. A table's column menu opened by a press on its head, 252 px wide, 6 px in, lines 30 px with faint
// marks, headed by the column's mark in a 28 px square and its name in a box: renamed by typing and Enter, a name
// another column has refused in a sentence, what it is for written in the box under, Shift+Tab up into it, Esc giving
// the head the keyboard back. A page list's pencil and a bin that says why it cannot be pressed, the bar's sun and moon
// (gaps 164 and 165). Its shots `menu-row`, `menu-people` and `menu-column`, each menu alone.
//
//   node test/menulooks.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('menulooks', said);
const browser = await launch();
const open = '.mg-menu-layer:not([data-presence="leaving"]) .mg-menu';
const shown = (look) => `.mg-menu-layer[data-presence="shown"] .mg-menu[data-look="${look}"]`;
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
  await palette('Open view: Menus');
  await viewOpened(page);
  await page.waitForSelector('.demo-menulooks [data-part="parts"] [role="columnheader"]');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => document.activeElement?.blur());
  const inks = await page.evaluate(() => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const of = (ink) => ((probe.style.color = `var(${ink})`), getComputedStyle(probe).color);
    const all = { dim: of('--mg-dim'), faint: of('--mg-faint'), text: of('--mg-text') };
    const mix = (share) => ((probe.style.color = `color-mix(in srgb, var(--mg-text) ${share}%, var(--mg-dim))`), getComputedStyle(probe).color);
    Object.assign(all, { small: mix(25), strong: mix(75) });
    probe.remove();
    return all;
  });
  const measure = (sel) =>
    page.evaluate(
      ([open, sel]) => {
        const menu = document.querySelector(open);
        const one = sel ? menu?.querySelector(sel) : menu;
        if (!one) return null;
        const s = getComputedStyle(one);
        const box = one.getBoundingClientRect();
        return { size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, padding: s.paddingTop, width: box.width, height: box.height, x: box.x, y: box.y, text: one.textContent.trim() };
      },
      [open, sel],
    );
  const closed = () => page.waitForSelector(open, { state: 'detached', timeout: 5000 });
  const shot = async (name) => {
    const box = await page.locator(open).boundingBox();
    await page.mouse.move(1590, 990);
    await pictures.look(page, name, { clip: { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 } });
  };

  // A lane's menu, as Mythwright's row menu.
  await page.click('.demo-menulooks button[data-menu="demo.menus.lane"]');
  await page.waitForSelector(shown('row'));
  const menu = await measure();
  const heading = await measure('.mg-menu-heading');
  const line = await measure('.mg-menu-item:not(.is-wrapped)');
  const label = await measure('.mg-menu-item:not(.is-wrapped) .mg-menu-label');
  const rule = await measure('.mg-menu-item.is-wrapped .mg-menu-label');
  const mark = await measure('.mg-menu-item:not(.is-wrapped) .mg-menu-mark');
  const words = await measure('.mg-menu-item[role="menuitemcheckbox"] .mg-menu-label');
  const check = await measure('.mg-menu-item[aria-checked="true"] .mg-menu-check');
  said(near(menu.width, 320) && menu.padding === '4px', `a row menu ${menu.width} px wide, ${menu.padding} in`);
  said(heading.size === '12px' && heading.line === '17.4px' && heading.weight === '600' && heading.colour === inks.dim, `its heading at ${heading.size} on ${heading.line}, ${heading.weight}, in the dim ink`);
  said(near(line.height, 28) && label.size === '13px' && label.line === '18.85px', `its lines ${line.height} px, their words at ${label.size} on ${label.line}`);
  said(near(mark.width, 22) && mark.colour === inks.dim && near(words.x, label.x), `a ${mark.width} px mark before a line in the dim ink, a line with none beginning its words with the rest (${words.x} and ${label.x})`);
  said(rule.size === '12px' && rule.line === '16.2px', `the bot's rule at ${rule.size} on ${rule.line} with its face`);
  said(check && check.colour === inks.dim && check.x > words.x + 200, `the check at the end of As placed in the dim ink (${Math.round(check?.x ?? 0)} px)`);
  await shot('menu-row');
  // Opened by a press no line is lit: the first ↓ is its first line, the next Pause (moonglass-208).
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await closed();
  await page.click('.demo-menulooks button[data-menu="demo.menus.lane"]');
  await page.waitForSelector(shown('row'));
  const paused = (await measure('.mg-menu-item:not(.is-wrapped) .mg-menu-label')).text;
  said(paused === 'Go on with the rule for Ready', `a line chosen by the keys, the rule paused ("${paused}")`);
  await page.keyboard.press('Escape');
  await closed();

  // Who takes part.
  await page.click('.demo-menulooks button[data-menu="demo.menus.people"]');
  await page.waitForSelector(shown('people'));
  const people = await measure();
  const person = await measure('.mg-menu-item.has-hint');
  const name = await measure('.mg-menu-item.has-hint .mg-menu-label');
  const kind = await measure('.mg-menu-item.has-hint .mg-menu-hint');
  const faces = await page.evaluate((open) => [...document.querySelectorAll(`${open} .mg-avatar`)].map((one) => one.textContent), open);
  const add = await measure('.mg-menu-item:not(.has-hint)');
  said(near(people.width, 280), `who takes part ${people.width} px wide`);
  said(name.size === '13px' && name.weight === '700' && kind.size === '12px' && kind.line === '17.4px' && kind.colour === inks.small, `a name at ${name.size} and ${name.weight} over what they are at ${kind.size} on ${kind.line} in an ink that can be read`);
  said(near(person.height, 49.2), `a line ${person.height} px tall`);
  said(faces.join(' ') === 'AM LA LW LB', `the app's letters on the faces (${faces.join(' ')})`);
  said(near(add.height, 51.7), `the line adding somebody wrapping whole, ${add.height} px over two lines`);
  await shot('menu-people');
  await page.keyboard.press('ArrowDown');
  const lit = await measure('.mg-menu-item[data-current] .mg-menu-hint');
  said(lit?.colour === inks.strong && inks.strong !== inks.small, `what they are stronger on the lit line (${lit?.colour})`);
  await page.keyboard.press('Escape');
  await closed();

  // A column's menu, by a press on its head.
  const head = '.demo-menulooks [data-part="parts"] [role="columnheader"][data-menu-context="name"]';
  await page.click(head);
  await page.waitForSelector(shown('column'));
  const column = await measure();
  const item = await measure('.mg-menu-item');
  const itemLabel = await measure('.mg-menu-item .mg-menu-label');
  const itemMark = await measure('.mg-menu-item .mg-menu-mark');
  const square = await measure('.mg-menu-head-mark');
  const box = await measure('.mg-menu-head-name');
  const forWhat = await measure('.mg-menu-head-box');
  said(near(column.width, 252) && column.padding === '6px', `a column's menu ${column.width} px wide, ${column.padding} in, opened by a press on the head`);
  said(near(item.height, 30) && itemLabel.size === '13px' && itemMark.colour === inks.faint, `its lines ${item.height} px, their words at ${itemLabel.size}, their marks in the faint ink`);
  said(near(square.width, 28) && near(square.height, 28) && near(box.height, 28) && box.weight === '600', `headed by the column's mark in a ${square.width} px square and its name in a ${box.height} px box at ${box.weight}`);
  said(forWhat && near(forWhat.y, box.y + box.height + 4, 2), `what it is for in the box under it`);
  await shot('menu-column');
  // Shift+Tab goes up into the head's boxes, then the name is written over.
  await page.keyboard.press('Shift+Tab');
  said(await page.evaluate(() => document.activeElement?.classList.contains('mg-menu-head-box')), 'Shift+Tab from the lines goes up into the box of what it is for');
  await page.keyboard.press('Shift+Tab');
  said(await page.evaluate(() => document.activeElement?.classList.contains('mg-menu-head-name')), 'and again into the name');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Station');
  await page.keyboard.press('Enter');
  const refused = await page.waitForSelector(`${open} .mg-menu-head-refused`, { timeout: 3000 }).then((one) => one.textContent()).catch(() => '');
  said(refused.startsWith('Another column is called Station'), `a name another column has refused in a sentence ("${refused}")`);
  said(await page.evaluate((open) => document.querySelector(`${open} .mg-menu-head-name`)?.getAttribute('aria-invalid') === 'true', open), 'its box marked');
  await page.click(`${open} .mg-menu-head-name`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Piece');
  await page.keyboard.press('Enter');
  await page.waitForFunction((head) => document.querySelector(`${head} .mg-head-name`)?.textContent === 'Piece', head, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${head} .mg-head-name`).textContent()) === 'Piece', 'renamed by typing and Enter, the head saying it at once');
  said(await page.evaluate((open) => document.activeElement === document.querySelector(open), open), 'Enter in the name gives the keyboard back to the lines');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('What the drawing calls it.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await closed();
  said(await page.evaluate((head) => document.activeElement === document.querySelector(head), head), 'Esc puts it away and gives the head the keyboard back');
  await page.click(head);
  await page.waitForSelector(shown('column'));
  const kept = await page.evaluate((open) => document.querySelector(`${open} .mg-menu-head-box`)?.value, open);
  said(kept === 'What the drawing calls it.', `what it is for kept ("${kept}")`);
  await page.keyboard.press('Escape');
  await closed();
  // A page list's pencil and bin, the bin not to be pressed while one page is left, and the bar's sun then moon.
  const icons = '.demo-menulooks [data-part="icons"]';
  const drawn = await page.evaluate((icons) => [...document.querySelectorAll(`${icons} .mg-icon path`)].map((one) => one.getAttribute('d')?.slice(0, 6)), icons);
  said(drawn.length === 3 && new Set(drawn).size === 3 && !drawn.includes('M12 9a'), `the pencil, the bin and the sun are glyphs of their own (${drawn.join(', ')})`);
  const bin = `${icons} [aria-label^="Remove the page"]`;
  const binSaid = await page.evaluate((bin) => [document.querySelector(bin)?.getAttribute('aria-disabled'), document.querySelector(bin)?.getAttribute('aria-label')], bin);
  said(binSaid[0] === 'true' && binSaid[1] === 'Remove the page: A canvas keeps at least one page', `the bin says why it cannot be pressed ("${binSaid[1]}")`);
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  // Playwright holds back a press on what says it is disabled: the press is sent to it as the page would get one.
  await page.locator(bin).dispatchEvent('click');
  await page.focus(bin);
  await page.keyboard.press('Enter');
  said((await page.evaluate(() => document.querySelectorAll('.mg-toast').length)) === toasts, 'a press and Enter on it do nothing');
  await page.click(`${icons} [aria-label="Draw in light"]`);
  await page.waitForSelector(`${icons} [aria-label="Draw in dark"]`, { timeout: 3000 });
  said(true, 'the sun pressed, the moon in its place');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('menulooks'));
