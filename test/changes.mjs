// What a change changed and a text of code (decision 0087), on the demo's Changes (Alt+Shift+D): the difference in one
// column with each line's numbers and mark, the words that changed marked, kept runs folded and a fold opened; n and p
// from change to change; side by side; the code coloured by language beside its numbers, drawn a row at a time, a
// search with Enter between what it finds; edited in place, Tab indenting the lines chosen and undo taking it back. Its
// shot `changes-views` is held to a baseline. A piece of a file numbered from the line each side begins at
// (moonglass-391), on a page of its own, in both layouts. The pieces of one file inside DiffPieces (moonglass-397) are
// `piecewalk.mjs`'s.
//
//   node test/changes.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
import { cutBox } from './cutbox.mjs';
import { readPng } from '../src/check/png.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { walkPieces } from './piecewalk.mjs';

const address = await ownPage();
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

  const names = page.locator(`${diff} .mg-diff-names`);
  const header = async () => names.evaluate(el => {
    const rows = el.nextElementSibling;
    const top = rows.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top;
    const described = el.ariaHidden === 'true' && rows.getAttribute('aria-description') === 'Lines taken out are from The example, lines put in from Yours.';
    return { top, described, height: el.getBoundingClientRect().height };
  });
  const single = await header();
  said(await names.textContent() === '− The example+ Yours', 'one column names both texts with their marks');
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
  await page.waitForFunction(diff => document.querySelector(`${diff} .mg-diff-at`)?.textContent.includes('change 1 of ') &&
    document.querySelector(`${diff} .mg-diff-row.is-at`), diff, { timeout: 3000 });
  const back = await page.evaluate((diff) => { const at = document.querySelector(`${diff} .mg-diff-row.is-at`); const room = document.querySelector(`${diff} .mg-diff-rows`).getBoundingClientRect(); const box = at?.getBoundingClientRect(); return { said: document.querySelector(`${diff} .mg-diff-at`)?.textContent, inSight: Boolean(box) && box.top >= room.top && box.bottom <= room.bottom + 1, changed: at?.querySelector('[data-kind="removed"], [data-kind="added"]') !== null }; }, diff);
  said(/change 2 of \d+/.test(second ?? '') && /change 1 of \d+/.test(back.said ?? '') && back.inSight && back.changed, `n twice to the second change (${second?.trim()}), p back to the first, in sight`);

  // Side by side: a kept line on both sides, the line taken out beside the line put in.
  await page.click(`${diff} .mg-diff-bar [role="radio"]:has-text("Side by side")`);
  await page.waitForSelector(`${diff} .mg-diff-pair`);
  const paired = await header();
  said(single.described && paired.described && single.height === paired.height && single.top === paired.top,
    `both layouts describe the rows once and keep them at ${single.top}px under a ${single.height}px line`);
  const sides = await page.evaluate((diff) => {
    const pair = [...document.querySelectorAll(`${diff} .mg-diff-pair`)].find((one) => one.textContent.includes('speed'));
    const [left, right] = pair ? [...pair.querySelectorAll('.mg-diff-side')] : [];
    return { left: left?.dataset.kind, right: right?.dataset.kind, leftWords: left?.querySelector('del')?.textContent, rightWords: right?.querySelector('ins')?.textContent, names: document.querySelector(`${diff} .mg-diff-names`)?.textContent };
  }, diff);
  said(sides.left === 'removed' && sides.right === 'added' && sides.leftWords === '3.0' && sides.rightWords === '3.2' && sides.names === 'The exampleYours', `side by side: speed taken out at the left beside it put in at the right, each word marked (${sides.leftWords} → ${sides.rightWords})`);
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
  await page.waitForSelector(`${code} .mg-code-area`, { state: 'detached' });
  await names.evaluate(el => el.parentElement.scrollIntoView({ block: 'start' }));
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
    // The switch can still be gliding when the editor has gone. Let the box settle
    // before sampling even its rounded corner, then keep that same screen clip.
    await page.waitForFunction(([code, editing]) => {
      const root = document.querySelector(code);
      return !!root.querySelector('.mg-code-area') === editing && root.querySelectorAll('.mg-code-num').length === 3 &&
        !root.getAnimations({ subtree: true }).some(animation => animation.playState === 'running');
    }, [code, mode === 'Edit'], { timeout: 3000 });
    let clip;
    const strips = [];
    for (const fraction of [0, 0.5, 1]) {
      const left = await box.evaluate((el, fraction) => {
        const target = Math.round(fraction * (el.scrollWidth - el.clientWidth));
        el.scrollLeft = target;
        return target;
      }, fraction);
      await page.waitForFunction(async ([code, left]) => {
        const el = document.querySelector(`${code} .mg-code-box`);
        const number = el.querySelector('.mg-code-num');
        const before = number.getBoundingClientRect();
        await new Promise(requestAnimationFrame);
        const after = number.getBoundingClientRect();
        return number.isConnected && el.scrollLeft === left && el.style.getPropertyValue('--mg-code-left') === left + 'px' &&
          before.x === after.x && before.y === after.y && before.width === after.width && before.height === after.height;
      }, [code, left], { timeout: 3000 });
      if (!clip) {
        const { x, y, width, height } = await box.locator('.mg-code-num').first().boundingBox();
        clip = { x: Math.ceil(x), y: Math.ceil(y), width: Math.floor(width) - 1, height: Math.floor(height * 3) - 1 };
      }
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
      if (offset === null) await frames();
      else {
        await box.evaluate((el, x) => { el.scrollLeft = x; }, offset);
        await page.waitForFunction(([code, x]) => {
          const el = document.querySelector(`${code} .mg-code-box`);
          return el.scrollLeft === x && el.style.getPropertyValue('--mg-code-left') === x + 'px';
        }, [code, offset], { timeout: 3000 });
      }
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

  // Long lines in a box of their own.
  const fixture = await build({
    bundle: true, write: false,
    stdin: { resolveDir: process.cwd(), contents: `
      import { h, render } from 'preact';
      import { DiffView } from './src/preact/diff.tsx';
      const host = document.body.appendChild(document.createElement('div'));
      host.id = 'wrapped';
      host.style.cssText = 'position:fixed;inset:0 auto auto 0;background:var(--mg-bg);z-index:9999';
      window.compareLines = ({width, ...props}) => {
        host.style.width = width + 'px';
        render(h(DiffView, {label:'Revision', ...props}), host);
      };
    ` },
  });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  const sample = (after) => [
    'Start',
    'clear '.repeat(39) + (after ? 'green' : 'white'),
    `The ${after ? 'first' : 'last'} train leaves the station at ${after ? 'nine' : 'six'} and arrives at the harbour just before ${after ? 'midnight' : 'noon'}.`,
    'identifier ' + (after ? 'y' : 'x').repeat(300),
    '東京\t駅前\t'.repeat(12) + (after ? 'east' : 'west'),
    'End',
  ].join('\n');
  const room = page.locator('#wrapped .mg-diff-rows');
  const step = async key => {
    const before = await page.evaluate(() => document.querySelector('#wrapped .mg-diff-at')?.textContent);
    if (key.startsWith('The')) await page.locator(`#wrapped [aria-label="${key}"]`).click();
    else await room.press(key);
    await page.waitForFunction(before => {
      const at = document.querySelector('#wrapped .mg-diff-at');
      return at && at.textContent !== before && document.querySelector('#wrapped .is-at del');
    }, before, { timeout: 3000 });
  };
  for (const colorScheme of ['dark', 'light']) {
    await page.evaluate(mode => {
      if (mode === 'light') document.documentElement.dataset.light = 'true';
      else delete document.documentElement.dataset.light;
    }, colorScheme);
    for (const layout of ['one', 'side']) for (const width of [900, 360]) {
      await page.evaluate(props => window.compareLines(props), { width, layout, older: sample(false), newer: sample(true) });
      await frames();
      const checks = await room.evaluate(el => {
        const rows = [...el.querySelectorAll('.mg-diff-row')];
        const rect = node => node.getBoundingClientRect();
        const lines = [...el.querySelectorAll('[data-kind]:not([data-kind="same"])')];
        const fits = lines.map(line => {
          const text = line.querySelector('.mg-diff-text');
          const range = document.createRange();
          range.selectNodeContents(text);
          return [...range.getClientRects()].every(r => r.left >= rect(line).left && r.right <= rect(line).right + 0.5 &&
            r.right <= rect(el).left + el.clientWidth + 1 && r.bottom <= rect(line).bottom + 1) &&
            rect(line.querySelector('.mg-diff-num')).top === rect(text).top &&
            rect(line.querySelector('.mg-diff-mark')).top === rect(text).top;
        });
        return {
          fits, marks: el.querySelectorAll('ins, del').length,
          level: rect(rows[0]).height === 20 && rows.every((row, i) =>
            (!i || rect(rows[i - 1]).bottom === rect(row).top) &&
            [...row.querySelectorAll('.mg-diff-side')].every(side => rect(side).top === rect(row).top && rect(side).height === rect(row).height)),
        };
      });
      const where = [colorScheme, layout, width].join(' ');
      for (const [i, name] of ['last word', 'three changes', 'long identifier', 'tabs and wide letters'].entries())
        said(checks.fits[2 * i] && checks.fits[2 * i + 1], `${where} keeps both versions inside their columns for ${name}`);
      said(checks.level && checks.marks === 10, `${where} keeps rows level and all five edits marked`);
    }
  }

  for (const layout of ['one', 'side']) {
    const file = word => ['start', 'station '.repeat(140) + word, 'middle', 'platform '.repeat(140) + word, 'end'].join('\n');
    await page.evaluate(props => window.compareLines(props), { width: 360, layout, older: file('west'), newer: file('east'), tall: '160px' });
    await frames();
    for (const key of ['n', 'F7', 'p', 'The next change', 'The change before']) {
      await step(key);
      said(await room.evaluate(el => {
        const word = el.querySelector('.is-at del')?.getClientRects()[0];
        const box = el.getBoundingClientRect();
        return word && word.top >= box.top && word.bottom <= box.bottom && word.right <= box.right;
      }), `${layout} brings the first marked word into sight by ${key}`);
    }
  }

  // Jump past a tabbed line whose measured height is much greater than its estimate.
  // The following rows are short, so count back from the end to land 7 px into line 101.
  const kept = Array.from({ length: 200 }, (_, k) => k === 95 ? '\t'.repeat(120) + 'end' : String(k)).join('\n');
  await page.evaluate(text => window.compareLines({ width: 360, layout: 'one', around: 200, older: text, newer: 'changed' + text, tall: '160px' }), kept);
  await room.evaluate(el => { el.scrollTop = 0; });
  await frames();
  const before = await room.evaluate(el => {
    el.scrollTop = el.scrollHeight - 2000 + 7;
    return el.scrollHeight;
  });
  await page.waitForFunction(before => document.querySelector('#wrapped .mg-diff-rows').scrollHeight > before,
    before, { timeout: 3000 });
  const stable = await room.evaluate(el => {
    const words = [...el.querySelectorAll('.mg-diff-text')];
    const line = words.find(node => node.textContent === '100');
    const tabs = words.find(node => node.textContent.endsWith('end'));
    if (!line || !tabs) return {};
    getSelection().selectAllChildren(tabs);
    return { height: el.scrollHeight, top: line.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop, copied: getSelection().toString() };
  });
  said(stable.height > before && stable.top === -7, 'measuring tabs above the first visible line keeps it seven pixels into the box');
  said(stable.copied === '\t'.repeat(120) + 'end', 'the wrapped tabs still copy as a single line');

  // End must reach the last line even if measuring a row interrupts native smooth scrolling.
  const large = Array.from({ length: 20000 }, (_, i) => i % 100 === 50 ? 'x'.repeat(2000) : 'Line ' + (i + 1)).join('\n');
  await page.evaluate(text => window.compareLines({ width: 900, layout: 'side', around: 20000, older: text, newer: 'changed' + text, tall: '440px' }), large);
  await room.evaluate(el => { el.scrollTop = 0; });
  await frames();
  await room.press('End');
  const reached = await page.waitForFunction(() => {
    const box = document.querySelector('#wrapped .mg-diff-rows');
    const last = box.querySelector('.mg-diff-row:last-child');
    return last?.textContent.includes('Line 20000') && Math.abs(last.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom) < 2;
  }, null, { timeout: 3000 }).catch(() => null);
  said(Boolean(reached), 'End shows the last of 20,000 lines with 200 long ones');

  // The app can keep code on one line. A single horizontal scroll moves both columns.
  const scrollFile = (word, count) => [
    'clear '.repeat(count) + word, 'middle', 'track '.repeat(18) + word,
    ...Array.from({ length: 150 }, (_, i) => i === 130 ? 'x'.repeat(900) : String(i)),
  ].join('\n');
  const compare = async (layout, count, head = '') => {
    await page.evaluate(props => window.compareLines(props), {
      layout, long: 'scroll', width: 360, tall: '180px', around: 200, head,
      older: scrollFile('white', count), newer: scrollFile('green', count),
    });
    await frames();
  };
  const positions = () => room.evaluate(el => {
    const rect = node => node.getBoundingClientRect();
    const marks = [...el.querySelectorAll('del, ins')].slice(0, 2);
    return {
      left: el.scrollLeft, width: el.scrollWidth,
      short: [...el.querySelectorAll('.mg-diff-row')].every(row => rect(row).height === 20),
      far: !el.textContent.includes('x'.repeat(900)),
      gutters: marks.map(mark => rect(mark.closest('[data-kind]').querySelector('.mg-diff-mark')).left),
      offsets: marks.map(mark => rect(mark).left - rect(mark.closest('.mg-diff-text')).left),
      fades: marks.map(mark => getComputedStyle(mark.closest('.mg-diff-text')).maskImage !== 'none'),
      visible: marks.length === 2 && marks.every(mark => {
        const text = rect(mark.closest('.mg-diff-text'));
        return rect(mark).left >= text.left + 28 && rect(mark).right <= text.right;
      }),
    };
  });
  const client = await page.context().newCDPSession(page);
  for (const layout of ['one', 'side']) {
    await compare(layout, 39);
    const start = await positions();
    said(start.visible && start.short && start.left > 0 && start.fades.every(Boolean), `${layout} scrolls to the last word on opening with the cut left edge faded`);
    said(start.far && start.width > 6400 && start.width < 6800, `${layout} includes the undrawn 900-letter line in its width`);
    const checkMove = async (how, move, direction) => {
      const before = await positions();
      await move();
      await page.waitForFunction(([left, sign]) => (document.querySelector('#wrapped .mg-diff-rows').scrollLeft - left) * sign > 0,
        [before.left, direction], { timeout: 800 }).catch(() => {});
      await frames();
      const now = await positions();
      const delta = now.left - before.left;
      said(delta * direction > 0 && now.gutters.join() === start.gutters.join() && now.offsets.length === 2 &&
        now.offsets.every((x, i) => Math.abs(x - before.offsets[i] + delta) < 1), `${layout} moves both texts together by ${how} with fixed gutters`);
    };
    await checkMove('Left', () => room.press('ArrowLeft'), -1);
    await checkMove('Right', () => room.press('ArrowRight'), 1);
    await room.hover();
    await checkMove('wheel', () => page.mouse.wheel(-240, 0), -1);
    const { x, y } = await room.boundingBox();
    await checkMove('touch', async () => {
      const touch = (type, dx) => client.send('Input.dispatchTouchEvent', { type, touchPoints: dx ? [{ x: x + dx, y: y + 14 }] : [] });
      await touch('touchStart', 100);
      for (const dx of [130, 160, 180, 181, 182]) {
        await touch('touchMove', dx);
        await frames();
      }
      await touch('touchEnd');
    }, -1);
    const own = await positions();
    await compare(layout, 39, 'Code');
    said(own.left > 0 && (await positions()).left === own.left && own.fades.every(Boolean), `${layout} keeps a person's position and fades after a redraw`);
    await compare(layout, 33);
    const fresh = await positions();
    said(fresh.visible && fresh.short && fresh.left > 0, `${layout} reveals a new text's first edit`);
    for (const key of ['n', 'F7', 'p', 'The next change', 'The change before']) {
      await room.evaluate(el => { el.scrollLeft = 0; });
      await step(key);
      said(await room.evaluate(el => {
        const mark = el.querySelector('.is-at del');
        if (!mark) return false;
        const word = mark.getBoundingClientRect();
        const text = mark.closest('.mg-diff-text').getBoundingClientRect();
        return el.scrollLeft > 0 && word.left >= text.left && word.right <= text.right;
      }), `${layout} scrolls sideways to the edit by ${key}`);
    }
  }
  await room.evaluate(el => { el.scrollLeft = 0; });
  await compare('one', 33);
  said((await positions()).left > 0 && (await positions()).visible, 'changing just the layout reveals the first edit again');
  await client.detach();

  // In one column an insertion can leave every word of the removed line unchanged.
  await page.evaluate(prefix => window.compareLines({
    width: 360, layout: 'one', long: 'scroll', older: prefix, newer: prefix + 'extra',
  }), 'clear '.repeat(39));
  await frames();
  const insertion = await room.evaluate(el => {
    const mark = el.querySelector('ins');
    const text = mark.closest('.mg-diff-text').getBoundingClientRect();
    const word = mark.getBoundingClientRect();
    return word.left > text.left && word.right <= text.right;
  });
  said(insertion, 'an insertion at the end of a long line is visible on opening');

  const keys = page.locator('#wrapped .mg-diff-names');
  said(await keys.textContent() === '− Before+ After', 'the default names in one column');
  const longNames = ['W'.repeat(40), 'M'.repeat(40)];
  await page.evaluate(names => {
    document.querySelector('#wrapped').style.setProperty('--mg-size', '1.2');
    window.compareLines({ width: 320, layout: 'one', long: 'scroll', tall: '100px', names,
      older: 'old'.repeat(100) + '\nrow'.repeat(20), newer: 'new'.repeat(100) + '\nrow'.repeat(20), around: 30 });
  }, longNames);
  await frames();
  const beforeScroll = await keys.boundingBox();
  await room.evaluate(el => el.scrollTo(80, 60));
  await page.waitForFunction(() => {
    const room = document.querySelector('#wrapped .mg-diff-rows');
    return room.scrollTop > 0 && room.scrollLeft > 0;
  }, null, { timeout: 3000 });
  const narrow = await keys.evaluate(el => [...el.children].every(tag => {
    const style = getComputedStyle(tag);
    const line = el.nextElementSibling.querySelector('[data-kind="' + tag.dataset.kind + '"]');
    return tag.clientWidth === 157 && tag.scrollWidth > tag.clientWidth && style.textOverflow === 'ellipsis' &&
      style.fontSize === '13.8px' && style.backgroundColor === getComputedStyle(line).backgroundColor;
  }));
  said(narrow && JSON.stringify(beforeScroll) === JSON.stringify(await keys.boundingBox()),
    'at 320px with the largest type both names share the room, end in dots and stay over scrolling rows on matching grounds');
  for (const [i, name] of longNames.entries()) {
    await keys.locator('span').nth(i).hover();
    await page.locator('.mg-tip').getByText(name, { exact: true }).waitFor({ timeout: 3000 });
  }
  said(true, 'both tips show the whole name');

  // A piece of a file (moonglass-391): each side numbered from the line it begins at. The words hold no digit, so a
  // digit copied would be a number's.
  await page.evaluate(() => {
    document.querySelector('#wrapped').style.removeProperty('--mg-size');
    delete document.documentElement.dataset.light;
    document.documentElement.dataset.tier = 'full';
    getSelection().removeAllRanges();
  });
  const platforms = [...'abcdefghijkl'].map((letter) => `platform ${letter} is clear`);
  const piece = {
    older: ['the depot opens', 'speed = slow', ...platforms, 'the depot shuts'].join('\n'),
    newer: ['the depot opens', 'speed = quick', 'lamp = lit', ...platforms, 'the depot shuts'].join('\n'),
  };
  const showPiece = (props) => page.evaluate((props) => {
    window.chosen ??= [];
    window.compareLines({
      ...props, onLine: (place) => window.chosen.push(`${place.side} ${place.line}`),
      notes: [{ side: 'newer', line: props.noted, says: '1 comment', under: 'A word on the lamp' }],
    });
  }, { ...piece, ...props });
  // Each drawn row's two numbers, older first, in either layout.
  const numbers = () => room.evaluate((el) => [...el.querySelectorAll('.mg-diff-line, .mg-diff-pair')].map((row) =>
    row.matches('.mg-diff-pair')
      ? [...row.children].map((side) => side.querySelector('.mg-diff-num')?.textContent ?? '').join('/')
      : [...row.querySelectorAll('.mg-diff-num')].map((num) => num.textContent).join('/')));
  const cut = () => room.evaluate((el) => [...el.querySelectorAll('.mg-diff-num')].filter((num) => {
    const words = [...num.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
    if (!words) return false;
    const range = document.createRange();
    range.selectNodeContents(words);
    const style = getComputedStyle(num);
    const room = num.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return range.getBoundingClientRect().width > room + 0.5 || num.scrollWidth > num.clientWidth;
  }).map((num) => num.textContent));
  const expected = (layout, older, newer) => {
    const rest = Array.from({ length: 13 }, (_, k) => `${older + 2 + k}/${newer + 3 + k}`);
    const changed = layout === 'one' ? [`${older + 1}/`, `/${newer + 1}`, `/${newer + 2}`] : [`${older + 1}/${newer + 1}`, `/${newer + 2}`];
    return [`${older}/${newer}`, ...changed, ...rest].join();
  };

  for (const [older, newer, widths] of [[40, 43, [900]], [998, 998, [900, 360]]])
    for (const layout of ['one', 'side']) for (const width of widths) {
      const where = `from ${older} and ${newer}, ${layout}, ${width}px`;
      await showPiece({ key: where, layout, width, olderFrom: older, newerFrom: newer, noted: newer + 2, tall: '600px' });
      await frames();
      const folded = await numbers();
      const narrow = await cut();
      await page.locator('#wrapped .mg-diff-fold').click();
      await frames();
      const all = await numbers();
      said(folded.length < all.length && all.join() === expected(layout, older, newer),
        `${where}: the first, removed, added and last lines and a fold opened are numbered as in the file (${all.slice(0, 4).join(' ')} … ${all.at(-1)})`);
      const wide = [...narrow, ...await cut()];
      said(wide.length === 0, `${where}: every number fits its cell (${wide.join(', ') || 'none cut'})`);
    }

  for (const layout of ['one', 'side']) {
    await showPiece({ key: `say ${layout}`, layout, width: 900, olderFrom: 40, newerFrom: 43, noted: 45, around: 30, tall: '600px' });
    await frames();
    const thread = await room.evaluate((el) => {
      const under = el.querySelector('.mg-diff-under');
      const marked = [...el.querySelectorAll('.mg-diff-note')].map((mark) => mark.parentElement);
      const row = marked[0]?.closest('.mg-diff-row');
      return {
        marked: marked.map((num) => num.textContent).join(), label: under?.getAttribute('aria-label'),
        under: !!row && !!under && Math.abs(under.getBoundingClientRect().top - row.getBoundingClientRect().bottom) < 1.5,
      };
    });
    said(thread.marked === '45' && thread.label === 'Line 45' && thread.under, `${layout}: the mark and the thread stand at the line numbered 45 (${thread.marked}, ${thread.label})`);
    await page.evaluate(() => { window.chosen = []; });
    // The older text has a line 45 too; the marked one is the newer’s.
    await page.locator('#wrapped .mg-diff-num.is-pressed-for:has(.mg-diff-note)').click();
    await room.focus();
    await room.press('Home');
    for (let k = 0; k < (layout === 'one' ? 3 : 2); k++) await room.press('ArrowDown');
    await frames();
    const spoken = await page.locator('#wrapped .mg-list-voice').textContent();
    await room.press('Enter');
    await page.locator('#wrapped .mg-diff-num.is-pressed-for', { hasText: /^41$/ }).click();
    const told = (await page.evaluate(() => window.chosen)).join();
    said(told === 'newer 45,newer 45,older 41' && spoken.startsWith('Line 45'), `${layout}: a press and Enter tell 45, a removed line its older number (${told}), and it is said "${spoken}"`);
    const copied = await room.evaluate((el) => {
      // The thread's words are the app's own, not a line of either text.
      getSelection().selectAllChildren(el);
      const text = getSelection().toString();
      getSelection().removeAllRanges();
      return text;
    });
    said(copied.includes('lamp = lit') && !/\d/.test(copied), `${layout}: lines copied hold their words alone, no numbers`);
    // Drawn again with the same texts and numbers, as an app does at any change of its own.
    const again = { key: `again ${layout}`, layout, width: 900, olderFrom: 40, newerFrom: 43, noted: 45, around: 30, tall: '120px' };
    await showPiece(again);
    await frames();
    await room.evaluate((el) => { el.scrollTop = 130; });
    await frames();
    await room.focus();
    await room.press('ArrowDown');
    await frames();
    const state = () => room.evaluate((el) => `${el.scrollTop} ${el.querySelector('.is-line .mg-diff-num:not(:empty)')?.textContent}`);
    const was = await state();
    await showPiece({ ...again, head: 'Again' });
    await frames();
    const now = await state();
    said(now === was && !was.startsWith('0 ') && !was.endsWith('undefined'), `${layout}: drawn again, the chosen line and the scroll place stay (${was}, then ${now})`);
  }

  // The piece in both layouts, one over the other, for whoever looks at the work.
  await showPiece({ key: 'seen one', layout: 'one', width: 900, olderFrom: 40, newerFrom: 43, noted: 45, tall: '600px' });
  await frames();
  await page.evaluate(() => {
    const copy = document.querySelector('#wrapped').cloneNode(true);
    copy.id = 'piece-one';
    copy.style.cssText += ';position:static;margin-bottom:16px';
    const both = document.body.appendChild(document.createElement('div'));
    both.id = 'piece';
    both.style.cssText = 'position:fixed;left:0;top:0;width:924px;box-sizing:border-box;padding:12px;background:var(--mg-bg);z-index:10000';
    both.append(copy);
  });
  await showPiece({ key: 'seen side', layout: 'side', width: 900, olderFrom: 40, newerFrom: 43, noted: 45, tall: '600px' });
  await frames();
  await page.evaluate(() => document.querySelector('#piece').append(document.querySelector('#wrapped')));
  await page.evaluate(() => { document.querySelector('#wrapped').style.position = 'static'; });
  await page.mouse.move(1400, 845);
  await frames();
  await page.locator('#piece').screenshot({ path: 'test/out/diff-piece.png' });
  await page.evaluate(() => document.querySelector('#piece').remove());

  await walkPieces(page, said, frames);

  // After Esc, Tab goes on past the code (moonglass-375), on a page of its own with something before and after the box.
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const own = await build({
    bundle: true, write: false,
    stdin: { resolveDir: process.cwd(), contents: `
      import { h, render } from 'preact';
      import { CodeView } from './src/preact/code.tsx';
      const host = document.body.appendChild(document.createElement('div'));
      host.id = 'esc';
      host.style.cssText = 'position:fixed;left:40px;top:40px;width:520px;padding:16px;display:grid;gap:12px;justify-items:start;background:var(--mg-bg);z-index:9999';
      window.hints = 0;
      window.showCode = (props) => {
        render(null, host);
        render([
          h('button', { type: 'button', class: 'mg-button', id: 'esc-before' }, 'Before'),
          h('div', { style: 'justify-self:stretch' }, h(CodeView, { label: 'The script', editable: true, tall: '160px', ...props })),
          h('button', { type: 'button', class: 'mg-button', id: 'esc-after', onClick: () => window.hints++ }, 'Hint'),
        ], host);
      };
    ` },
  });
  await page.addScriptTag({ content: own.outputFiles[0].text });
  const script = Array.from({ length: 60 }, (_, i) => `const station${i + 1} = ${i + 1};`).join('\n');
  const show = async (props = {}) => {
    await page.evaluate((props) => window.showCode(props), { text: script, find: false, ...props });
    await frames();
  };
  const writing = page.locator('#esc .mg-code-area');
  const codeBox = page.locator('#esc .mg-code-box');
  const holds = () => page.evaluate(() => {
    const el = document.activeElement;
    return el?.matches('.mg-code-area') ? 'code' : el?.matches('.mg-code-box') ? 'box' : el?.id || el?.getAttribute('aria-label') || el?.textContent || el?.tagName;
  });
  const state = () => writing.evaluate((el) => ({ value: el.value, from: el.selectionStart, to: el.selectionEnd, top: el.closest('.mg-code-box').scrollTop }));
  const caret = async (from, to = from, top = 0) => {
    await writing.click({ position: { x: 60, y: 8 } });
    await writing.evaluate((el, [from, to, top]) => { el.setSelectionRange(from, to); el.closest('.mg-code-box').scrollTop = top; }, [from, to, top]);
    await frames();
  };
  const press = async (...keys) => {
    const seen = [];
    for (const key of keys) {
      await page.keyboard.press(key);
      await frames();
      seen.push(await holds());
    }
    return seen;
  };

  await show();
  await caret(0);
  const onward = await press('Escape', 'Tab', 'Enter');
  said(onward.join() === 'box,esc-after,esc-after' && await page.evaluate(() => window.hints) === 1 && (await state()).value === script,
    `Esc, Tab, Enter presses the button under the code and writes nothing (${onward.join(', ')})`);
  const returned = await press('Shift+Tab', 'Tab');
  said(returned[0] === 'code' && returned[1] === 'code' && (await state()).value !== script, `Shift+Tab from that button goes back into the code, where Tab indents (${returned.join(', ')})`);

  await show();
  await caret(0);
  const backward = await press('Escape', 'Shift+Tab', 'Tab');
  said(backward.join() === 'box,esc-before,code', `Esc and Shift+Tab goes to the thing before, and Tab from there into the code (${backward.join(', ')})`);

  // Enter goes back, with the chosen words and the scrolling as they were.
  await show();
  const at = script.indexOf('station30');
  await caret(at, at + 9, 400);
  await press('Escape');
  const left30 = await state();
  const entered = await press('Enter');
  const after = await state();
  said(entered[0] === 'code' && after.value === script && after.from === at && after.to === at + 9 && left30.top === 400 && after.top === 400,
    `Enter on the box goes back to writing with the words chosen and the scrolling kept, writing no line (${entered[0]}, ${after.from}–${after.to}, ${after.top}px)`);
  await caret(at);
  await press('Escape', 'Enter');
  await page.keyboard.type('x');
  await frames();
  said((await state()).value === script.slice(0, at) + 'x' + script.slice(at), 'Esc, Enter and a letter: it lands where the caret was');
  await page.keyboard.press('Enter');
  await frames();
  said((await state()).value.length === script.length + 2, 'Enter while writing still writes a line');

  // Back by a press, by the search and by F8, Tab indents again.
  const indents = async (how) => {
    const was = (await state()).value.length;
    const [now] = await press('Tab');
    said(now === 'code' && (await state()).value.length > was, `after Esc and ${how}, Tab indents (${now})`);
  };
  await show();
  await caret(0);
  await press('Escape');
  await writing.click({ position: { x: 60, y: 8 } });
  await indents('a press in the code');
  await show({ find: true });
  await caret(0);
  const sought = await press('Escape', 'Control+f', 'Escape');
  said(sought.join() === 'box,Find in The script,code', `Ctrl+F from the box searches, and Esc goes into the code (${sought.join(', ')})`);
  await indents('the search');
  await show({ problems: [{ line: 3, says: 'There is no station 3.' }] });
  await caret(0);
  await press('Escape', 'F8');
  await indents('F8');
  await caret(0);
  const listed = await press('Escape', 'Tab');
  said(listed[1]?.includes('There is no station 3.'), `Esc and Tab goes to the first problem under the code (${listed.join(', ')})`);
  await press('Enter');
  await indents('a problem pressed');

  // What is seen and heard on the box.
  const named = () => codeBox.evaluate((el) => ({ role: el.getAttribute('role'), label: el.getAttribute('aria-label') }));
  const mark = () => codeBox.evaluate((el) => { const s = getComputedStyle(el); return { shadow: s.boxShadow, style: s.outlineStyle, color: s.outlineColor, offset: s.outlineOffset }; });
  const ringed = (s) => s.style === 'solid' && !/, 0\)$|transparent/.test(s.color);
  await show();
  await caret(0);
  const name = await named();
  said(name.role === 'group' && name.label === 'The script: Enter goes back to writing', `a screen reader hears which box it is and that Enter goes back (${name.role}: ${name.label})`);
  await press('Escape');
  const glow = await mark();
  await page.evaluate(() => document.documentElement.dataset.tier = 'flat');
  const flat = await mark();
  await page.emulateMedia({ forcedColors: 'active' });
  const forced = await mark();
  await page.emulateMedia({ forcedColors: 'none' });
  said(glow.shadow !== 'none' && ringed(flat) && ringed(forced), `the box with the keyboard is marked: a glow at full, a ring at flat (${flat.color}) and in forced colours (${forced.color})`);
  await page.evaluate(() => document.documentElement.dataset.tier = 'full');
  await show({ look: 'page', find: true });
  await caret(0);
  const paged = await press('Escape', 'Tab');
  await press('Shift+Tab', 'Escape');
  const inside = await mark();
  said(paged.join() === 'box,esc-after' && ringed(inside) && inside.offset === '-1px' && inside.shadow === 'none', `look="page": the same keys (${paged.join(', ')}), the mark a line inside it (${inside.style}, ${inside.offset})`);
  await show({ editable: false });
  await codeBox.focus();
  const reading = await named();
  const read = await press('Enter', 'Tab');
  said(reading.role === 'document' && reading.label === 'The script' && read.join() === 'box,esc-after', `a box only read is as before (${reading.role}: ${reading.label}; ${read.join(', ')})`);

  // The box as it has the keyboard after Esc, dark and light, for whoever looks at the work.
  for (const look of ['dark', 'light']) {
    await page.evaluate((light) => { if (light) document.documentElement.dataset.light = 'true'; else delete document.documentElement.dataset.light; }, look === 'light');
    await show({ tall: '120px' });
    await caret(0);
    await press('Escape');
    await page.locator('#esc').screenshot({ path: `test/out/code-escaped-${look}.png` });
  }

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('changes'));
