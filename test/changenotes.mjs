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
      const last = [...one.querySelectorAll('.mg-diff-under')].at(-1) ?? one;
      return at + 1 === all.length || all[at + 1].getBoundingClientRect().top >= last.getBoundingClientRect().bottom - 1;
    });
  }, diff, { timeout: 3000 }).then(() => true, () => false);
  const clear = await settled();

  const laid = await page.evaluate(([diff, key]) => {
    const root = document.querySelector(`${diff} .mg-diff-rows`);
    const one = document.querySelector(key);
    const box = one.querySelector('.mg-diff-under-box').getBoundingClientRect();
    const row = one.closest('.mg-diff-row').getBoundingClientRect();
    const next = [...root.querySelectorAll('.mg-diff-row')].map((each) => each.getBoundingClientRect().top).filter((top) => top > row.top + 1).sort((a, b) => a - b)[0];
    const note = one.closest('.mg-diff-row').querySelector('.mg-diff-note');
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
  await page.waitForFunction((key) => document.querySelector(`${key}`)?.textContent.includes('Held where?') && document.querySelector(key).closest('.mg-diff-row').querySelector('.mg-diff-note'), under('newer:30'), { timeout: 3000 }).catch(() => {});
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
    const row = document.querySelector(key).closest('.mg-diff-row').getBoundingClientRect();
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
    const row = box.closest('.mg-diff-row');
    const line = row.firstElementChild;
    const next = row.nextElementSibling;
    return line.offsetHeight >= 60 && box.getBoundingClientRect().top >= line.getBoundingClientRect().bottom &&
      next && Math.abs(next.getBoundingClientRect().top - row.getBoundingClientRect().bottom) < 1;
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
  const height = await draft.evaluate(el => el.closest('.mg-diff-row').offsetHeight);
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
  said(await draft.inputValue() === 'Keep my draft' && await draft.evaluate(el => el.closest('.mg-diff-row').offsetHeight) === height,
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
      const row = el.closest('.mg-diff-row');
      return [row.querySelector('.mg-diff-ink').getBoundingClientRect().left, el.getBoundingClientRect().left,
        row.nextElementSibling.getBoundingClientRect().top - row.getBoundingClientRect().bottom];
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
          said(visible && (![44, 60].includes(line) || near(start, top, 2)) && (!line || side === 'older' || await draft.inputValue() === 'Hold this'),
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
