// A block editor's menus at the caret (road step 9), on the demo's Writer (from the palette), measured against
// Mythwright's page editor: `/` at the start of a line opens the blocks under it (264 px wide, 4 px in, lines 6 by 9 px
// in, the chosen one lit), the words typed find them, ↓ and Enter turn the line into the one taken, a press takes one,
// Esc puts it away with the words left, words that find nothing close it; words chosen bring the bar over them (28 px
// tools, a rule between groups, 6 px over the words), Bold pressed by a press and said so, Alt+F10 into the bar, → along
// it, Esc back to the words and Esc again away, the caret kept in the page throughout; a block's handle beside the block
// pointed at (+ 22 by 24, the grip 18 by 24, 6 px clear, at its first line's middle), + adding a line with the menu open,
// the grip carried with a 3 px line where it lands, pressed for the block's menu, Alt+↑ on it; another writer's caret
// with its flag and their words tinted. Its shot `block-menu` is held to a baseline.
//
//   node test/writer.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('writer', said);
const browser = await launch();
const pageBox = '.mg-view:not([hidden]) .demo-writer-page';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: writer');
  await page.keyboard.press('Enter');
  await page.waitForSelector(pageBox);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const inPage = () => page.evaluate((pageBox) => document.querySelector(pageBox).contains(document.activeElement) || document.activeElement === document.querySelector(pageBox), pageBox);
  // The caret at the start of the last, empty line.
  const toLastLine = async () => {
    await page.evaluate((pageBox) => {
      const held = document.querySelector(pageBox);
      held.focus();
      const line = held.lastElementChild;
      const range = document.createRange();
      range.setStart(line, 0);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }, pageBox);
    await frame();
  };

  // `/` opens the blocks under the line, measured as Mythwright's.
  await toLastLine();
  await page.keyboard.type('/');
  await page.waitForSelector('.mg-block-menu');
  const menu = await page.evaluate((pageBox) => {
    const box = document.querySelector('.mg-block-menu');
    const style = getComputedStyle(box);
    const line = getSelection().getRangeAt(0).getClientRects()[0] ?? document.querySelector(pageBox).lastElementChild.getBoundingClientRect();
    const first = box.querySelector('.mg-block-offer');
    const one = getComputedStyle(first);
    return {
      width: Math.round(box.getBoundingClientRect().width),
      pad: style.paddingTop,
      below: Math.round(box.getBoundingClientRect().top - line.bottom),
      left: Math.round(box.getBoundingClientRect().left - line.left),
      item: `${one.paddingTop} ${one.paddingLeft}`,
      name: getComputedStyle(first.querySelector('strong')).fontWeight,
      hint: getComputedStyle(first.querySelector('span')).fontSize,
      count: box.querySelectorAll('.mg-block-offer').length,
      lit: box.querySelector('[aria-selected="true"]').dataset.block,
    };
  }, pageBox);
  said(menu.width === 264 && menu.pad === '4px' && menu.below === 6 && Math.abs(menu.left) <= 2 && menu.item === '6px 9px' && menu.name === '600' && menu.hint === '12px' && menu.count === 10 && menu.lit === 'text', `\`/\` opens the blocks under the line as Mythwright's: ${menu.width} px wide, ${menu.pad} in, ${menu.below} px under the caret's line at its left, lines ${menu.item} in, names at ${menu.name}, words at ${menu.hint}, ${menu.count} blocks, the first lit`);
  await page.mouse.move(1300, 850);
  // The caret blinks: hidden for the shot alone.
  await page.evaluate((pageBox) => (document.querySelector(pageBox).style.caretColor = 'transparent'), pageBox);
  await frame();
  await pictures.look(page, 'block-menu', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.evaluate((pageBox) => (document.querySelector(pageBox).style.caretColor = ''), pageBox);

  // The words typed find blocks; ↓ and Enter turn the line.
  await page.keyboard.type('he');
  await page.waitForFunction(() => document.querySelectorAll('.mg-block-offer').length === 3);
  const found = await page.evaluate(() => [...document.querySelectorAll('.mg-block-offer')].map((one) => one.dataset.block).join());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((pageBox) => document.querySelector(pageBox).lastElementChild.tagName === 'H2', pageBox, { timeout: 3000 });
  const turned = { gone: !(await page.$('.mg-block-menu')), keys: await inPage() };
  await page.keyboard.type('Stations');
  const written = await page.evaluate((pageBox) => document.querySelector(pageBox).lastElementChild.textContent, pageBox);
  said(found === 'h1,h2,h3' && turned.gone && turned.keys && written === 'Stations', `"he" finds ${found}; ↓ and Enter turn the line into Heading 2, the menu gone and the caret in it ("${written}")`);

  // A press takes one; Esc puts it away with the words left; words that find nothing close it.
  await page.keyboard.press('Enter');
  await page.keyboard.type('/qu');
  await page.waitForSelector('.mg-block-offer[data-block="quote"]');
  await page.click('.mg-block-offer[data-block="quote"]');
  await page.waitForFunction((pageBox) => document.querySelector(pageBox).lastElementChild.tagName === 'BLOCKQUOTE', pageBox, { timeout: 3000 });
  const pressed = await inPage();
  await page.evaluate((pageBox) => {
    const line = document.createElement('p');
    line.append(document.createElement('br'));
    document.querySelector(pageBox).append(line);
  }, pageBox);
  await toLastLine();
  await page.keyboard.type('/co');
  await page.waitForSelector('.mg-block-menu');
  await page.keyboard.press('Escape');
  await frame();
  const putAway = { gone: !(await page.$('.mg-block-menu')), left: await page.evaluate((pageBox) => document.querySelector(pageBox).lastElementChild.textContent, pageBox) };
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('zzz');
  await frame();
  const nothing = !(await page.$('.mg-block-menu'));
  said(pressed && putAway.gone && putAway.left === '/co' && nothing, `a press takes Quote, the caret kept; Esc puts the menu away with "${putAway.left}" left as written; words that find nothing close it`);

  // Words chosen bring the bar over them.
  await page.evaluate((pageBox) => {
    const line = document.querySelector(pageBox).children[1];
    const text = line.firstChild;
    const range = document.createRange();
    range.setStart(text, 4);
    range.setEnd(text, 13);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }, pageBox);
  await page.waitForSelector('.mg-format-bar');
  await frame();
  const bar = await page.evaluate((pageBox) => {
    const held = document.querySelector('.mg-format-bar');
    const words = getSelection().getRangeAt(0).getClientRects()[0];
    const tool = held.querySelector('[data-tool="bold"]').getBoundingClientRect();
    return {
      over: Math.round(words.top - held.getBoundingClientRect().bottom),
      tool: `${Math.round(tool.width)}x${Math.round(tool.height)}`,
      pad: getComputedStyle(held).paddingTop,
      rule: Math.round(held.querySelector('.mg-format-rule').getBoundingClientRect().height),
      tools: [...held.querySelectorAll('button')].map((one) => one.getAttribute('aria-label')).join(','),
      keys: document.querySelector(pageBox).contains(document.activeElement) || document.activeElement === document.querySelector(pageBox),
    };
  }, pageBox);
  said(bar.over === 6 && bar.tool === '28x28' && bar.pad === '2px' && bar.rule === 16 && bar.tools === 'Bold,Italic,Underline,Link,Text colour,Background colour,Turn into,Comment' && bar.keys, `words chosen bring the bar ${bar.over} px over them as Mythwright's: ${bar.tool} tools, ${bar.pad} in, a ${bar.rule} px rule (${bar.tools}), the caret kept in the page`);

  // Bold by a press, said pressed; Alt+F10 into the bar, → along it, Esc back to the words, Esc again away.
  await page.click('.mg-format-tool[data-tool="bold"]');
  await page.waitForSelector('.mg-format-tool[data-tool="bold"][aria-pressed="true"]', { timeout: 3000 });
  const bold = await page.evaluate((pageBox) => document.querySelector(pageBox).children[1].querySelector('b')?.textContent, pageBox);
  await page.keyboard.press('Alt+F10');
  const intoBar = await page.evaluate(() => document.activeElement?.dataset.tool);
  await page.keyboard.press('ArrowRight');
  const along = await page.evaluate(() => document.activeElement?.dataset.tool);
  await page.keyboard.press('Escape');
  await frame();
  const backInPage = await inPage();
  const stillThere = !!(await page.$('.mg-format-bar'));
  await page.keyboard.press('Escape');
  await frame();
  const away = !(await page.$('.mg-format-bar'));
  said(bold === 'body line' && intoBar === 'bold' && along === 'italic' && backInPage && stillThere && away, `Bold by a press ("${bold}"), said pressed; Alt+F10 into the bar (${intoBar}), → along it (${along}), Esc back to the words with the bar kept, Esc again puts it away`);

  // A block's handle beside the block pointed at, measured as Mythwright's.
  const second = await page.evaluate((pageBox) => {
    const one = document.querySelector(pageBox).children[1];
    const box = one.getBoundingClientRect();
    return { id: one.dataset.id, x: box.left + 40, y: box.top + box.height / 2 };
  }, pageBox);
  await page.mouse.move(second.x, second.y);
  await page.waitForSelector(`.mg-block-handle[data-shown="true"][data-block="${second.id}"]`, { timeout: 3000 });
  const handle = await page.evaluate(([pageBox, id]) => {
    const held = document.querySelector('.mg-block-handle');
    const block = document.querySelector(`${pageBox} > [data-id="${id}"]`);
    const range = document.createRange();
    range.selectNodeContents(block);
    const line = range.getClientRects()[0];
    const add = held.querySelector('.mg-block-add').getBoundingClientRect();
    const grip = held.querySelector('.mg-block-grip').getBoundingClientRect();
    const box = held.getBoundingClientRect();
    return {
      add: `${Math.round(add.width)}x${Math.round(add.height)}`,
      grip: `${Math.round(grip.width)}x${Math.round(grip.height)}`,
      clear: Math.round(block.getBoundingClientRect().left - grip.right),
      touches: Math.round(block.getBoundingClientRect().left - box.right),
      middle: Math.round((box.top + box.bottom) / 2 - (line.top + line.bottom) / 2),
    };
  }, [pageBox, second.id]);
  said(handle.add === '22x24' && handle.grip === '18x24' && handle.clear === 6 && Math.abs(handle.touches) <= 1 && Math.abs(handle.middle) <= 1, `a block's handle beside the block pointed at as Mythwright's: + ${handle.add}, the grip ${handle.grip}, ${handle.clear} px clear of the words, at the middle of its first line`);

  // `+` adds a line under it with the menu open; the grip carried moves the block with a line saying where; pressed, its menu.
  const ids = () => page.evaluate((pageBox) => [...document.querySelector(pageBox).children].map((one) => one.dataset.id), pageBox);
  const before = await ids();
  await page.click('.mg-block-handle .mg-block-add');
  await page.waitForSelector('.mg-block-menu', { timeout: 3000 });
  const added = await page.evaluate(([pageBox, id]) => document.querySelector(`${pageBox} > [data-id="${id}"]`).nextElementSibling.textContent, [pageBox, second.id]);
  await page.keyboard.press('Escape');
  await page.mouse.move(second.x, second.y);
  await page.waitForSelector(`.mg-block-handle[data-block="${second.id}"]`, { timeout: 3000 });
  const grip = await page.locator('.mg-block-handle .mg-block-grip').boundingBox();
  const third = await page.evaluate(([pageBox, id]) => document.querySelector(`${pageBox} > [data-id="${id}"]`).nextElementSibling.nextElementSibling.getBoundingClientRect().bottom, [pageBox, second.id]);
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, third - 2, { steps: 8 });
  const drop = await page.waitForSelector('.mg-block-drop', { timeout: 3000 }).then((one) => one.boundingBox(), () => null);
  await page.mouse.up();
  await frame();
  const after = await ids();
  const moved = after.indexOf(second.id) === before.indexOf(second.id) + 2;
  await page.mouse.move(second.x, second.y + 60);
  const dragGone = !(await page.$('.mg-block-drop'));
  said(added === '/' && drop && Math.round(drop.height) === 3 && moved && dragGone, `+ adds a line under it with the menu open ("${added}"); the grip carried shows a ${drop ? Math.round(drop.height) : 0} px line where it lands and moves the block two places down (${after.indexOf(second.id) - before.indexOf(second.id)})`);
  const block = await page.evaluate((pageBox) => {
    const one = document.querySelector(pageBox).children[1];
    const box = one.getBoundingClientRect();
    return { id: one.dataset.id, x: box.left + 40, y: box.top + box.height / 2 };
  }, pageBox);
  await page.mouse.move(block.x, block.y);
  await page.waitForSelector(`.mg-block-handle[data-block="${block.id}"]`, { timeout: 3000 });
  await page.click('.mg-block-handle .mg-block-grip');
  // The block's menu: the kit's menu with its lines (`test/barmenus.mjs` holds them), put away by Esc.
  const menu2 = await page.waitForSelector('.mg-menu[aria-label="Block"]', { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu[aria-label="Block"]', { state: 'detached', timeout: 3000 }).catch(() => {});
  await page.focus('.mg-block-handle .mg-block-grip');
  await page.keyboard.press('Alt+ArrowUp');
  await frame();
  const stepped = (await ids()).indexOf(block.id);
  said(menu2 && stepped === 0, `the grip pressed opens the block's menu; Alt+↑ on it moves the block up a place (to ${stepped})`);

  // Another writer's caret with its flag, and their words tinted.
  const live = await page.evaluate((pageBox) => {
    const caret = document.querySelector('.mg-live-caret');
    const flag = caret?.querySelector('.mg-live-flag');
    const chosen = document.querySelector('.mg-live-chosen')?.getBoundingClientRect();
    const words = [...document.querySelector(pageBox).querySelectorAll('p')].find((one) => one.textContent.includes('bright light')).firstChild;
    const from = words.textContent.indexOf('bright light');
    const range = document.createRange();
    range.setStart(words, from);
    range.setEnd(words, from + 12);
    const box = range.getBoundingClientRect();
    return { flag: flag?.textContent, weight: flag && getComputedStyle(flag).fontWeight, size: flag && getComputedStyle(flag).fontSize, line: caret && getComputedStyle(caret).borderLeftWidth, over: chosen && Math.abs(chosen.left - box.left) <= 1 && Math.abs(chosen.width - box.width) <= 1, at: caret && Math.abs(caret.getBoundingClientRect().left + 1 - box.right) <= 2 };
  }, pageBox);
  said(live.flag === 'Planner' && live.weight === '600' && live.size === '10.5px' && live.line === '2px' && live.over && live.at, `another writer's caret, ${live.line} in their colour at the end of their words, a flag naming them (${live.flag}, ${live.weight} at ${live.size}), their words tinted`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('writer'));
