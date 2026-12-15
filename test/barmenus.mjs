// The bar over chosen words' menus and link box, a block's menu's lines and the faces at a page's head (road step 9, gap
// 110), on the demo's Writer in Mythwright's grid iron look, measured against Mythwright's page editor (`inks.css`,
// `write/barbuilt.ts`, `write/handled.ts`, `topiclive.css`): Text colour opens its menu 4 px under the bar's inside (at least
// 170 px wide, 4 px in, a heading at 11 px in capitals, lines 28 px tall with a 20 px swatch 8 px before the words,
// Default checked); a colour chosen colours the words as Mythwright mixes it and the bar's face and the menu say it; the
// keys into the bar, along it, ↓ opening Background on what is checked, ↓ and Enter choosing a ground, back on the tool;
// Turn into by Enter and Esc, then a heading by a press; Link's box taking the keys, a link made by Enter, opened again
// with where it leads and left by Esc with the bar still there; a block's grip opening the kit's menu under it with Turn
// into (what it is checked), Duplicate, Move up and down, Comment and Delete in the error ink, Duplicate done; the others'
// faces 26 px across, each over the next by 6 px, an agent's square; a tool's caret 8 px after its face (gap 241) and the
// bar on the second grey with the look's deep shadow (gap 243). Its shot `bar-menus`.
//
//   node test/barmenus.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('barmenus', said);
const browser = await launch();
const pageBox = '.mg-view:not([hidden]) .demo-writer-page';
const tool = (id) => `.mg-format-bar .mg-format-tool[data-tool="${id}"]`;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Writer');
  await viewOpened(page);
  await page.waitForSelector(pageBox);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  // Words of the page's third block chosen, from `from` for `length` letters.
  const choose = async (from, length) => {
    await page.evaluate(([pageBox, from, length]) => {
      const held = document.querySelector(pageBox);
      held.focus();
      const walker = document.createTreeWalker(held.children[2], NodeFilter.SHOW_TEXT);
      const text = walker.nextNode();
      const range = document.createRange();
      range.setStart(text, from);
      range.setEnd(text, from + length);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }, [pageBox, from, length]);
    await page.waitForSelector('.mg-format-bar');
    await frame();
  };
  // A colour as the browser says it, `rgb(…)` or `color(srgb …)`, as three numbers of 0 to 255.
  const channels = (said) => (/^rgb/.test(said) ? said.match(/[\d.]+/g).slice(0, 3).map(Number) : said.match(/[\d.]+/g).slice(0, 3).map((one) => Number(one) * 255));
  const hex = (value) => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
  const looks = await page.evaluate(() => Object.fromEntries(['--mg-info', '--mg-text', '--mg-faint'].map((name) => [name, getComputedStyle(document.documentElement).getPropertyValue(name).trim()])));
  const mixed = (a, b, share) => hex(a).map((one, at) => one * share + hex(b)[at] * (1 - share));

  // Text colour: its menu under the bar, measured.
  await choose(4, 11);
  const caret = await page.evaluate((selector) => {
    const one = document.querySelector(`${selector} .mg-format-caret`);
    const face = document.querySelector(`${selector} .mg-ink-face`);
    const bar = document.querySelector('.mg-format-bar');
    const probe = document.createElement('span');
    document.body.append(probe);
    probe.style.color = 'var(--mg-raised-solid)';
    const raised = getComputedStyle(probe).color;
    probe.remove();
    return {
      size: getComputedStyle(one).fontSize,
      gap: getComputedStyle(one).marginLeft,
      face: face.textContent,
      weight: getComputedStyle(face).fontWeight,
      apart: one.getBoundingClientRect().left - face.getBoundingClientRect().right,
      ground: [getComputedStyle(bar).backgroundColor, raised],
      depth: [getComputedStyle(bar).boxShadow, getComputedStyle(document.documentElement).getPropertyValue('--look-focus-depth').trim()],
    };
  }, tool('color'));
  said(caret.size === '9px' && caret.gap === '2px' && caret.face === 'A' && caret.weight === '650', `a tool with a menu is its face (an "A" at ${caret.weight}) and a caret at ${caret.size}, ${caret.gap} after it`);
  // Gap 241: 8 px between a tool's face and its caret, as Mythwright's button's 6 and the caret's 2.
  said(Math.abs(caret.apart - 8) <= 0.5, `its caret ${caret.apart} px after its face`);
  // Gap 243: the bar on the look's second grey with its deep shadow.
  said(caret.ground[0] === caret.ground[1] && caret.depth[0].includes('40px') && caret.depth[1].includes('40px'), `the bar on the second grey (${caret.ground[0]}) with the look's deep shadow (${caret.depth[0]})`);
  await page.click(tool('color'));
  await page.waitForSelector('.mg-format-menu[data-menu="color"]');
  await frame();
  const menu = await page.evaluate(() => {
    const bar = document.querySelector('.mg-format-bar').getBoundingClientRect();
    const held = document.querySelector('.mg-format-menu');
    const box = held.getBoundingClientRect();
    const heading = held.querySelector('.mg-format-menu-said');
    const lines = [...held.querySelectorAll('button')];
    const swatch = lines[1].querySelector('.mg-ink-swatch').getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(lines[1].lastChild);
    return {
      under: Math.round(box.top - bar.bottom),
      width: box.width,
      pad: getComputedStyle(held).paddingTop,
      heading: `${heading.textContent}|${getComputedStyle(heading).fontSize}|${getComputedStyle(heading).fontWeight}|${getComputedStyle(heading).textTransform}|${getComputedStyle(heading).letterSpacing}`,
      lines: lines.map((one) => one.textContent).join(','),
      height: lines[1].getBoundingClientRect().height,
      swatch: `${swatch.width}x${swatch.height}`,
      gap: Math.round(words.getBoundingClientRect().left - swatch.right),
      checked: held.querySelector('[aria-checked="true"]')?.dataset.line,
    };
  });
  said(menu.under === 3 && menu.width >= 170 && menu.pad === '4px' && menu.heading === 'Text colour|11px|600|uppercase|0.44px' && menu.lines === 'ADefault,AGrey,AAmber,AGreen,ABlue,ARed,APurple,ARose,AOlive' && near(menu.height, 28) && menu.swatch === '20x20' && menu.gap === 8 && menu.checked === '', `Text colour opens its menu ${menu.under} px under the bar (4 px from inside its line, as Mythwright's), ${Math.round(menu.width)} px wide and ${menu.pad} in, its heading at 11 px and 600 in capitals, Default and the eight colours in lines ${menu.height} px tall, a ${menu.swatch} swatch ${menu.gap} px before the words, Default checked`);
  await page.mouse.move(1400, 880);
  await pictures.look(page, 'bar-menus', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Blue chosen: the words in it, as Mythwright mixes it, and said by the face and the menu.
  await page.click('.mg-format-menu button[data-line="blue"]');
  await page.waitForSelector('.mg-format-menu', { state: 'detached' });
  await page.waitForSelector(`${pageBox} .mg-ink[data-side="text"][data-ink="blue"]`);
  await frame();
  const blue = await page.evaluate((pageBox) => getComputedStyle(document.querySelector(`${pageBox} .mg-ink[data-ink="blue"]`)).color, pageBox);
  const wanted = mixed(looks['--mg-info'], looks['--mg-text'], 0.78);
  const face = await page.evaluate((selector) => document.querySelector(`${selector} .mg-ink-face`).dataset.ink, tool('color'));
  await page.click(tool('color'));
  await page.waitForSelector('.mg-format-menu[data-menu="color"]');
  const checked = await page.evaluate(() => document.querySelector('.mg-format-menu [aria-checked="true"]')?.dataset.line);
  said(channels(blue).every((one, at) => near(one, wanted[at], 1)) && face === 'blue' && checked === 'blue', `Blue chosen colours the words as Mythwright mixes it (78% of the note's ink, ${blue}), and the bar's face and its menu say Blue`);
  await page.click(tool('color'));
  await page.waitForSelector('.mg-format-menu', { state: 'detached' });

  // By the keys: into the bar, along it, ↓ opening Background on what is checked, ↓ and Enter a ground.
  await page.focus(pageBox);
  await page.keyboard.press('Alt+F10');
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement?.dataset.tool);
  await page.keyboard.press('Home');
  for (let step = 0; step < 5; step += 1) await page.keyboard.press('ArrowRight');
  const onBg = await page.evaluate(() => document.activeElement?.dataset.tool);
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector('.mg-format-menu[data-menu="bg"]');
  const first = await page.evaluate(() => document.activeElement?.dataset.line);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${pageBox} .mg-ink[data-side="ground"][data-ink="grey"]`);
  const back = await page.evaluate(() => document.activeElement?.dataset.tool);
  said(last === 'comment' && onBg === 'bg' && first === '' && back === 'bg', `Alt+F10 into the bar, End to ${last}, along to ${onBg}; ↓ opens its menu on what is checked (Default), ↓ and Enter put the words on grey, the keys back on the tool`);

  // Turn into by Enter, put away by Esc; then a heading by a press.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-format-menu[data-menu="turn"]');
  const onTurn = await page.evaluate(() => document.activeElement?.dataset.line);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-format-menu', { state: 'detached' });
  const backOnTurn = await page.evaluate(() => document.activeElement?.dataset.tool);
  await page.click(tool('turn'));
  await page.click('.mg-format-menu button[data-line="h2"]');
  await page.waitForFunction((pageBox) => document.querySelector(pageBox).children[2].tagName === 'H2', pageBox);
  said(onTurn === 'text' && backOnTurn === 'turn', `Enter on Turn into opens it on what the line is (${onTurn}), Esc shuts it with the keys back on the tool; Heading 2 pressed turns the line into one`);

  // Link: its box takes the keys, Enter makes the link; opened again with where it leads, left by Esc.
  await choose(0, 3);
  await page.click(tool('link'));
  await page.waitForSelector('.mg-format-link input');
  const box = await page.evaluate(() => {
    const input = document.querySelector('.mg-format-link input');
    return { focused: document.activeElement === input, height: input.getBoundingClientRect().height, pad: getComputedStyle(input).paddingLeft, hint: input.placeholder, send: document.querySelector('.mg-format-link button').textContent };
  });
  await page.keyboard.type('https://example.org/notes');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${pageBox} a[href="https://example.org/notes"]`);
  said(box.focused && near(box.height, 28) && box.pad === '8px' && box.hint === 'Paste or type a link' && box.send === 'Link', `Link opens its box under the tools with the keys in it (${box.height} px, ${box.pad} in, "${box.hint}"), and Enter makes the words a link`);
  await choose(0, 3);
  await page.click(tool('link'));
  await page.waitForSelector('.mg-format-link input');
  const held = await page.evaluate(() => document.querySelector('.mg-format-link input').value);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-format-link', { state: 'detached' });
  const after = await page.evaluate((pageBox) => ({ bar: !!document.querySelector('.mg-format-bar'), keys: document.querySelector(pageBox).contains(document.activeElement) || document.activeElement === document.querySelector(pageBox) }), pageBox);
  said(held === 'https://example.org/notes' && after.bar && after.keys, `opened again it holds where the link leads; Esc shuts the box, the bar still over the words and the keys back in them`);
  // The words chosen again as the box shut are heard first, then Esc on them puts the bar away.
  await frame();
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-format-bar', { state: 'detached' });
  await frame();

  // A block's grip: the kit's menu under it, with Mythwright's lines.
  const block = await page.evaluate((pageBox) => {
    const one = document.querySelector(pageBox).children[1];
    const at = one.getBoundingClientRect();
    return { id: one.dataset.id, x: at.left + 40, y: at.top + at.height / 2, count: document.querySelector(pageBox).children.length };
  }, pageBox);
  await page.mouse.move(block.x, block.y);
  await frame();
  await page.waitForSelector(`.mg-block-handle[data-block="${block.id}"]`);
  const grip = await page.evaluate(() => {
    const at = document.querySelector('.mg-block-handle .mg-block-grip').getBoundingClientRect();
    return { left: at.left, bottom: at.bottom };
  });
  await page.click('.mg-block-handle .mg-block-grip');
  await page.waitForSelector('.mg-menu[aria-label="Block"]');
  // Measured once it has come in.
  await page.waitForFunction(() => document.querySelector('.mg-menu[aria-label="Block"]').getAnimations({ subtree: true }).length === 0 && !document.querySelector('.mg-menu[aria-label="Block"]').closest('[data-presence="entering"]'));
  await frame();
  const lines = await page.evaluate(() => {
    const held = document.querySelector('.mg-menu[aria-label="Block"]');
    const at = held.getBoundingClientRect();
    return {
      left: at.left,
      top: at.top,
      heading: held.querySelector('.mg-menu-heading')?.textContent,
      items: [...held.querySelectorAll('.mg-menu-item')].map((one) => one.querySelector('.mg-menu-label')?.textContent ?? one.textContent).join(','),
      checked: held.querySelector('.mg-menu-item[aria-checked="true"] .mg-menu-label')?.textContent,
      apart: held.querySelectorAll('.mg-menu-line').length,
      danger: held.querySelector('.mg-menu-item.is-danger .mg-menu-label')?.textContent,
    };
  });
  said(near(lines.left, grip.left, 2) && near(lines.top, grip.bottom + 2, 2) && lines.heading === 'Turn into' && lines.items === 'Text,Heading 1,Heading 2,Heading 3,Bulleted list,Numbered list,To-do list,Quote,Code,Duplicate,Move up,Move down,Comment,Delete' && lines.checked === 'Text' && lines.apart === 1 && lines.danger === 'Delete', `the grip opens the block's menu under it: Turn into with what it is checked (${lines.checked}), then apart Duplicate, Move up and down, Comment and Delete in the error ink`);
  await page.click('.mg-menu[aria-label="Block"] .mg-menu-item:has-text("Duplicate")');
  await page.waitForFunction(([pageBox, count]) => document.querySelector(pageBox).children.length === count + 1, [pageBox, block.count]);
  said(true, 'Duplicate puts a copy of the block under it');

  // The others' faces at the page's head.
  const faces = await page.evaluate(() => {
    const all = [...document.querySelectorAll('.mg-view:not([hidden]) .mg-live-face')];
    const boxes = all.map((one) => one.getBoundingClientRect());
    const order = boxes.map((box) => box.left);
    const sorted = [...order].sort((a, b) => a - b);
    const lefts = sorted.map((left) => boxes[order.indexOf(left)]);
    const one = getComputedStyle(all[1]);
    return {
      count: all.length,
      sizes: boxes.every((box) => Math.abs(box.width - 26) < 0.5 && Math.abs(box.height - 26) < 0.5),
      overlap: lefts.slice(1).map((box, at) => Math.round(lefts[at].right - box.left)),
      ring: one.borderTopWidth,
      type: `${one.fontSize} ${one.fontWeight}`,
      round: one.borderTopLeftRadius,
      agent: getComputedStyle(all[0]).borderTopLeftRadius,
      initials: all.map((face) => face.textContent).join(','),
    };
  });
  said(faces.count === 3 && faces.sizes && faces.overlap.every((one) => one === 6) && faces.ring === '2px' && faces.type === '10.5px 700' && faces.round === '50%' && faces.agent === '2px' && faces.initials === 'PL,AB,LI', `the others' faces at the page's head, 26 px across, each over the next by ${faces.overlap.join(' and ')} px with a ${faces.ring} ring, initials at ${faces.type}, round, an agent's square`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('barmenus'));
