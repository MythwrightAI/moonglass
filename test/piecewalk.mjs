// The pieces of one file (moonglass-397): n, p, F7 and the arrows go on from each DiffView inside DiffPieces to the next,
// each change brought into sight. A part of `test/changes.mjs`, which runs it on its page.

import { build } from 'esbuild';

export async function walkPieces(page, said, frames) {
  // The pieces in a box that scrolls round them. Each group stands in one DiffPieces, or in none with `alone`.
  const fixture = await build({
    bundle: true, write: false,
    stdin: { resolveDir: process.cwd(), contents: `
      import { h, render } from 'preact';
      import { DiffView } from './src/preact/diff.tsx';
      import { DiffPieces } from './src/preact/diffpieces.tsx';
      // With a head, one of 40px stays at the top of the box, which says so by its scroll padding. With wide, the box
      // can be scrolled sideways too.
      window.comparePieces = ({groups, alone, layout, width = 900, head, wide}) => {
        let many = document.querySelector('#pieces');
        if (!many) {
          many = document.body.appendChild(document.createElement('div'));
          many.id = 'pieces';
          many.style.cssText = 'position:fixed;left:0;top:0;height:600px;overflow:auto;background:var(--mg-bg);z-index:10001';
          if (head) {
            many.style.scrollPaddingTop = '40px';
            many.appendChild(document.createElement('header')).style.cssText = 'position:sticky;top:0;height:40px;z-index:1;background:var(--mg-bg)';
          }
          many.appendChild(document.createElement('main'));
          if (wide) many.appendChild(document.createElement('div')).style.cssText = 'width:3000px;height:1px';
        }
        many.style.width = width + 'px';
        // What stands under a line: a box to reply in, or a change suggested there.
        const under = (box, suggested) => suggested
          ? h(DiffView, {label: 'suggested', older: 'as it was', newer: 'as suggested'})
          : h('textarea', {'aria-label': 'A reply'});
        render(groups.map((group, at) => h(alone ? 'div' : DiffPieces, {key: at}, group.map(({id, closed, hidden, box, suggested, ...props}) =>
          h('details', {key: id, id: 'piece-' + id, open: !closed, style: {display: hidden ? 'none' : ''}}, h('summary', null, id),
            h(DiffView, {...props, label: id, layout, notes: box ? [{side: 'newer', line: box, under: under(box, suggested)}] : undefined}))))), many.querySelector('main'));
      };
    ` },
  });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });

  // Every line says its own number, the same on both sides, so a change is known by it.
  const part = (id, from, count, changed, props = {}) => {
    const text = (word) => Array.from({ length: count }, (_, k) =>
      `line ${from + k} ${changed.includes(k) ? word : 'stays'}${props.wordy && k > 30 && k < 60 ? ' and runs on'.repeat(30) : ''}`).join('\n');
    const { wordy, ...rest } = props;
    return { id, older: text('was'), newer: text('now'), olderFrom: from, newerFrom: from, ...rest };
  };
  const run = (from, count) => Array.from({ length: count }, (_, k) => from + k);
  const first = part('first', 10, 25, [3, 20]);
  const same = part('same', 100, 12, []);
  // A change of six lines, and one of forty, taller than the box round the pieces.
  const third = part('third', 200, 32, [5, ...run(20, 6)]);
  const lastPiece = (tall) => part('last', 300, 160, [5, ...run(70, 40), 140], { wordy: true, around: 200, tall });
  const file = (tall = 'none') => [first, same, third, lastPiece(tall)];
  const every = ['first 13', 'first 30', 'third 205', 'third 220', 'last 305', 'last 370', 'last 440'];
  const showPieces = async (props) => {
    await page.evaluate((props) => window.comparePieces(props), props);
    await frames();
  };
  const fresh = async (props) => {
    await page.evaluate(() => document.querySelector('#pieces')?.remove());
    await showPieces(props);
  };
  const lineBox = (id) => page.locator(`#piece-${id} > .mg-diff > .mg-diff-rows`);
  const arrow = (id, way) => page.locator(`#piece-${id} > .mg-diff > .mg-diff-bar [aria-label="${way > 0 ? 'The next change' : 'The change before'}"]`);
  // What is marked in the whole page of pieces, whether its change can be seen, and where the keyboard is. The mark stands
  // on the first row of the change's run. The change is that row to the last, with two rows either side, as far as its own
  // box shows them (moonglass-399). One too tall for the room stands with its beginning at the top. What has to be in
  // sight is the line of the changed words, the marked line or the first new one after old lines that only gained words;
  // two rows or more past the beginning it is the first line instead (moonglass-400). Only where that line with what is
  // over it cannot be in the room does it stand two rows over the words.
  const looked = () => page.evaluate(() => {
    const many = document.querySelector('#pieces');
    const rows = [...many.querySelectorAll('.mg-diff-row.is-at')];
    const marks = rows.map((row) => `${row.closest('details').id.slice(6)} ${[...row.querySelectorAll('.mg-diff-num')].map((num) => num.textContent).find(Boolean)}`);
    let seen = false;
    if (rows[0]) {
      const box = rows[0].closest('.mg-diff-rows');
      const all = [...box.querySelectorAll(':scope > .mg-diff-space > .mg-diff-row')];
      const start = all.indexOf(rows[0]);
      const changed = (row) => row?.querySelector('[data-kind]:not([data-kind="same"])');
      const begun = !changed(all[start - 1]) && (start > 0 || parseFloat(all[0].style.top) === 0);
      let end = start;
      while (changed(all[end + 1])) end++;
      // Only the rows near sight are drawn: the line of the words may be none of them.
      const kind = (row) => row?.querySelector('[data-kind]')?.dataset.kind;
      let at = start;
      if (kind(rows[0]) === 'removed' && !rows[0].querySelector('.mg-diff-pair, ins, del')) {
        let next = start;
        while (kind(all[next]) === 'removed') next++;
        if (!all[next] || kind(all[next]) === 'added') at = next;
      }
      const inner = box.getBoundingClientRect().top + box.clientTop;
      const begins = all[Math.max(0, start - 2)].getBoundingClientRect().top;
      const far = !all[at] || at - start >= 2;
      const whole = far && (!all[at] || rows[0].getBoundingClientRect().bottom - begins <= box.clientHeight);
      const held = whole ? rows[0] : all[at];
      const line = held.getBoundingClientRect();
      const word = whole ? line : held.querySelector('ins, del')?.getClientRects()[0] ?? line;
      const inBox = begun && word.top >= inner - 1.5 && word.bottom <= inner + box.clientHeight + 1.5 && (whole
        ? begins >= inner - 1.5
        : start === at || line.bottom - begins > box.clientHeight || begins >= inner - 1.5);
      const top = Math.max(inner, begins);
      const bottom = Math.min(inner + box.clientHeight, all[Math.min(all.length - 1, end + 2)].getBoundingClientRect().bottom);
      const round = many.getBoundingClientRect();
      const roomTop = Math.max(0, round.top) + (many.querySelector('header') ? 40 : 0);
      const roomBottom = Math.min(innerHeight, round.top + many.clientHeight);
      const high = parseFloat(getComputedStyle(box.parentElement).getPropertyValue('--mg-diff-height'));
      const stands = word.bottom - top <= roomBottom - roomTop ? top : word.top - 2 * high;
      // Two rows over the words of a wrapped line may cut the blank over its first letters, half the line's leading.
      const blank = whole ? 0 : (high - word.height) / 2;
      // A line too tall for its own box with what is over it has its beginning out of sight: it is known by its words.
      const cut = !whole && line.bottom - begins > box.clientHeight;
      seen = inBox && (cut ? word.top >= roomTop - 1.5 : line.top >= roomTop - blank - 1.5) && word.bottom <= roomBottom + 1.5 && (bottom - top <= roomBottom - roomTop
        ? top >= roomTop - 1.5 && bottom <= roomBottom + 1.5
        : Math.abs(stands - roomTop) <= 1.5);
    }
    const active = document.activeElement;
    const piece = active?.closest('details')?.id.slice(6);
    const keys = active?.matches('.mg-diff-rows') ? piece : active?.matches('textarea') ? 'box' : `${piece} ${active?.getAttribute('aria-label')}`;
    return { marks: marks.join(), counted: many.querySelectorAll('.mg-diff-at').length, seen, keys };
  });
  // Waits for the change named to be the one marked and seen, the keyboard where it is said to be.
  const arrives = async (mark, keys) => {
    let now;
    for (let k = 0; k < 40; k++) {
      await frames();
      now = await looked();
      if (now.marks === mark && now.counted === 1 && now.seen && now.keys === keys) return '';
    }
    return `wanted ${mark} with the keys in ${keys}, got ${JSON.stringify(now)}`;
  };
  const stays = async (press) => {
    const before = JSON.stringify(await looked());
    await press();
    for (let k = 0; k < 5; k++) await frames();
    const after = JSON.stringify(await looked());
    return before === after ? '' : `moved from ${before} to ${after}`;
  };
  const walk = async (where, forward, back, keysFor, marks = every) => {
    const wrong = [];
    for (const mark of marks) {
      await forward();
      wrong.push(await arrives(mark, keysFor(mark, 1)));
    }
    wrong.push(await stays(forward));
    for (const mark of marks.slice(0, -1).reverse()) {
      await back();
      wrong.push(await arrives(mark, keysFor(mark, -1)));
    }
    wrong.push(await stays(back));
    const failed = wrong.filter(Boolean);
    said(failed.length === 0, `${where}: each of the ${marks.length} changes once, in order, one mark, in sight, and no going round (${failed[0] ?? 'all'})`);
  };
  const pieceOf = (mark) => mark.split(' ')[0];

  for (const layout of ['one', 'side']) for (const tall of ['none', '420px']) {
    const where = `pieces, ${layout}, the last ${tall === 'none' ? 'taller than the window' : 'scrolling in itself'}`;
    for (const [name, on, back] of [['n and p', 'n', 'p'], ['F7', 'F7', 'Shift+F7']]) {
      await fresh({ groups: [file(tall)], layout });
      await lineBox('first').focus();
      await walk(`${where}, ${name}`, () => page.keyboard.press(on), () => page.keyboard.press(back), pieceOf);
    }
    await fresh({ groups: [file(tall)], layout });
    // The same button pressed again and again, by Enter so that nothing scrolls the page to the button first.
    const press = (way) => async () => {
      await arrow('first', way).evaluate((el) => el.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
    };
    await walk(`${where}, an arrow button`, press(1), press(-1), (mark, way) => `first ${way > 0 ? 'The next change' : 'The change before'}`);
  }

  // A head that stays at the top of what scrolls, said by its scroll padding: the change is never under it.
  for (const layout of ['one', 'side']) {
    await fresh({ groups: [file()], layout, head: true });
    await lineBox('first').focus();
    await walk(`pieces, ${layout}, under a head of 40px`, () => page.keyboard.press('n'), () => page.keyboard.press('p'), pieceOf);
  }

  // Lines that do not wrap, one far longer than its box: what scrolls round the pieces does not move sideways.
  for (const layout of ['one', 'side']) {
    const sideways = file().map((one) => ({ ...one, long: 'scroll' }));
    await fresh({ groups: [sideways], layout, wide: true });
    await lineBox('first').focus();
    await walk(`pieces, ${layout}, lines that scroll`, () => page.keyboard.press('n'), () => page.keyboard.press('p'), pieceOf);
    const moved = await page.evaluate(() => document.querySelector('#pieces').scrollLeft);
    said(moved === 0, `${layout}: what scrolls round the pieces has not moved sideways (${moved}px)`);
  }

  for (const layout of ['one', 'side']) {
    const go = async (key, mark, keys) => {
      await page.keyboard.press(key);
      return arrives(mark, keys ?? pieceOf(mark));
    };
    const all = (...wrong) => wrong.filter(Boolean)[0] ?? '';
    const check = (wrong, sentence) => said(!wrong, `${layout}: ${sentence}${wrong ? ` (${wrong})` : ''}`);
    const toFirstsEnd = async () => {
      await lineBox('first').focus();
      return all(await go('n', 'first 13'), await go('n', 'first 30'));
    };

    // A mouse's press goes on from the mark, wherever in the file it is.
    await fresh({ groups: [file()], layout });
    await arrow('first', 1).click();
    let wrong = await arrives('first 13', 'first The next change');
    await arrow('first', 1).click();
    wrong = all(wrong, await arrives('first 30', 'first The next change'));
    await arrow('first', 1).click();
    check(all(wrong, await arrives('third 205', 'first The next change')), 'a press of one piece’s arrow goes on into the next');

    // A piece without the mark, reached by the keys or a press, is begun as if nothing were marked.
    await lineBox('first').focus();
    wrong = await go('p', 'first 30');
    await lineBox('third').focus();
    wrong = all(wrong, await go('n', 'third 205'));
    await lineBox('first').focus();
    wrong = all(wrong, await go('n', 'first 13'));
    await lineBox('same').focus();
    check(all(wrong, await go('n', 'third 205')), 'a piece without the mark is begun at its own end, one with no change passed over');

    // Two presses before the keyboard has moved on count from where the first one went.
    await fresh({ groups: [file()], layout });
    wrong = await toFirstsEnd();
    await lineBox('first').evaluate((el) => {
      for (let k = 0; k < 2; k++) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }));
    });
    check(all(wrong, await arrives('third 220', 'third')), 'two presses at once go two changes on');

    // Somebody who has gone to a box meanwhile keeps the keyboard there; n typed in it is a letter.
    await fresh({ groups: [[{ ...first, box: 13 }, third]], layout });
    wrong = await toFirstsEnd();
    await lineBox('first').evaluate((el) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }));
      el.querySelector('textarea').focus({ preventScroll: true });
    });
    for (let k = 0; k < 5; k++) await frames();
    let now = await looked();
    check(all(wrong, now.keys === 'box' && now.marks === 'third 205' ? '' : JSON.stringify(now)), 'a box gone to meanwhile keeps the keyboard');
    wrong = await stays(() => page.keyboard.press('n'));
    const typed = await page.locator('#pieces textarea').inputValue();
    check(all(wrong, typed === 'n' ? '' : `typed "${typed}"`), 'n typed in a thread’s box is a letter');

    // A piece added in the middle while the page is up is gone into where it stands.
    await fresh({ groups: [file()], layout });
    wrong = await toFirstsEnd();
    const added = part('added', 150, 10, [5]);
    await showPieces({ groups: [[first, same, added, third, lastPiece('none')]], layout });
    check(all(wrong, await go('n', 'added 155'), await go('n', 'third 205'), await go('p', 'added 155')), 'a piece added later is gone to in the page’s order');

    // The piece holding the mark taken away: nothing marked, and the next press begins where it is made.
    wrong = await go('n', 'third 205');
    await showPieces({ groups: [[first, same, lastPiece('none')]], layout });
    now = await looked();
    wrong = all(wrong, now.marks === '' && now.counted === 0 ? '' : JSON.stringify(now));
    await lineBox('first').focus();
    check(all(wrong, await go('n', 'first 13'), await go('n', 'first 30'), await go('n', 'last 305')), 'a piece taken away takes its mark with it, and n goes on past where it was');

    // A piece not shown, hidden or in a closed box, is passed over.
    for (const how of [{ hidden: true }, { closed: true }]) {
      await fresh({ groups: [[first, { ...third, ...how }, lastPiece('none')]], layout });
      wrong = await toFirstsEnd();
      check(all(wrong, await go('n', 'last 305'), await go('p', 'first 30')), `a piece ${how.hidden ? 'hidden' : 'in a closed box'} is passed over`);
    }

    // Two groups on a page: each ends at its own end.
    await fresh({ groups: [[first, third], [part('other', 500, 25, [3])]], layout });
    wrong = await toFirstsEnd();
    wrong = all(wrong, await go('n', 'third 205'), await go('n', 'third 220'));
    check(all(wrong, await stays(() => page.keyboard.press('n'))), 'n stops at the end of its own group');

    // A press far from the mark begins in the piece pressed, and the same button goes on from there.
    await fresh({ groups: [file()], layout });
    await lineBox('first').focus();
    wrong = await go('n', 'first 13');
    await page.evaluate(() => document.querySelector('#piece-last').scrollIntoView());
    await arrow('last', 1).click();
    wrong = all(wrong, await arrives('last 305', 'last The next change'));
    for (const mark of ['last 370', 'last 440']) {
      await arrow('last', 1).evaluate((el) => el.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
      wrong = all(wrong, await arrives(mark, 'last The next change'));
    }
    check(all(wrong, await stays(() => page.keyboard.press('Enter'))), 'an arrow pressed far from the mark begins in its own piece, and goes on from there');

    // A step by the keys ends the run of presses: the same button then begins in its own piece again.
    await fresh({ groups: [file()], layout });
    wrong = '';
    for (const mark of ['first 13', 'first 30', 'third 205']) {
      await arrow('first', 1).click();
      wrong = all(wrong, await arrives(mark, 'first The next change'));
    }
    await lineBox('third').focus();
    wrong = all(wrong, await go('n', 'third 220'));
    await arrow('first', 1).click();
    check(all(wrong, await arrives('first 13', 'first The next change')), 'after a step by the keys a press elsewhere begins in its own piece');

    // What is already all in sight does not move.
    await fresh({ groups: [[first, third]], layout });
    wrong = await toFirstsEnd();
    const still = await page.evaluate(() => document.querySelector('#pieces').scrollTop);
    check(all(wrong, still === 0 ? '' : `scrolled ${still}`), 'a change already in sight moves nothing');

    // A change suggested under a line is no piece of the file.
    await fresh({ groups: [[{ ...first, box: 13, suggested: true }, third]], layout });
    wrong = await toFirstsEnd();
    check(all(wrong, await go('n', 'third 205'), await go('p', 'first 30')), 'a comparison inside a thread is passed over');

    // Pieces added at the end once n has come to the last change.
    await fresh({ groups: [[first, third]], layout });
    wrong = await toFirstsEnd();
    wrong = all(wrong, await go('n', 'third 205'), await go('n', 'third 220'), await stays(() => page.keyboard.press('n')));
    await showPieces({ groups: [[first, third, part('more', 400, 25, [3]), part('most', 500, 25, [3])]], layout });
    check(all(wrong, await go('n', 'more 403'), await go('n', 'most 503')), 'pieces added at the end are gone on into');

    // A line that alone is taller than the room is brought by the words that changed in it.
    const huge = (end) => `${'and runs on '.repeat(1500)}${end}`;
    await fresh({ groups: [[first, { id: 'huge', older: huge('was'), newer: huge('now'), tall: 'none' }]], layout });
    wrong = await toFirstsEnd();
    await page.keyboard.press('n');
    for (let k = 0; k < 20; k++) await frames();
    const word = await page.evaluate(() => {
      const box = document.querySelector('#piece-huge .is-at del')?.getBoundingClientRect();
      return box && box.top >= 0 && box.bottom <= 600;
    });
    check(all(wrong, word ? '' : 'the word is out of sight'), 'a line taller than the room shows the words that changed');

    // With no DiffPieces round them, each stays by itself and the page does not scroll.
    await fresh({ groups: [[{ ...first, tall: '2000px' }, lastPiece('none')]], alone: true, layout });
    await lineBox('first').focus();
    for (let k = 0; k < 3; k++) await page.keyboard.press('n');
    for (let k = 0; k < 8; k++) await frames();
    now = await looked();
    wrong = now.marks === 'first 30' && now.keys === 'first' ? '' : JSON.stringify(now);
    await lineBox('last').evaluate((el) => el.focus({ preventScroll: true }));
    for (let k = 0; k < 3; k++) await page.keyboard.press('n');
    for (let k = 0; k < 8; k++) await frames();
    const scrolled = await page.evaluate(() => document.querySelector('#pieces').scrollTop);
    const marks = (await looked()).marks;
    check(all(wrong, scrolled === 0 && marks === 'first 30,last 440' ? '' : `scrolled ${scrolled}, marked ${marks}`), 'comparisons alone keep their own marks and never scroll the page');
  }

  // Lines that only gain a word (moonglass-399): in one column the old lines stand over the new ones, the changed words
  // are on the first new one and the mark on the first old one (moonglass-400). A run in the middle of a piece, a change of
  // one line either side of it, nothing folded.
  const gains = (count, changed, { runs = 0, from = 100, ...props } = {}) => {
    const text = (more) => Array.from({ length: count }, (_, k) =>
      `line ${from + k} stays${' and runs on'.repeat(runs)}${more && changed.includes(k) ? ' more' : ''}`).join('\n');
    return { id: 'many', older: text(false), newer: text(true), olderFrom: from, newerFrom: from, around: 200, ...props };
  };
  const ten = (tall, more) => gains(80, [5, ...run(30, 10), 70], { tall, ...more });
  const forty = (tall, more) => gains(120, [5, ...run(30, 40), 100], { tall, ...more });
  const tens = ['many 105', 'many 130', 'many 170'];
  const forties = ['many 105', 'many 130', 'many 200'];
  const manyButton = (way) => async () => {
    await arrow('many', way).evaluate((el) => el.focus({ preventScroll: true }));
    await page.keyboard.press('Enter');
  };
  const buttonKeys = (mark, way) => `many ${way > 0 ? 'The next change' : 'The change before'}`;
  const gained = async (where, piece, marks, props, ways) => {
    for (const way of ways) {
      await fresh({ groups: [[piece]], ...props });
      if (way === 'button') await walk(`${where}, an arrow button`, manyButton(1), manyButton(-1), buttonKeys, marks);
      else {
        const [on, back] = way === 'F7' ? ['F7', 'Shift+F7'] : ['n', 'p'];
        await lineBox('many').focus();
        await walk(`${where}, ${way}`, () => page.keyboard.press(on), () => page.keyboard.press(back), () => 'many', marks);
      }
    }
  };
  for (const layout of ['one', 'side']) for (const tall of ['none', '420px']) {
    const where = `${layout}, ${tall === 'none' ? 'as tall as its lines' : 'scrolling in itself'}`;
    await gained(`ten lines gain a word, ${where}`, ten(tall), tens, { layout }, ['n and p', 'F7', 'button']);
    await gained(`ten lines gain a word, ${where}, under a head of 40px`, ten(tall), tens, { layout, head: true }, ['n and p']);
    await gained(`forty lines gain a word, ${where}`, forty(tall), forties, { layout }, ['n and p', 'F7', 'button']);
    await gained(`forty lines gain a word, ${where}, under a head of 40px`, forty(tall), forties, { layout, head: true }, ['n and p']);
    await gained(`forty long lines gain a word, ${where}, 360px wide`, forty(tall, { runs: 6 }), forties, { layout, width: 360 }, ['n and p']);
    await gained(`ten long lines gain a word, ${where}, 360px wide`, ten(tall, { runs: 6 }), tens, { layout, width: 360 }, ['n and p']);
  }

  // By itself, in its own box, with what scrolls round it left where it is.
  for (const layout of ['one', 'side']) {
    await fresh({ groups: [[ten('420px')]], alone: true, layout });
    await lineBox('many').focus();
    const wrong = [];
    for (const [key, mark] of [['n', tens[0]], ['n', tens[1]], ['n', tens[2]], ['p', tens[1]]]) {
      await page.keyboard.press(key);
      wrong.push(await arrives(mark, 'many'));
    }
    const moved = await page.evaluate(() => document.querySelector('#pieces').scrollTop);
    const failed = wrong.find(Boolean) ?? (moved ? `scrolled ${moved}px` : '');
    said(!failed, `${layout}: a comparison alone shows ten such lines from the first by n and by p, and nothing round it moves (${failed || 'all'})`);
  }

  // Forty lines by themselves, and the client's own case (moonglass-400): n three times and p twice.
  for (const layout of ['one', 'side']) {
    const thousand = gains(1000, [99, 499, 899].flatMap((k) => run(k, 40)), { from: 1, tall: '420px' });
    for (const [where, piece, marks] of [['forty lines in a comparison alone', forty('420px'), forties],
      ['1,000 lines, forty changed at 100, 500 and 900', thousand, ['many 100', 'many 500', 'many 900']]]) {
      await fresh({ groups: [[piece]], alone: true, layout });
      await lineBox('many').focus();
      await walk(`${where}, ${layout}`, () => page.keyboard.press('n'), () => page.keyboard.press('p'), () => 'many', marks);
      const moved = await page.evaluate(() => document.querySelector('#pieces').scrollTop);
      said(moved === 0, `${where}, ${layout}: nothing round it moves (${moved}px)`);
    }
  }

  // Scrolled on by hand from such a change, the box stays where it was left: nothing still waits to pull it back.
  await fresh({ groups: [[forty('420px')]], alone: true, layout: 'one' });
  await lineBox('many').focus();
  await page.keyboard.press('n');
  await arrives(forties[0], 'many');
  await page.keyboard.press('n');
  await arrives(forties[1], 'many');
  const begun = await lineBox('many').evaluate((el) => el.scrollTop);
  // Rows of 20px: to the middle of the forty old lines, then past the first new one.
  for (const [where, rows] of [['the middle of the old lines', 22], ['past the first new line', 47]]) {
    const put = await lineBox('many').evaluate((el, top) => { el.scrollTop = top; return el.scrollTop; }, begun + rows * 20);
    for (let k = 0; k < 10; k++) await frames();
    const now = await lineBox('many').evaluate((el) => el.scrollTop);
    said(put === begun + rows * 20 && now === put, `scrolled by hand to ${where}, the box stays there (${put}px, then ${now}px)`);
  }

  // One line put for another, both taller than half the box, the word at the very end: its words are what is kept in
  // sight, a third of the way down as before (moonglass-334).
  await fresh({ groups: [[gains(80, [30], { runs: 45, tall: '420px' })]], alone: true, layout: 'one', width: 360 });
  await lineBox('many').focus();
  await page.keyboard.press('n');
  const came = await arrives('many 130', 'many');
  const two = await lineBox('many').evaluate((el) => {
    const inner = el.getBoundingClientRect().top + el.clientTop;
    const word = el.querySelector('ins').getClientRects()[0];
    const tall = [...el.querySelectorAll('[data-kind]:not([data-kind="same"])')].map((line) => line.getBoundingClientRect().height);
    return { top: el.scrollTop, word: word.top - inner, third: el.clientHeight / 3, half: el.clientHeight / 2, tall };
  });
  // 10025px is what the box stood at before moonglass-400.
  said(!came && two.tall.length === 2 && two.tall.every((h) => h > two.half) && Math.abs(two.word - two.third) <= 2 && Math.abs(two.top - 10025) <= 2,
    `one long line put for another keeps its word a third of the way down, the box at ${two.top}px, 10025px before (${came || JSON.stringify(two)})`);

  // Lines that scroll sideways: where the row of the words is not drawn the box stands at its left edge.
  await fresh({ groups: [[gains(120, run(30, 40), { runs: 6, long: 'scroll', tall: '420px' })]], alone: true, layout: 'one', width: 360 });
  const opened = () => lineBox('many').evaluate((el) => {
    const inner = el.getBoundingClientRect().top + el.clientTop;
    const first = el.querySelector('[data-kind="removed"]')?.closest('.mg-diff-row');
    const line = first?.getBoundingClientRect();
    return { left: el.scrollLeft, number: first?.querySelector('.mg-diff-num').textContent, seen: !!line && line.top >= inner - 1.5 && line.bottom <= inner + el.clientHeight + 1.5 };
  });
  for (let k = 0; k < 8; k++) await frames();
  const drawn = await opened();
  said(drawn.left === 0 && drawn.number === '130' && drawn.seen, `forty lines that scroll are first drawn from their first line, at the left edge (${JSON.stringify(drawn)})`);
  await lineBox('many').evaluate((el) => { el.scrollLeft = 200; el.scrollTop = 0; });
  await lineBox('many').focus();
  await page.keyboard.press('n');
  const reached = await arrives('many 130', 'many');
  const gone = await opened();
  said(!reached && gone.left === 0 && gone.seen, `and by n (${reached || JSON.stringify(gone)})`);

  // Forty lines at 500 as they stand after n, for whoever looks at the work.
  await fresh({ groups: [[gains(1000, [99, 499, 899].flatMap((k) => run(k, 40)), { from: 1, tall: '420px' })]], alone: true, layout: 'one' });
  await lineBox('many').focus();
  await page.keyboard.press('n');
  await arrives('many 100', 'many');
  await page.keyboard.press('n');
  await arrives('many 500', 'many');
  await page.mouse.move(1400, 845);
  await frames();
  await page.locator('#pieces').screenshot({ path: 'test/out/diff-forty.png' });

  // Old lines with words taken out are marked on the first of them: the box stands where it did before moonglass-399.
  const fuller = ten('420px');
  await fresh({ groups: [[{ ...fuller, older: fuller.newer, newer: fuller.older }]], alone: true, layout: 'one' });
  await lineBox('many').focus();
  const tops = [];
  for (const [key, mark] of [['n', tens[0]], ['n', tens[1]], ['n', tens[2]], ['p', tens[1]]]) {
    await page.keyboard.press(key);
    await arrives(mark, 'many');
    if (mark === tens[1]) tops.push(await lineBox('many').evaluate((el) => el.scrollTop));
  }
  said(tops.join() === '485,485', `words taken out: the box stands at ${tops.join(' and ')}px by n and by p, as before`);

  // Ten such lines as they stand after p, for whoever looks at the work.
  await fresh({ groups: [[ten('none')]], layout: 'one' });
  await lineBox('many').focus();
  for (const [key, mark] of [['n', tens[0]], ['n', tens[1]], ['n', tens[2]], ['p', tens[1]]]) {
    await page.keyboard.press(key);
    await arrives(mark, 'many');
  }
  await page.mouse.move(1400, 845);
  await frames();
  await page.locator('#pieces').screenshot({ path: 'test/out/diff-gains.png' });

  // A change of several lines in a piece that was out of sight, as it stands after n, for whoever looks at the work.
  await fresh({ groups: [[part('first', 10, 40, [4], { around: 40, tall: 'none' }), part('second', 100, 16, run(6, 5))]], layout: 'one' });
  await lineBox('first').focus();
  await page.keyboard.press('n');
  await arrives('first 14', 'first');
  await page.keyboard.press('n');
  said(!await arrives('second 106', 'second'), 'n to a change of five lines in the second piece, for the picture');
  await page.mouse.move(1400, 845);
  await frames();
  await page.locator('#pieces').screenshot({ path: 'test/out/diff-pieces.png' });
  await page.evaluate(() => document.querySelector('#pieces').remove());
}
