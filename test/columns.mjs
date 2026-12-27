// A dialog drawn as Mythwright's small ones, a box of pills put in order, and lines that open what they name (gap 119),
// on the demo's Columns in its grid iron look: the dialog 420 px wide with no bar at its head, its title at 15 px and 650,
// 22 px in and 14 px between its parts; the box 36 px tall with its words 4 px over it, tags 21 px tall at 12.5 px 6 px
// apart each with a 14 px ×, the word typed at 13 px; its options under it, rows 29 px tall with a 12 px grip and a tick;
// a column made by typing and Enter, moved by Alt and an arrow and by a drag of its grip, one let go by its ×, one
// refused in a sentence, the last let go by Backspace, Esc closing the options and then the dialog, Apply; What's new's
// lines 28.85 px tall. Its shot `pill-box`.
//
//   node test/columns.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('columns', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-columns';
const dialog = '.mg-dialog[data-look="plain"][data-presence="shown"]';
const menu = '.mg-pillbox-pop:not([data-presence="leaving"])';

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Columns');
  await viewOpened(page);
  await page.waitForSelector(`${view} .demo-columns-arrange`);
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  const measure = (selector, ...names) => page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);
  const tags = () => page.evaluate((dialog) => [...document.querySelectorAll(`${dialog} .mg-pillbox-words`)].map((one) => one.textContent).join(','), dialog);
  const tagsAre = (words) => page.waitForFunction(([dialog, words]) => [...document.querySelectorAll(`${dialog} .mg-pillbox-words`)].map((one) => one.textContent).join(',') === words, [dialog, words], { timeout: 5000 });

  // What's new's lines.
  const line = await measure(`${view} .mg-button-line`, 'padding-top', 'padding-left', 'text-align', 'font-size');
  const lines = await measure(`${view} .mg-button-lines`);
  const second = await measure(`${view} .mg-button-lines > li:nth-child(2) .mg-button-line`);
  said(near(line.height, 28.85, 0.1) && near(line.width, lines.width) && line['padding-top'] === '4px' && line['padding-left'] === '8px' && line['font-size'] === '13px' && near(second.y - line.bottom, 2), `What's new's lines are ${line.height} px tall, as wide as their list, 4 by 8 px in at ${line['font-size']}, 2 px apart`);

  // The dialog, plain.
  await page.click(`${view} .demo-columns-arrange`);
  await page.waitForSelector(dialog);
  await page.waitForFunction((dialog) => document.querySelector(dialog)?.contains(document.activeElement), dialog);
  await page.click(`${dialog} .mg-pillbox-input`);
  await page.waitForSelector(`${menu}[data-presence="shown"]`);
  const sheet = await measure(dialog);
  const body = await measure(`${dialog} .mg-dialog-body`, 'padding-top', 'padding-left', 'row-gap');
  const title = await measure(`${dialog} .mg-dialog-plaintitle`, 'font-size', 'font-weight');
  const heads = await page.evaluate((dialog) => document.querySelectorAll(`${dialog} .mg-dialog-head, ${dialog} .mg-dialog-close`).length, dialog);
  const field = await measure(`${dialog} .mg-pillbox-field`);
  said(near(sheet.width, 420) && heads === 0 && body['padding-top'] === '22px' && body['padding-left'] === '22px' && body['row-gap'] === '14px' && title['font-size'] === '15px' && title['font-weight'] === '650' && near(field.y - title.bottom, 14), `the dialog is ${sheet.width} px wide with no bar or close button at its head, 22 px in, its title at ${title['font-size']} and ${title['font-weight']} 14 px over its words`);

  // The box and its tags.
  const box = await measure(`${dialog} .mg-pillbox`, 'padding-top', 'padding-left', 'column-gap', 'min-height');
  const hint = await measure(`${dialog} .mg-pillbox-hint`, 'font-size');
  const tag = await measure(`${dialog} .mg-pillbox-tag`, 'font-size', 'padding-left');
  const x = await measure(`${dialog} .mg-pillbox-x`);
  const typed = await measure(`${dialog} .mg-pillbox-input`, 'font-size');
  const tagTwo = await measure(`${dialog} .mg-pillbox-tag:nth-child(2)`);
  said(box['min-height'] === '36px' && near(box.height, 36 + 25, 1) && box['padding-top'] === '5px' && box['padding-left'] === '8px' && hint['font-size'] === '12px' && near(box.y - hint.bottom, 4) && near(tag.height, 21) && tag['font-size'] === '12.5px' && tag['padding-left'] === '7px' && near(x.width, 14) && near(x.height, 14) && near(tagTwo.x - tag.right, 6) && near(typed.height, 22) && typed['font-size'] === '13px' && (await tags()) === 'Backlog,Ready,Doing,Review,Done', `the box is 36 px at least, ${box.height} px with its five tags and the word typed on two lines, its words 4 px over it, tags ${tag.height} px at ${tag['font-size']} 6 px apart with a ${x.width} px ×, the word typed at ${typed['font-size']}`);

  // Its options.
  const hintOver = await measure(`${menu} .mg-pillbox-menuhint`, 'font-size', 'font-weight');
  const row = await measure(`${menu} .mg-pillbox-option`, 'padding-left');
  const grip = await measure(`${menu} .mg-pillbox-grip`);
  const ticks = await page.evaluate((menu) => document.querySelectorAll(`${menu} .mg-pillbox-check`).length, menu);
  const pop = await measure(menu);
  said(hintOver['font-size'] === '11.5px' && hintOver['font-weight'] === '600' && near(row.height, 29) && row['padding-left'] === '8px' && near(grip.width, 12) && ticks === 5 && near(pop.width, box.width, 1) && near(pop.y, box.bottom, 3), `its options open under it as wide, a quiet line over rows ${row.height} px tall with a ${grip.width} px grip and a tick on each chosen`);

  // A column made, then moved by Alt and an arrow.
  await page.keyboard.type('Shipped');
  await page.waitForSelector(`${menu} .mg-pillbox-create`);
  await page.keyboard.press('Enter');
  await tagsAre('Backlog,Ready,Doing,Review,Done,Shipped');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((menu) => document.querySelector(`${menu} .mg-pillbox-option.is-marked`)?.getAttribute('aria-label') === 'Shipped', menu);
  await page.keyboard.press('Alt+ArrowUp');
  await tagsAre('Backlog,Ready,Doing,Review,Shipped,Done');
  said(true, 'a column typed is offered to be made and made by Enter, after the rest; Alt and ↑ move it before Done');

  // Moved by a drag of its grip.
  const from = await measure(`${menu} .mg-pillbox-option:nth-child(1) .mg-pillbox-grip`);
  const third = await measure(`${menu} .mg-pillbox-option:nth-child(3)`);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 4, third.y + third.height / 2, { steps: 6 });
  await page.mouse.up();
  await tagsAre('Ready,Doing,Backlog,Review,Shipped,Done');
  said(true, 'Backlog dragged by its grip down two rows stands third');

  // Let go by its ×; one refused; Backspace.
  await page.click(`${dialog} .mg-pillbox-tag:has(.mg-pillbox-words:text-is("Review")) .mg-pillbox-x`);
  await tagsAre('Ready,Doing,Backlog,Shipped,Done');
  const kept = await page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-pillbox-option`)].find((one) => one.getAttribute('aria-label') === 'Review')?.getAttribute('aria-selected'), menu);
  await page.click(`${dialog} .mg-pillbox-tag:has(.mg-pillbox-words:text-is("Doing")) .mg-pillbox-x`);
  await page.waitForSelector(`${dialog} .mg-pillbox-said:text-is("Doing has cards in it, so it stays.")`);
  const stays = await tags();
  const focusKept = await page.evaluate(() => document.activeElement?.classList.contains('mg-pillbox-input'));
  await page.keyboard.press('Backspace');
  await tagsAre('Ready,Doing,Backlog,Shipped');
  const offered = await page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-pillbox-option`)].map((one) => `${one.getAttribute('aria-label')}${one.getAttribute('aria-selected') === 'true' ? '+' : ''}`).join(','), menu);
  said(kept === 'false' && stays === 'Ready,Doing,Backlog,Shipped,Done' && focusKept && offered === 'Ready+,Doing+,Backlog+,Review,Shipped+,Done', `Review let go by its × stays an option, unticked; Doing refused in a sentence and kept; Backspace in the empty box lets the last go (${offered})`);

  // Esc closes the options, then the dialog; Apply.
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached' });
  const stillOpen = await page.evaluate((dialog) => Boolean(document.querySelector(dialog)), dialog);
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${menu}[data-presence="shown"]`);
  await page.mouse.move(1900, 1060);
  await pictures.look(page, 'pill-box', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached' });
  await page.click(`${dialog} .mg-button.primary`);
  await page.waitForSelector('.mg-toast-text:text-is("Columns: Ready, Doing, Backlog, Shipped")');
  await page.waitForSelector('.mg-dialog[data-look="plain"]', { state: 'detached' });
  const board = await page.evaluate((view) => [...document.querySelectorAll(`${view} .demo-columns-column`)].map((one) => one.textContent).join(','), view);
  said(stillOpen && board === 'Ready,Doing,Backlog,Shipped', `Esc closes the options and leaves the dialog, ↓ opens them again; Apply asks the app and the board's columns are ${board}`);
  await page.click(`${view} .demo-columns-arrange`);
  await page.waitForSelector(dialog);
  await page.click(`${dialog} .mg-pillbox-input`);
  await page.waitForSelector(`${menu}[data-presence="shown"]`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached' });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog[data-look="plain"]', { state: 'detached' });
  const back = await page.evaluate((view) => document.activeElement === document.querySelector(`${view} .demo-columns-arrange`), view);
  said(back, 'a second Esc closes the dialog, the keyboard back on what opened it');

  // A box of pills scrolled: a grip carried two places down goes two places down (moonglass-371).
  await page.click(`${view} .demo-columns-arrange`);
  await page.waitForSelector(dialog);
  await page.addStyleTag({ content: '.mg-pillbox-menu [role="listbox"] { max-height: 90px !important }' });
  await page.click(`${dialog} .mg-pillbox-input`);
  await page.waitForSelector(`${menu}[data-presence="shown"]`);
  const order = () => page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-pillbox-option`)].map((one) => one.getAttribute('aria-label')), menu);
  for (const name of ['Later', 'Never']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await page.waitForFunction((menu) => document.querySelectorAll(`${menu} .mg-pillbox-option`).length >= 6, menu);
  const was = await order();
  await page.evaluate((menu) => (document.querySelector(`${menu} [role="listbox"]`).scrollTop = 58), menu);
  const held = await measure(`${menu} .mg-pillbox-option:nth-child(3) .mg-pillbox-grip`);
  const two = await measure(`${menu} .mg-pillbox-option:nth-child(5)`);
  await page.mouse.move(held.x + held.width / 2, held.y + held.height / 2);
  await page.mouse.down();
  await page.mouse.move(held.x + 4, two.y + two.height / 2, { steps: 6 });
  await page.mouse.up();
  const wanted = [...was];
  wanted.splice(4, 0, ...wanted.splice(2, 1));
  const is = await order();
  said(is.join() === wanted.join(), `in a scrolled box ${was[2]} carried two places down stands fifth (${is.join(',')})`);
  // The same by a wheel turned while the grip is held and the pointer still.
  await page.evaluate((menu) => (document.querySelector(`${menu} [role="listbox"]`).scrollTop = 0), menu);
  const top = await measure(`${menu} .mg-pillbox-option:nth-child(1) .mg-pillbox-grip`);
  await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2);
  await page.mouse.down();
  await page.mouse.move(top.x + 4, top.y + top.height / 2 + 1);
  await page.mouse.wheel(0, 58);
  await page.waitForFunction(([menu, name]) => document.querySelectorAll(`${menu} .mg-pillbox-option`)[2]?.getAttribute('aria-label') === name, [menu, is[0]]).catch(() => {});
  await page.mouse.up();
  const turned = await order();
  said(turned.join() === [is[1], is[2], is[0], ...is.slice(3)].join(), `${is[0]} held while the box is wheeled two rows stands third (${turned.join(',')})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached' });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog[data-look="plain"]', { state: 'detached' });

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('columns'));
