// What a change changed and a text of code (decision 0087), on the demo's Changes (Alt+Shift+D): the difference in one
// column with each line's numbers and mark, the words that changed marked, kept runs folded and a fold opened; n and p
// from change to change; side by side; the code coloured by language beside its numbers, drawn a row at a time, a
// search with Enter between what it finds; edited in place, Tab indenting the lines chosen and undo taking it back. Its
// shot `changes-views` is held to a baseline.
//
//   node test/changes.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { cutBox } from './cutbox.mjs';
import { readPng } from '../src/check/png.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('changes', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+D');
  const diff = '.mg-view:not([hidden]) .demo-changes > .mg-diff';
  const code = '.mg-view:not([hidden]) .demo-changes > .mg-code';
  await page.waitForSelector(`${diff} .mg-diff-line`);
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // One column: numbers, marks, the words that changed, folds.
  const one = await page.evaluate((diff) => {
    const lines = [...document.querySelectorAll(`${diff} .mg-diff-line`)];
    const speed = lines.filter((line) => line.textContent.includes('speed'));
    return {
      counts: document.querySelector(`${diff} .mg-diff-counts`)?.textContent,
      speed: speed.map((line) => `${line.dataset.kind}:${[...line.querySelectorAll('.mg-diff-num')].map((n) => n.textContent).join('/')}:${line.querySelector('ins, del')?.textContent ?? ''}`),
      folds: [...document.querySelectorAll(`${diff} .mg-diff-fold`)].map((fold) => fold.textContent),
      font: getComputedStyle(document.querySelector(`${diff} .mg-diff-rows`)).fontFamily,
    };
  }, diff);
  said(/\+\d+ −\d+/.test(one.counts ?? '') && one.speed.join() === 'removed:5/:3.0,added:/5:3.2' && one.folds.length > 0 && one.folds.every((said) => / lines? the same$/.test(said)) && /mono/i.test(one.font), `in one column (${one.counts}): speed's line taken out and put in with its numbers and the word that changed (${one.speed.join(', ')}); kept runs folded (${one.folds.join(', ')})`);

  // A fold opened by a press: the lines it held drawn where it stood.
  const held = await page.evaluate((diff) => { const fold = document.querySelector(`${diff} .mg-diff-fold`); const before = fold.closest('.mg-diff-row').previousElementSibling?.querySelector('.mg-diff-num')?.textContent; return { said: fold.textContent, next: String(Number(before) + 1) }; }, diff);
  await page.click(`${diff} .mg-diff-fold >> nth=0`);
  await frames();
  const opened = await page.evaluate(({ diff, next }) => [...document.querySelectorAll(`${diff} .mg-diff-line`)].some((line) => line.querySelector('.mg-diff-num')?.textContent === next), { diff, next: held.next });
  said(opened, `a fold opened by a press ("${held.said}") draws its lines where it stood, from line ${held.next}`);

  // n and p from change to change.
  await page.focus(`${diff} .mg-diff-rows`);
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await frames();
  const second = await page.evaluate((diff) => document.querySelector(`${diff} .mg-diff-at`)?.textContent, diff);
  await page.keyboard.press('p');
  await frames();
  const back = await page.evaluate((diff) => { const at = document.querySelector(`${diff} .mg-diff-row.is-at`); const room = document.querySelector(`${diff} .mg-diff-rows`).getBoundingClientRect(); const box = at?.getBoundingClientRect(); return { said: document.querySelector(`${diff} .mg-diff-at`)?.textContent, inSight: Boolean(box) && box.top >= room.top && box.bottom <= room.bottom + 1, changed: at?.querySelector('[data-kind="removed"], [data-kind="added"]') !== null }; }, diff);
  said(/change 2 of \d+/.test(second ?? '') && /change 1 of \d+/.test(back.said ?? '') && back.inSight && back.changed, `n twice to the second change (${second?.trim()}), p back to the first, in sight`);

  // Side by side: a kept line on both sides, the line taken out beside the line put in.
  await page.click(`${diff} .mg-diff-bar [role="radio"]:has-text("Side by side")`);
  await page.waitForSelector(`${diff} .mg-diff-pair`);
  const sides = await page.evaluate((diff) => {
    const pair = [...document.querySelectorAll(`${diff} .mg-diff-pair`)].find((one) => one.textContent.includes('speed'));
    const [left, right] = pair ? [...pair.querySelectorAll('.mg-diff-side')] : [];
    return { left: left?.dataset.kind, right: right?.dataset.kind, leftWords: left?.querySelector('del')?.textContent, rightWords: right?.querySelector('ins')?.textContent, names: document.querySelector(`${diff} .mg-diff-names`)?.textContent };
  }, diff);
  said(sides.left === 'removed' && sides.right === 'added' && sides.leftWords === '3.0' && sides.rightWords === '3.2' && sides.names === 'BeforeAfter', `side by side: speed taken out at the left beside it put in at the right, each word marked (${sides.leftWords} → ${sides.rightWords})`);
  await page.click(`${diff} .mg-diff-bar [role="radio"]:has-text("One column")`);

  // The code: coloured, numbered, a row at a time.
  const coloured = await page.evaluate((code) => ({ drawn: document.querySelectorAll(`${code} .mg-code-line`).length, keyword: document.querySelector(`${code} .mg-code-line .mg-tok-keyword`)?.textContent, comment: document.querySelector(`${code} .mg-code-line .mg-tok-comment`)?.textContent.startsWith('// Station'), first: document.querySelector(`${code} .mg-code-num`)?.textContent, where: document.querySelector(`${code} .mg-code-where`)?.textContent }), code);
  said(coloured.drawn < 80 && coloured.keyword && coloured.comment && coloured.first === '1' && coloured.where === '600 lines · ts', `the code coloured by language beside its numbers (a keyword "${coloured.keyword}", comments), ${coloured.drawn} rows drawn of 600`);

  // A search, Enter between what it finds.
  await page.focus(`${code} .mg-code-box`);
  await page.keyboard.press('Control+f');
  await page.keyboard.type('check517');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${code} .mg-code-line.is-found mark`, { timeout: 3000 }).catch(() => {});
  const found = await page.evaluate((code) => { const line = document.querySelector(`${code} .mg-code-line.is-found`); const room = document.querySelector(`${code} .mg-code-box`).getBoundingClientRect(); const box = line?.getBoundingClientRect(); return { num: line?.querySelector('.mg-code-num')?.textContent, said: document.querySelector(`${code} .mg-code-found`)?.textContent, inSight: Boolean(box) && box.top >= room.top && box.bottom <= room.bottom + 1 }; }, code);
  said(found.num === '518' && found.said === '1 of 1' && found.inSight, `Ctrl+F and Enter bring line ${found.num} into sight with what it found marked (${found.said})`);
  await page.keyboard.press('Escape');

  // Edited in place: typing, Tab indenting the lines chosen, undo taking it back.
  await page.click(`${code} .mg-code-bar [role="radio"]:has-text("Edit")`);
  await page.waitForSelector(`${code} .mg-code-area`);
  await page.evaluate((code) => { const area = document.querySelector(`${code} .mg-code-area`); area.focus(); area.setSelectionRange(0, 0); document.querySelector(`${code} .mg-code-box`).scrollTop = 0; }, code);
  await page.keyboard.type('// Kept by the line lead.\n');
  await frames();
  const typedLine = await page.evaluate((code) => [...document.querySelectorAll(`${code} .mg-code-line`)].find((one) => one.querySelector('.mg-code-num')?.textContent === '1')?.querySelector('.mg-code-text')?.textContent, code);
  await page.evaluate((code) => document.querySelector(`${code} .mg-code-area`).setSelectionRange(0, 30), code);
  await page.keyboard.press('Tab');
  await frames();
  const tabbed = await page.evaluate((code) => document.querySelector(`${code} .mg-code-area`).value.split('\n').slice(0, 2), code);
  await page.keyboard.press('Control+z');
  await frames();
  const undone = await page.evaluate((code) => document.querySelector(`${code} .mg-code-area`).value.split('\n').slice(0, 2), code);
  const aligned = await page.evaluate((code) => { const area = document.querySelector(`${code} .mg-code-area`); const text = [...document.querySelectorAll(`${code} .mg-code-line .mg-code-text`)][0]; return Math.abs(parseFloat(getComputedStyle(area).paddingLeft) + area.getBoundingClientRect().left - text.getBoundingClientRect().left) < 1; }, code);
  said(typedLine === '// Kept by the line lead.' && tabbed[0] === '  // Kept by the line lead.' && tabbed[1].startsWith('  // Station 1') && undone[0] === '// Kept by the line lead.' && aligned, `typed in place, coloured as typed; Tab indents both lines chosen, Ctrl+Z takes it back; the box's letters over the coloured ones`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.click(`${code} .mg-code-bar [role="radio"]:has-text("Read")`);
  await page.mouse.move(700, 845);
  await frames();
  await pictures.look(page, 'changes-views', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Compare the same strip of screen at rest, partway across and at the end, even when
  // tab stops make the words much wider than their character count suggests.
  await page.click(`${code} .mg-code-bar [role="radio"]:has-text("Edit")`);
  const area = page.locator(`${code} .mg-code-area`);
  const box = page.locator(`${code} .mg-code-box`);
  await area.fill(['const value = 123; '.repeat(40), '\t'.repeat(130) + 'end', 'return value;'].join('\n'));
  await frames();
  for (const mode of ['Edit', 'Read']) {
    if (mode === 'Read') await page.click(`${code} .mg-code-bar [role="radio"]:has-text("Read")`);
    else await area.evaluate((el) => el.select());
    await box.evaluate((el) => { el.scrollLeft = 0; });
    await frames();
    const { x, y, width, height } = await page.locator(`${code} .mg-code-num`).first().boundingBox();
    const clip = { x: Math.ceil(x), y: Math.ceil(y), width: Math.floor(width) - 1, height: Math.floor(height * 3) - 1 };
    const strips = [];
    for (const fraction of [0, 0.5, 1]) {
      const left = await box.evaluate((el, fraction) => {
        el.scrollLeft = fraction * (el.scrollWidth - el.clientWidth);
        return el.scrollLeft;
      }, fraction);
      await frames();
      const pixels = readPng(await page.screenshot({ clip })).data;
      strips.push({ left, pixels });
    }
    said(strips[1].left > 0 && strips[2].left > strips[1].left && strips.every(({ pixels }) => Buffer.from(pixels).equals(Buffer.from(strips[0].pixels))),
      `${mode}: line number pixels stay fixed at ${strips.map(({ left }) => left).join(', ')} px across`);
  }

  await page.click(`${code} .mg-code-bar [role="radio"]:has-text("Edit")`);
  // Type in the middle of a long identifier, with the caret in the last 28 px.
  await area.fill('a'.repeat(180));
  await box.evaluate(el => el.style.width = '420px');
  await frames();
  const gap = () => box.evaluate(el => {
    const ink = el.querySelector('.mg-code-text > span');
    const range = document.createRange();
    const walker = document.createTreeWalker(ink, NodeFilter.SHOW_TEXT);
    let offset = el.querySelector('textarea').selectionEnd;
    while (walker.nextNode() && offset > walker.currentNode.length) offset -= walker.currentNode.length;
    range.setStart(walker.currentNode, offset);
    range.collapse(true);
    return el.getBoundingClientRect().left + el.clientLeft + el.clientWidth - range.getBoundingClientRect().left;
  });
  await area.evaluate(el => el.setSelectionRange(90, 90));
  await box.evaluate((el, delta) => el.scrollLeft += delta, 14 - await gap());
  await page.keyboard.type('x');
  await frames();
  const distance = await gap();
  const masked = () => box.locator('.mg-code-text').first().evaluate(el => getComputedStyle(el).maskImage !== 'none');
  await box.screenshot({ path: 'test/out/caret.png', caret: 'initial' });
  said(distance >= 0 && distance < 28 && (await area.inputValue())[90] === 'x' && !await masked(),
    `letters stay clear beside the caret ${distance}px from the right edge`);
  await area.blur();
  await frames();
  said(await masked(), 'the fade returns when the editor loses focus');

  // The textarea's selection is separate from the page's. Check before scrolling too,
  // so a scroll cannot hide a missed selectionchange.
  const line = 'const station = schedule.nextStation; '.repeat(4);
  const stride = line.length + 1;
  await area.fill(Array(5).fill(line).join('\n'));
  const chosen = async (name, clearLines) => {
    for (const offset of [null, 100, 0]) {
      if (offset !== null) await box.evaluate((el, x) => { el.scrollLeft = x; }, offset);
      await frames();
      const ok = await box.evaluate((el, clearLines) => {
        const left = el.scrollLeft > 1;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        const rows = [...el.querySelectorAll('.mg-code-text')];
        return rows.length === 5 && rows.every((row, i) => {
          const fade = !clearLines.includes(i + 1);
          return row.hasAttribute('data-before') === (fade && left) &&
            row.hasAttribute('data-after') === (fade && right) &&
            (getComputedStyle(row).maskImage !== 'none') === fade;
        });
      }, clearLines);
      said(ok, `${name}, ${offset === null ? 'before scrolling' : offset + 'px across'}: clear lines ${clearLines.join(', ') || 'none'}`);
    }
  };
  await area.evaluate((el, at) => el.setSelectionRange(at, at), stride + 12);
  await page.keyboard.press('Shift+ArrowRight');
  await chosen('part of a line', [2]);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await chosen('several lines', [2, 3, 4]);
  await page.keyboard.press('Control+a');
  await chosen('select all', [1, 2, 3, 4, 5]);
  await area.evaluate((el, at) => el.setSelectionRange(at, at), 3 * stride);
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('Shift+ArrowUp');
  await chosen('backwards to a line boundary', [2, 3]);
  const firstRow = await box.locator('.mg-code-text').first().boundingBox();
  await page.mouse.move(firstRow.x + 20, firstRow.y + firstRow.height / 2);
  await page.mouse.down();
  await page.mouse.move(firstRow.x + 150, firstRow.y + firstRow.height * 2.5, { steps: 6 });
  await page.mouse.up();
  await chosen('drag', [1, 2, 3]);
  await page.keyboard.press('ArrowRight');
  await chosen('caret alone', [3]);
  await area.blur();
  await chosen('editor left', []);

  await area.fill(['const description = station.name + station.location + station.status;'.repeat(3), 'return description;'].join('\n'));
  await box.evaluate(el => el.style.width = '420px');
  await cutBox(page, box, 'code', said, true);
  await page.click(`${code} .mg-code-bar [role='radio']:has-text('Read')`);
  await page.evaluate(() => document.documentElement.dataset.tier = 'flat');
  await box.evaluate(el => el.style.width = '420px');
  await cutBox(page, box, 'code', said, false);

  // A match at the edge and a native selection must remain clear.
  await box.evaluate(el => { el.style.width = '420px'; el.scrollLeft = 0; el.focus(); });
  await page.keyboard.press('Control+f');
  await page.locator(`${code} .mg-code-find-field`).fill('location');
  await box.locator('mark').first().waitFor();
  await frames();
  const words = box.locator('.mg-code-text').first();
  const clear = () => words.evaluate(el => getComputedStyle(el).maskImage === 'none');
  said(await clear(), 'the fade gives way to a search match at the right edge');
  await page.keyboard.press('Escape');
  await frames();
  said(!await clear(), 'the fade returns once the match is gone');
  await words.evaluate(el => window.getSelection().selectAllChildren(el));
  await frames();
  said(await clear(), 'the selection stays clear up to the edge');

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('changes'));
