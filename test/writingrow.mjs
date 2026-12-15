// The Writing row in grid iron (moonglass-90 and 92, gaps 249 and 251): the row of tools over a page being written as
// Mythwright's, measured beside it: each tool 26 px tall, the runs with a rule 1 px in the line's colour 6 px from the
// tools either side, ¶ and its ▾ 36 px wide at the end of the first run opening the kinds of line with the one the
// caret is in checked, ↓ and Enter making it another, Esc back to ¶; a to-do list drawn as a ticked box beginning a line
// with an open box; Comment an icon and its words 30 px tall at 12.5 on 18.125, 8 px in and 6 apart, dim (moonglass-93,
// 95): a page's line under the words 32 px tall 2 px under what is over it by the token `prose-page-line-top`, "+ New page"
// 28 px tall at 13 px 8 px in and 4 under the line; Yours and Theirs as written, each 8 by 10 px in, its name in small
// capitals at 11.5 px on 16.675, its words keeping their lines at 13 on 18.85, the one chosen ringed, by a press and the
// arrows. The shots `writing-row` and `choose-written`.
//
//   node test/writingrow.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('writingrow', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-writingrow';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Writing row');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-composer-tools`);

  const row = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const probe = document.createElement('span');
    root.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const inks = { line: ink('--mg-line'), dim: ink('--mg-dim') };
    probe.remove();
    const tools = [...root.querySelectorAll('.mg-composer-tools > .mg-composer-tool, .mg-composer-tools > .mg-composer-tools-rule')];
    const rules = [...root.querySelectorAll('.mg-composer-tools-rule')].map((rule) => {
      const at = tools.indexOf(rule);
      const box = rule.getBoundingClientRect();
      return { width: box.width, ink: getComputedStyle(rule).backgroundColor, before: box.left - tools[at - 1].getBoundingClientRect().right, after: tools[at + 1].getBoundingClientRect().left - box.right };
    });
    const lines = root.querySelector('.mg-composer-lines');
    const todo = root.querySelector('[data-tool="todo"]');
    const comment = root.querySelector('.mg-icon-worded[data-look="worded"]');
    const words = comment.querySelector('.mg-icon-words');
    const style = getComputedStyle(comment);
    return {
      inks,
      order: tools.map((one) => one.dataset.tool ?? '|').join(' '),
      heights: [...root.querySelectorAll('.mg-composer-tools > .mg-composer-tool')].map((one) => one.getBoundingClientRect().height),
      rules,
      lines: lines.getBoundingClientRect().width,
      todo: !!todo?.querySelector('svg rect') && todo.getAttribute('aria-label'),
      comment: { height: comment.getBoundingClientRect().height, size: getComputedStyle(words).fontSize, line: getComputedStyle(words).lineHeight, pad: style.paddingLeft, gap: style.columnGap, ink: style.color },
    };
  }, view);
  said(row.order === 'bold italic underline strike lines | link numbers bullets todo | quote code codeblock', `the tools in Mythwright's order, ¶ at the end of the first run and a rule between runs (${row.order})`);
  said(row.heights.every((one) => near(one, 26)), `each tool ${row.heights[0]} px tall (as Mythwright's, 26)`);
  said(row.rules.length === 2 && row.rules.every((one) => near(one.width, 1) && one.ink === row.inks.line && near(one.before, 6) && near(one.after, 6)), `each rule ${row.rules[0]?.width} px in the line's colour, ${row.rules.map((one) => `${one.before.toFixed(1)} and ${one.after.toFixed(1)}`).join(', ')} px from the tools`);
  said(near(row.lines, 36), `¶ and its ▾ ${row.lines} px wide`);
  said(row.todo === 'To-do list', 'a to-do list drawn as a ticked box');
  said(near(row.comment.height, 30) && row.comment.size === '12.5px' && row.comment.line === '18.125px' && row.comment.pad === '8px' && row.comment.gap === '6px' && row.comment.ink === row.inks.dim, `Comment ${row.comment.height} px tall at ${row.comment.size} on ${row.comment.line}, ${row.comment.pad} in, ${row.comment.gap} apart, dim (as Mythwright's, 30 at 12.5 on 18.125)`);
  const tools = await page.locator(`${view} .demo-writingrow-tools`).boundingBox();
  await page.mouse.move(10, 890);
  // Shot with nothing holding the keyboard: the view gives its first tool the keyboard as it opens.
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction((view) => !document.querySelector(view).contains(document.activeElement), view);
  await pictures.look(page, 'writing-row', { clip: { x: Math.floor(tools.x), y: Math.floor(tools.y), width: Math.ceil(tools.width), height: Math.ceil(tools.height) } });

  // The caret on the first line, a heading of the second size.
  const caret = async (at) => {
    await page.focus(`${view} .demo-writingrow-words`);
    await page.evaluate(({ view, at }) => document.querySelector(`${view} .demo-writingrow-words`).setSelectionRange(at, at), { view, at });
    await page.keyboard.press('Shift');
  };
  const words = () => page.$eval(`${view} .demo-writingrow-words`, (box) => box.value);
  const menu = '.mg-composer-bar-menu[aria-label="Kind of line"]';
  await caret(4);
  await page.click(`${view} .mg-composer-lines`);
  await page.waitForFunction((menu) => document.activeElement?.closest(menu), menu, { timeout: 3000 }).catch(() => {});
  const open = await page.evaluate((menu) => {
    const lines = [...document.querySelectorAll(`${menu} [role="menuitemradio"]`)];
    return { names: lines.map((one) => one.querySelector('.mg-composer-bar-line-name').textContent), checked: lines.filter((one) => one.getAttribute('aria-checked') === 'true').map((one) => `${one.textContent}`), focused: document.activeElement?.textContent };
  }, menu);
  said(open.names.join(', ') === 'Text, Heading 1, Heading 2, Heading 3, Bulleted list, Numbered list, To-do list, Quote, Code block', `¶ offers the kinds of line (${open.names.join(', ')})`);
  said(open.checked.join() === 'Heading 2✓' && open.focused === 'Heading 2✓', `the one the caret is in checked and with the keyboard (${open.checked.join()})`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-writingrow-words`).value.startsWith('### '), view, { timeout: 3000 }).catch(() => {});
  said((await words()).startsWith('### Bodywork'), `↓ and Enter make the line a heading of the third size (${(await words()).split('\n')[0]})`);
  await page.click(`${view} .mg-composer-lines`);
  await page.waitForFunction((menu) => document.activeElement?.closest(menu), menu, { timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => document.activeElement?.textContent)) === 'Heading 3✓', 'opened again, Heading 3 is checked');
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached', timeout: 3000 }).catch(() => {});
  said(await page.evaluate((view) => document.activeElement === document.querySelector(`${view} .mg-composer-lines`), view), 'Esc puts it away and gives ¶ the keyboard back');

  // A to-do list on the last line.
  const text = await words();
  await caret(text.length);
  await page.click(`${view} [data-tool="todo"]`);
  said((await words()).endsWith('\n- [ ] Check the seams'), 'the to-do list begins the line with an open box');
  await page.click(`${view} .mg-icon-worded[data-look="worded"]`);
  said(await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('A comment begun')), null, { timeout: 3000 }).then(() => true, () => false), 'Comment pressed');

  // A page's line and New page under the words, as Mythwright's while a page is written.
  const pages = () =>
    page.evaluate((view) => {
      const line = document.querySelector(`${view} .demo-writingrow-pages .mg-page-line`);
      const next = document.querySelector(`${view} .demo-writingrow-pages .mg-prose-new-page-button`);
      const holder = line.parentElement.getBoundingClientRect();
      const a = line.getBoundingClientRect();
      const b = next.getBoundingClientRect();
      const style = getComputedStyle(next);
      return { line: a.height, lineTop: a.top - holder.top, lineIn: getComputedStyle(line).padding, next: b.height, nextTop: b.top - a.bottom, nextSize: style.fontSize, nextIn: style.paddingLeft, words: next.textContent };
    }, view);
  const laid = await pages();
  said(near(laid.line, 32) && near(laid.lineTop, 2) && laid.lineIn === '4px 6px', `a page's line ${laid.line} px tall, ${laid.lineTop} px under what is over it, ${laid.lineIn} in (as Mythwright's page block, 32 and 2)`);
  said(near(laid.next, 28) && laid.nextSize === '13px' && laid.nextIn === '8px' && near(laid.nextTop, 6) && laid.words === '+ New page', `"${laid.words}" ${laid.next} px tall at ${laid.nextSize}, ${laid.nextIn} in, ${laid.nextTop} px under the line (as Mythwright's, 28 and 4 more than the line's 2)`);
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-prose-page-line-top', '2.8px'));
  said(near((await pages()).lineTop, 2.8, 0.05), `the token prose-page-line-top sets the room over it (${(await pages()).lineTop} px at 2.8)`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-prose-page-line-top'));
  await page.click(`${view} .mg-page-line`);
  said(await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Paint line opened')), null, { timeout: 3000 }).then(() => true, () => false), "the page's line opens it the app's way");

  // Yours and Theirs as written.
  const sides = () =>
    page.evaluate((view) => {
      const root = document.querySelector(`${view} .mg-choices[data-look="written"]`);
      const probe = document.createElement('span');
      root.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { text: ink('--mg-text'), faint: ink('--mg-faint'), strong: ink('--mg-line-strong') };
      probe.remove();
      return [...root.querySelectorAll('.mg-choice')].map((one) => {
        const name = one.querySelector('.mg-choice-name');
        const says = one.querySelector('.mg-choice-says');
        const style = getComputedStyle(one);
        return {
          inks,
          on: one.getAttribute('aria-checked') === 'true',
          height: one.getBoundingClientRect().height,
          pad: style.padding,
          edge: style.borderTopColor,
          ring: style.boxShadow,
          dot: getComputedStyle(one.querySelector('.mg-choice-dot')).display,
          name: [getComputedStyle(name).fontSize, getComputedStyle(name).lineHeight, getComputedStyle(name).fontWeight, getComputedStyle(name).textTransform, getComputedStyle(name).color],
          says: [getComputedStyle(says).fontSize, getComputedStyle(says).lineHeight, getComputedStyle(says).whiteSpace, getComputedStyle(says).color, says.getBoundingClientRect().top - name.getBoundingClientRect().bottom],
          focused: document.activeElement === one,
        };
      });
    }, view);
  const both = await sides();
  const [yours, theirs] = both;
  said(both.every((one) => one.pad === '8px 10px' && one.dot === 'none'), `each side ${yours.pad} in with no dot (as Mythwright's)`);
  said(yours.name.join(' ') === `11.5px 16.675px 600 uppercase ${yours.inks.faint}` && near(yours.says[4], 4), `its name in small capitals at ${yours.name[0]} on ${yours.name[1]} and ${yours.name[2]}, faint, 4 px over its words`);
  said(yours.says.slice(0, 4).join(' ') === `13px 18.85px pre-wrap ${yours.inks.text}` && near(yours.height, 76.36), `its words as written at ${yours.says[0]} on ${yours.says[1]}, their lines kept, Yours ${yours.height.toFixed(2)} px tall (as Mythwright's, 76.36)`);
  said(yours.on && yours.edge === yours.inks.text && yours.ring.includes(yours.inks.text) && theirs.edge === theirs.inks.strong, 'the one chosen ringed in the text\'s ink, the other in the strong line');
  const box = await page.locator(`${view} .demo-writingrow-choose`).boundingBox();
  await page.mouse.move(10, 890);
  await pictures.look(page, 'choose-written', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });
  await page.click(`${view} .mg-choice[data-choice="theirs"]`);
  said((await sides())[1].on, 'a press keeps Theirs');
  await page.focus(`${view} .mg-choice[data-choice="theirs"]`);
  await page.keyboard.press('ArrowLeft');
  const back = await sides();
  said(back[0].on && back[0].focused, '← keeps Yours, with the keyboard');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('writingrow'));
