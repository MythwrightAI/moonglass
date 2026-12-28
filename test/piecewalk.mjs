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
      window.comparePieces = ({groups, alone, layout, width = 900}) => {
        let many = document.querySelector('#pieces');
        if (!many) {
          many = document.body.appendChild(document.createElement('div'));
          many.id = 'pieces';
          many.style.cssText = 'position:fixed;left:0;top:0;height:600px;overflow:auto;background:var(--mg-bg);z-index:10001';
        }
        many.style.width = width + 'px';
        render(groups.map((group, at) => h(alone ? 'div' : DiffPieces, {key: at}, group.map(({id, closed, hidden, box, ...props}) =>
          h('details', {key: id, id: 'piece-' + id, open: !closed, style: {display: hidden ? 'none' : ''}}, h('summary', null, id),
            h(DiffView, {...props, label: id, layout, notes: box ? [{side: 'newer', line: box, under: h('textarea', {'aria-label': 'A reply'})}] : undefined}))))), many);
      };
    ` },
  });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });

  // Every line says its own number, the same on both sides, so a change is known by it.
  const part = (id, from, count, changed, props = {}) => {
    const text = (word) => Array.from({ length: count }, (_, k) =>
      `line ${from + k} ${changed.includes(k) ? word : 'stays'}${props.long && k > 30 && k < 60 ? ' and runs on'.repeat(30) : ''}`).join('\n');
    const { long, ...rest } = props;
    return { id, older: text('was'), newer: text('now'), olderFrom: from, newerFrom: from, ...rest };
  };
  const first = part('first', 10, 25, [3, 20]);
  const same = part('same', 100, 12, []);
  const third = part('third', 200, 25, [5, 20]);
  const lastPiece = (tall) => part('last', 300, 160, [5, 70, 140], { long: true, around: 200, tall });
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
  const lineBox = (id) => page.locator(`#piece-${id} .mg-diff-rows`);
  const arrow = (id, way) => page.locator(`#piece-${id} [aria-label="${way > 0 ? 'The next change' : 'The change before'}"]`);
  // What is marked in the whole page of pieces, whether its row can be seen, and where the keyboard is.
  const looked = () => page.evaluate(() => {
    const many = document.querySelector('#pieces');
    const rows = [...many.querySelectorAll('.mg-diff-row.is-at')];
    const marks = rows.map((row) => `${row.closest('details').id.slice(6)} ${[...row.querySelectorAll('.mg-diff-num')].map((num) => num.textContent).find(Boolean)}`);
    const within = [many, rows[0]?.closest('.mg-diff-rows')].map((one) => one?.getBoundingClientRect());
    const row = rows[0]?.getBoundingClientRect();
    const seen = !!row && within.every((box) => row.top >= box.top - 1 && row.bottom <= Math.min(box.bottom, innerHeight) + 1);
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

  // A file in three pieces after n has gone from the first to the second, for whoever looks at the work.
  await fresh({ groups: [[part('first', 10, 9, [4]), part('second', 100, 9, [4]), part('third', 200, 9, [4])]], layout: 'one' });
  await lineBox('first').focus();
  await page.keyboard.press('n');
  await arrives('first 14', 'first');
  await page.keyboard.press('n');
  said(!await arrives('second 104', 'second'), 'n from the first piece to the second, for the picture');
  await page.mouse.move(1400, 845);
  await frames();
  await page.locator('#pieces').screenshot({ path: 'test/out/diff-pieces.png' });
  await page.evaluate(() => document.querySelector('#pieces').remove());
}
