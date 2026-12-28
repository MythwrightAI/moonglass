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
  // What is marked in the whole page of pieces, whether its change can be seen, and where the keyboard is. The change is
  // the marked row to the last of its run, with two rows either side, as far as its own box shows them. One too tall for
  // the room stands with its beginning at the top.
  const looked = () => page.evaluate(() => {
    const many = document.querySelector('#pieces');
    const rows = [...many.querySelectorAll('.mg-diff-row.is-at')];
    const marks = rows.map((row) => `${row.closest('details').id.slice(6)} ${[...row.querySelectorAll('.mg-diff-num')].map((num) => num.textContent).find(Boolean)}`);
    let seen = false;
    if (rows[0]) {
      const box = rows[0].closest('.mg-diff-rows');
      const all = [...box.querySelectorAll(':scope > .mg-diff-space > .mg-diff-row')];
      const at = all.indexOf(rows[0]);
      let end = at;
      while (all[end + 1]?.querySelector('[data-kind]:not([data-kind="same"])')) end++;
      const inner = box.getBoundingClientRect().top + box.clientTop;
      const top = Math.max(inner, all[Math.max(0, at - 2)].getBoundingClientRect().top);
      const bottom = Math.min(inner + box.clientHeight, all[Math.min(all.length - 1, end + 2)].getBoundingClientRect().bottom);
      const round = many.getBoundingClientRect();
      const roomTop = Math.max(0, round.top) + (many.querySelector('header') ? 40 : 0);
      const roomBottom = Math.min(innerHeight, round.top + many.clientHeight);
      seen = rows[0].getBoundingClientRect().top >= roomTop - 1.5 && (bottom - top <= roomBottom - roomTop
        ? top >= roomTop - 1.5 && bottom <= roomBottom + 1.5
        : Math.abs(top - roomTop) <= 1.5);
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
  const walk = async (where, forward, back, keysFor) => {
    const wrong = [];
    for (const mark of every) {
      await forward();
      wrong.push(await arrives(mark, keysFor(mark, 1)));
    }
    wrong.push(await stays(forward));
    for (const mark of every.slice(0, -1).reverse()) {
      await back();
      wrong.push(await arrives(mark, keysFor(mark, -1)));
    }
    wrong.push(await stays(back));
    const failed = wrong.filter(Boolean);
    said(failed.length === 0, `${where}: each of the ${every.length} changes once, in order, one mark, in sight, and no going round (${failed[0] ?? 'all'})`);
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
