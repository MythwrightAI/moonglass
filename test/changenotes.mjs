// A thread under a line of a change (moonglass-236), on the demo's Change notes in grid iron, measured on its drawing: 44 px in,
// 8 px under its line and 10 over the next, a dot beside the line's number that says how many; a kept line somebody wrote on not
// folded. A line chosen by the arrows and Enter, a reply typed with its n and p letters, the lines after it moving clear as it
// grows, Esc back to the lines, one said; another by a press on its number; a long line scrolled with the thread staying; and side
// by side, ← to what was taken out. The shots `change-notes` and `change-notes-side`.
//
//   node test/changenotes.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('changenotes', said);
const browser = await launch();
const diff = '.mg-view:not([hidden]) .demo-changenotes > .mg-diff';
const rows = `${diff} .mg-diff-rows`;
const under = (key) => `${diff} .mg-diff-under[data-under="${key}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, colorScheme: 'dark' });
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
  await palette('Open view: Change notes');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(under('newer:27'));
  // Laid out by its own height, which it is measured for as it comes.
  const settled = () => page.waitForFunction((diff) => {
    const all = [...document.querySelectorAll(`${diff} .mg-diff-row`)].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
    return all.every((one, at) => {
      let last = one;
      while (last.nextElementSibling?.matches('.mg-diff-thread')) last = last.nextElementSibling;
      return at + 1 === all.length || all[at + 1].getBoundingClientRect().top >= last.getBoundingClientRect().bottom - 1;
    });
  }, diff, { timeout: 3000 }).then(() => true, () => false);
  const clear = await settled();

  const laid = await page.evaluate(([diff, key]) => {
    const root = document.querySelector(`${diff} .mg-diff-rows`);
    const one = document.querySelector(key);
    const box = one.querySelector('.mg-diff-under-box').getBoundingClientRect();
    const row = one.parentElement.previousElementSibling.getBoundingClientRect();
    const next = [...root.querySelectorAll('.mg-diff-row')].map((each) => each.getBoundingClientRect().top).filter((top) => top > row.top + 1).sort((a, b) => a - b)[0];
    const note = one.parentElement.previousElementSibling.querySelector('.mg-diff-note');
    return { inset: box.left - root.getBoundingClientRect().left - 1, over: box.top - one.getBoundingClientRect().top, below: next - box.bottom, end: root.getBoundingClientRect().left + 1 + root.clientWidth - box.right, note: note?.getAttribute('aria-label'), dot: note && note.getBoundingClientRect().right < row.left + 60, folds: root.querySelectorAll('.mg-diff-fold').length };
  }, [diff, under('newer:27')]);
  said(clear && near(laid.inset, 44) && near(laid.over, 8) && near(laid.below, 10, 1) && near(laid.end, 13), `a thread stands ${laid.inset} px in, ${laid.over} under its line and ${laid.below.toFixed(1)} over the next, ${laid.end} from the end`);
  const first = await page.evaluate((key) => document.querySelector(`${key} .mg-reply-body`).getBoundingClientRect().top - document.querySelector(`${key} .mg-diff-under-box`).getBoundingClientRect().top, under('newer:27'));
  said(near(first, 9), `the first words stand at the top of their box, with no box to write in over them (${first.toFixed(1)} px down)`);
  said(laid.note === '2 comments' && laid.dot, `its line has a dot beside its number that says "${laid.note}"`);
  said(laid.folds === 0 && (await page.locator(under('newer:3')).count()) === 1, 'kept lines that hold one somebody wrote on are not folded');
  await page.mouse.move(1490, 990);
  const shot = async (name) => {
    const b = await page.locator(diff).boundingBox();
    await pictures.look(page, name, { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(900, Math.ceil(b.width)), height: Math.ceil(b.height) } });
  };
  await page.evaluate((rows) => (document.querySelector(rows).scrollTop = 1e6), rows);
  await viewOpened(page);
  await shot('change-notes');

  // By the keys: the line, a reply with its letters, the lines after it clear as it grows, Esc back.
  const status = () => page.locator(`${diff} .mg-list-voice`).textContent();
  await page.focus(rows);
  await page.keyboard.press('Home');
  await page.waitForFunction((diff) => /^Line 1:/.test(document.querySelector(`${diff} .mg-list-voice`)?.textContent ?? ''), diff, { timeout: 3000 }).catch(() => {});
  const home = await status();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction((diff) => /return held/.test(document.querySelector(`${diff} .mg-list-voice`)?.textContent ?? ''), diff, { timeout: 3000 }).catch(() => {});
  said(/^Line 1: \/\/ Station 1/.test(home) && (await status()) === 'Line 30: return held;', `the arrows go from line to line, each said (${home}; ${await status()})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((key) => document.activeElement === document.querySelector(`${key} textarea`), under('newer:30'), { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('no, put it on its own line');
  const typed = await page.locator(`${under('newer:30')} textarea`).inputValue();
  await page.evaluate((key) => (document.querySelector(`${key} textarea`).style.height = '160px'), under('newer:30'));
  said(typed === 'no, put it on its own line' && (await settled()), 'Enter puts a box under it, an n and a p in it are letters, and the lines after it move clear as it grows');
  await page.keyboard.press('Escape');
  await page.waitForFunction((rows) => document.activeElement === document.querySelector(rows), rows, { timeout: 3000 }).catch(() => {});
  said((await page.locator(under('newer:30')).count()) === 0 && (await page.evaluate((rows) => document.activeElement === document.querySelector(rows), rows)) && (await status()).startsWith('Line 30'), 'Esc takes it away, the keyboard on the same line');
  await page.keyboard.press('Enter');
  await page.waitForFunction((key) => document.activeElement === document.querySelector(`${key} textarea`), under('newer:30'), { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('Held where?');
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction((key) => document.querySelector(`${key}`)?.textContent.includes('Held where?') && document.querySelector(key).parentElement.previousElementSibling.querySelector('.mg-diff-note'), under('newer:30'), { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${under('newer:30')} .mg-reply-words:has-text("Held where?")`).count()) === 1 && (await status()).includes('1 comment'), `said, it stands under its line, which has its dot (${await status()})`);
  const onLines = () => page.waitForFunction((rows) => document.activeElement === document.querySelector(rows), rows, { timeout: 3000 }).then(() => true, () => false);
  said(await onLines(), 'once it is said the keyboard is on the lines again');
  await page.keyboard.press('Enter');
  await page.waitForFunction((key) => document.activeElement === document.querySelector(`${key} textarea`), under('newer:30'), { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  said(await onLines() && (await page.locator(`${under('newer:30')} textarea`).count()) === 0, 'Esc on a line that has a thread gives it back too');
  await page.click(`${under('newer:30')} .mg-reply-open`);
  await page.waitForFunction((key) => document.activeElement === document.querySelector(`${key} textarea`), under('newer:30'), { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('By the press.');
  await page.keyboard.press('Control+Enter');
  said(await page.waitForFunction((key) => document.activeElement?.matches('.mg-reply-body') && document.activeElement.closest(key) !== null, under('newer:30'), { timeout: 3000 }).then(() => true, () => false), 'an answer in the thread leaves the keyboard on the reply it answered');

  // By a press on a number: one taken out.
  await page.click(`${diff} .mg-diff-line[data-kind="removed"] .mg-diff-num.is-pressed-for`);
  said(await page.waitForFunction((key) => document.activeElement === document.querySelector(`${key} textarea`), under('older:27'), { timeout: 3000 }).then(() => true, () => false), 'a press on a number puts a box under that line, one taken out too');
  await page.keyboard.press('Escape');


  // Side by side.
  await page.click(`${diff} .mg-diff-bar [role="radio"]:has-text("Side by side")`);
  await page.waitForSelector(`${diff} .mg-diff-pair`);
  said(await settled(), 'side by side the two sides stay in step under a thread');
  await page.mouse.move(1490, 990);
  await page.evaluate(() => document.activeElement?.blur());
  // The picture stands by line 27, 384 px down, whatever was said under the lines after it.
  await page.evaluate(([diff, key]) => {
    const row = document.querySelector(key).parentElement.previousElementSibling.getBoundingClientRect();
    document.querySelector(`${diff} .mg-diff-rows`).scrollTop += Math.round(row.top - Math.floor(document.querySelector(diff).getBoundingClientRect().top) - 384);
  }, [diff, under('newer:27')]);
  await viewOpened(page);
  await settled();
  await shot('change-notes-side');
  await page.focus(rows);
  await page.keyboard.press('End');
  for (let n = 0; n < 4; n += 1) await page.keyboard.press('ArrowUp');
  await page.waitForFunction((diff) => /added/.test(document.querySelector(`${diff} .mg-list-voice`)?.textContent ?? ''), diff, { timeout: 3000 }).catch(() => {});
  const right = await status();
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction((diff) => /removed/.test(document.querySelector(`${diff} .mg-list-voice`)?.textContent ?? ''), diff, { timeout: 3000 }).catch(() => {});
  said(right.startsWith('Line 27, added, 2 comments') && (await status()) === 'Line 27, removed: held.tryLock();', `← goes to what was taken out beside it (${right}; ${await status()})`);

  // A fold, then a long change with a live draft, another change, and over 200 kept lines.
  // A note on the last kept line keeps the whole final run open.
  await page.evaluate(() => {
    const { kit, preact, jsx } = window.moonglassParts;
    const root = document.body.appendChild(document.createElement('div'));
    root.id = 'review-thread';
    root.style.cssText = 'position:fixed;inset:0;z-index:100;background:var(--mg-bg)';
    const before = Array.from({ length: 260 }, (_, i) => 'Line ' + (i + 1));
    const after = before.slice();
    after[11] = 'Changed words '.repeat(36);
    after[17] = 'Second change';
    before[259] = after[259] = 'Last words '.repeat(10);
    window.review = (layout, long, thread = true) => {
      const draft = jsx.jsx('textarea', { 'aria-label': 'Draft', style: { height: '260px', width: '90%' } });
      const notes = [{ side: 'newer', line: 260, says: 'Discussed' }];
      if (thread) notes.push({ side: 'newer', line: thread === true ? 12 : thread, under: draft });
      preact.render(jsx.jsx(kit.DiffView, {
        label: 'Review', older: before.join('\n'), newer: after.join('\n'), layout, long,
        around: 1, tall: '380px', notes, onLine: () => {},
      }), root);
    };
    window.review('one', 'wrap');
  });
  const panel = page.locator('#review-thread .mg-diff-rows');
  const draft = panel.locator('textarea');
  const frames = () => page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
  const fit = () => draft.evaluate(box => {
    const thread = box.closest('.mg-diff-thread');
    const row = thread.previousElementSibling;
    const line = row.firstElementChild;
    const next = thread.nextElementSibling;
    return line.offsetHeight >= 60 && box.getBoundingClientRect().top >= line.getBoundingClientRect().bottom &&
      next && Math.abs(next.getBoundingClientRect().top - thread.getBoundingClientRect().bottom) < 1;
  });
  await draft.fill('Keep my draft');
  await frames();
  said(await fit(), 'At 1,500 px a thread clears a line wrapping over at least three rows');
  await page.setViewportSize({ width: 420, height: 800 });
  await frames();
  said(await fit() && await draft.inputValue() === 'Keep my draft', 'At 420 px the longer wrap keeps the draft and leaves the next line clear');
  await panel.locator('.mg-diff-fold').first().evaluate(button => button.click());
  await frames();
  said(await draft.inputValue() === 'Keep my draft' && await fit(), 'Opening the fold above the thread keeps the draft');
  const height = await draft.evaluate(el => el.closest('.mg-diff-thread').offsetHeight);
  await panel.focus();
  await page.keyboard.press('End');
  await frames();
  const inView = () => panel.evaluate(el => {
    const rect = el.querySelector('.is-line')?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return rect && rect.top >= box.top && rect.bottom <= box.bottom;
  });
  said(await inView() && await panel.locator('.is-line').innerText().then(s => s.includes('Last words')) &&
    await panel.evaluate(el => el.scrollTop > 4000), 'End shows the whole wrapped last line over 200 lines away');
  await page.keyboard.press('Home');
  await frames();
  said(await draft.inputValue() === 'Keep my draft' && await draft.evaluate(el => el.closest('.mg-diff-thread').offsetHeight) === height,
    'Returning keeps the draft and its measured height');
  await page.setViewportSize({ width: 1500, height: 1000 });
  await frames();
  for (const [key, number] of [['n', '12'], ['n', '18'], ['p', '12']]) {
    await page.keyboard.press(key);
    await frames();
    const reached = await panel.evaluate((el, number) => {
      const mark = el.querySelector('.is-at .mg-diff-num:not(:empty)');
      const area = el.getBoundingClientRect();
      return mark?.textContent === number && mark.getBoundingClientRect().top >= area.top && mark.getBoundingClientRect().bottom <= area.bottom;
    }, number);
    said(reached, key + ' reaches change on line ' + number + ' with a tall thread');
  }
  const oldHeight = await panel.evaluate(el => el.scrollHeight);
  const room = await draft.evaluate(el => el.closest('.mg-diff-under').offsetHeight);
  await page.evaluate(() => window.review('one', 'wrap', false));
  await frames();
  said(near(oldHeight - await panel.evaluate(el => el.scrollHeight), room, 1), 'Removing the thread gives its room back');
  const folds = await panel.locator('.mg-diff-fold').count();
  await page.evaluate(() => window.review('one', 'wrap', 17));
  await frames();
  said(folds > 0 && await draft.count() === 1 && await panel.locator('.mg-diff-fold').count() === folds, 'A thread under a kept line in sight leaves the fold beside it');
  for (const layout of ['one', 'side']) {
    await page.evaluate(layout => window.review(layout, 'scroll'), layout);
    await frames();
    const positions = () => draft.evaluate(el => {
      const thread = el.closest('.mg-diff-thread');
      const row = thread.previousElementSibling;
      return [row.querySelector('.mg-diff-ink').getBoundingClientRect().left, el.getBoundingClientRect().left,
        thread.nextElementSibling.getBoundingClientRect().top - thread.getBoundingClientRect().bottom];
    });
    const start = await positions();
    await panel.evaluate(el => { el.scrollLeft += 80; });
    await frames();
    const finish = await positions();
    said(near(start[0] - finish[0], 80) && near(start[1], finish[1]) && near(finish[2], 0, 1),
      layout + ' slides the ink 80 px with the thread still and the next line clear');
    await draft.focus();
    const before = await panel.evaluate(el => [el.scrollTop, el.scrollLeft].join());
    for (const key of ['n', 'p', 'ArrowRight', 'ArrowDown', 'End']) await page.keyboard.press(key);
    await frames();
    said(before === await panel.evaluate(el => [el.scrollTop, el.scrollLeft].join()), layout + ' keeps navigation keys inside a reply');
  }
  // The app owns each editor. Remember the actual nodes, including selection and internal scroll.
  for (const long of ['wrap', 'scroll']) {
    for (const scenario of ['removed', 'added', 'both', 'unpaired', 'kept', 'reply', 'away', 'arrival']) {
      await page.evaluate(([long, scenario]) => {
        const { kit, preact, jsx: { jsx } } = window.moonglassParts;
        const host = document.querySelector('#review-thread');
        preact.render(null, host);
        const prefix = Array.from({ length: 12 }, (_, i) => 'Start ' + i);
        const suffix = Array.from({ length: 250 }, (_, i) => 'End ' + i);
        const older = [...prefix, 'Old', 'Gone', ...suffix].join('\n');
        const newer = [...prefix, 'New '.repeat(100), ...suffix].join('\n');
        const field = () => jsx('textarea', { style: { height: '56px' } });
        const thread = jsx(kit.Replies, { label: 'Discussion', look: 'card', onReply: () => {},
          replies: [1, 2].map(seq => ({ seq, parent: seq === 1 ? null : 1, who: 'Ana', by: 'ana', at: 1, body: 'Question ' + seq })) });
        const left = { side: 'older', line: 13, under: scenario === 'reply' ? thread : field() };
        const right = { side: 'newer', line: 13, under: field() };
        const notes = { added: [right], both: [right, left], unpaired: [{ ...left, line: 14 }],
          kept: [{ ...right, line: 14 }], arrival: [right] }[scenario] ?? [left];
        notes.push({ side: 'newer', line: 263, says: 'Last' });
        window.arrive = incoming => preact.render(jsx(kit.DiffView, { older, newer, long, label: 'Drafts',
          tall: '400px', notes: incoming ? [...notes, { ...left, under: 'Another comment' }] : notes }), host);
        window.arrive(false);
      }, [long, scenario]);
      if (scenario === 'reply') await panel.locator('.mg-reply-open').first().click();
      await draft.first().waitFor();
      await frames();
      await draft.evaluateAll(boxes => {
        window.drafts = boxes.map((box, i) => {
          box.focus();
          const value = ('Words ' + i + '\n').repeat(30);
          box.value = value;
          box.dispatchEvent(new Event('input', { bubbles: true }));
          box.setSelectionRange(83, 86);
          box.scrollTop = 160;
          return { box, value, scroll: box.scrollTop, key: box.closest('[data-under]').dataset.under };
        });
      });
      const kept = () => page.evaluate(() => window.drafts.every(({ box, value, scroll, key }) =>
        box.isConnected && box.closest('[data-under]').dataset.under === key && box.value === value &&
        box.selectionStart === 83 && box.selectionEnd === 86 && box.scrollTop === scroll));
      if (scenario === 'removed') {
        await panel.locator('.mg-diff-fold').first().evaluate(el => el.click());
        await frames();
        said(await kept(), long + ' opening a fold above a removed line keeps its editor');
      }
      if (scenario === 'away') {
        await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
        await frames();
      }
      for (const layout of ['side', 'one']) {
        await page.locator('#review-thread [role=radio]').filter({ hasText: layout === 'side' ? 'Side by side' : 'One column' }).click();
        await frames();
        const focus = await page.evaluate(() => document.activeElement.matches('#review-thread [role=radio]'));
        const order = await panel.locator('[data-under]').evaluateAll(nodes => nodes.map(node => node.dataset.under).join());
        said(focus && await kept() && (scenario !== 'both' || order === 'older:13,newer:13') &&
          (scenario !== 'away' || await panel.evaluate(el => el.scrollTop > 4000)), [long, scenario, layout, 'keeps the editor and the switch has focus'].join(' '));
        if (scenario === 'both' && layout === 'side') {
          await draft.first().focus();
          await page.keyboard.press('Tab');
          said(await draft.last().evaluate(box => document.activeElement === box), long + ' Tab goes from the older draft to the newer');
          await draft.first().evaluate(box => { box.style.height = '120px'; });
          await frames();
          said(await panel.evaluate(el => {
            const [first, second] = el.querySelectorAll('.mg-diff-thread');
            const next = second.nextElementSibling;
            return Math.abs(second.getBoundingClientRect().top - first.getBoundingClientRect().bottom) < 1 &&
              Math.abs(next.getBoundingClientRect().top - second.getBoundingClientRect().bottom) < 1;
          }), long + ' both threads and the following row stay clear as the first editor grows');
        }
        if (scenario === 'arrival' && layout === 'side') {
          await draft.focus();
          for (const incoming of [true, false]) {
            await page.evaluate(incoming => window.arrive(incoming), incoming);
            await frames();
            said(await kept() && await draft.evaluate(el => el === document.activeElement), long + ' typing continues as the other comment ' + (incoming ? 'arrives' : 'leaves'));
          }
        }
      }
    }
  }
  // A different comparison keeps the old rule. In a pair the newer number identified
  // the row, even for a thread on the older side.
  const replaced = await page.evaluate(() => {
    const { kit, preact, jsx: { jsx } } = window.moonglassParts;
    const host = document.querySelector('#review-thread');
    preact.render(null, host);
    const show = newer => preact.render(jsx(kit.DiffView, {
      label: 'Replacement', layout: 'side', older: 'Old\nEnd', newer,
      notes: [{ side: 'older', line: 1, under: jsx('textarea', {}) }],
    }), host);
    show('New\nEnd');
    const first = host.querySelector('textarea');
    first.value = 'Question';
    show('Other\nEnd');
    const same = first === host.querySelector('textarea') && first.value === 'Question';
    show('End');
    return same && first !== host.querySelector('textarea') && host.querySelector('textarea').value === '';
  });
  said(replaced, 'Replacing text keeps the draft only while its line and row still match');
  // The last line is 2 before and 3 after. Both numbers choose newer:3, where its one comment belongs.
  for (const layout of ['side', 'one']) {
    for (const long of ['wrap', 'scroll']) {
      const name = layout + ' ' + long;
      await page.evaluate(([layout, long]) => {
        const { kit, preact, jsx: { jsx } } = window.moonglassParts;
        const host = document.querySelector('#review-thread');
        preact.render(null, host);
        window.chosen = [];
        const show = (place, active = true) => preact.render(jsx(kit.DiffView, {
          label: 'Choose', older: 'Old\nEnd', newer: 'New\nExtra\nEnd', layout, long,
          notes: [{ side: 'newer', line: 3, says: '1 comment', under: place?.line === 3 ? jsx('textarea', {}) : undefined }],
          onLine: active ? next => { window.chosen.push(next.side + ':' + next.line); show(next); } : undefined,
        }), host);
        window.readOnlyDiff = () => show(null, false);
        show();
      }, [layout, long]);
      const numbers = panel.locator('[data-kind=same] .mg-diff-num');
      const choices = () => page.evaluate(() => window.chosen.join());
      await numbers.first().click();
      const opened = await choices() === 'newer:3' && await draft.count() === 1;
      said(opened, name + ' the left number opens one box on the newer line');
      if (opened) {
        await draft.fill('Keep these words');
        const box = await draft.elementHandle();
        await numbers.last().click();
        said(await choices() === 'newer:3,newer:3' && await draft.count() === 1 &&
          await draft.evaluate((el, first) => el === first && el.value === 'Keep these words', box) &&
          await panel.locator('.mg-diff-note').count() === 1 &&
          await numbers.last().locator('[aria-label="1 comment"]').count() === 1,
          name + ' the right number keeps the same draft and the only dot');
      }
      await panel.locator('[data-kind=removed] .mg-diff-num').first().click();
      await panel.locator('[data-kind=added] .mg-diff-num').filter({ hasText: /^1$/ }).click();
      said((await choices()).endsWith('older:1,newer:1'), name + ' removed and added numbers choose their own sides');
      await page.evaluate(() => window.readOnlyDiff());
      const before = await choices();
      await numbers.first().click();
      await numbers.last().click();
      said(await choices() === before && await draft.count() === 0 && await panel.locator('.is-pressed-for').count() === 0,
        name + ' without onLine neither number acts');
    }
  }
  // A dialog grows as it opens: what is measured while it is drawn smaller is right once it is whole.
  const grown = await page.evaluate(async () => {
    const { kit, preact, jsx: { jsx } } = window.moonglassParts;
    const host = document.querySelector('#review-thread');
    const frames = async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); };
    preact.render(null, host);
    host.style.transform = 'scale(0.92)';
    preact.render(jsx(kit.DiffView, { label: 'Growing', older: 'Old\nEnd', newer: 'New\nEnd',
      notes: [{ side: 'newer', line: 1, under: jsx('div', { style: { height: '200px' } }) }] }), host);
    await frames();
    host.style.transform = '';
    await frames();
    const thread = host.querySelector('.mg-diff-thread');
    return thread.nextElementSibling.getBoundingClientRect().top - thread.getBoundingClientRect().bottom;
  });
  said(near(grown, 0), `the line after a thread stands at its foot once a dialog has grown (${grown.toFixed(1)} px off)`);
  // Enough replacements for pairing to move the foot by more than a screen.
  await page.evaluate(() => {
    const { kit, preact, jsx } = window.moonglassParts;
    // Rough: every third line wraps over several rows, so that the heights reckoned before measuring are off.
    window.swap = (layout, long, line, side, height, rough) => {
      const text = word => Array.from({ length: 80 }, (_, i) => word + i + (rough && i % 3 === 0 ? ' and more'.repeat(60) : '')).join('\n');
      preact.render(jsx.jsx(kit.DiffView, {
        older: text('before'), newer: text('after'), label: 'Swap', layout, long, tall: '380px',
        onLine: line ? undefined : () => {}, notes: line ? [{ side, line, under: jsx.jsx('textarea', { style: { height: height + 'px' } }) }] : [],
      }), document.querySelector('#review-thread'));
    };
  });
  for (const long of ['wrap', 'scroll']) {
    for (const [line, side, height, rough] of [[80, 'newer', 180], [0], [80, 'older', 180], [45, 'newer', 600], [44, 'newer', 120], [60, 'newer', 120, true], [80, 'newer', 180, true]]) {
      for (const app of [true, false]) {
        const swap = layout => page.evaluate(args => window.swap(...args), [app ? layout : undefined, long, line, side, height, rough]);
        await swap('one');
        await frames();
        await panel.focus();
        await page.keyboard.press('End');
        await frames();
        const target = line ? panel.locator('.mg-diff-under') : panel.locator('.is-line');
        if (line) {
          await draft.fill('Hold this');
          await target.evaluate(el => el.scrollIntoView({ block: el.offsetHeight > 380 ? 'start' : 'center' }));
          await frames();
        }
        const position = async () => !(await target.count()) ? [-999,-999,0] : target.evaluate(el => {
          const box = el.closest('.mg-diff-rows');
          const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientTop;
          return [top, top + el.offsetHeight, box.clientHeight];
        });
        const [start] = await position();
        for (const layout of ['side', 'one']) {
          if (app) await swap(layout);
          else await page.locator('#review-thread [role=radio]').filter({hasText:layout === 'side' ? 'Side by side' : 'One column'}).first().click({timeout:2000});
          await frames();
          const [top, bottom, room] = await position();
          const visible = height > room ? Math.abs(top) <= 2 : top >= -2 && bottom <= room + 2;
          said(visible && (![44, 60].includes(line) || near(start, top, 2)) && (!line || await draft.inputValue() === 'Hold this'),
            [long, rough ? 'rough' : 'plain', app ? 'app' : 'switch', layout, side, line, 'from', start, 'to', top, bottom, 'in', room].join(' '));
        }
      }
    }
  }
  await page.evaluate(() => {
    const host = document.querySelector('#review-thread');
    window.moonglassParts.preact.render(null, host);
    host.remove();
  });
  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('changenotes'));
