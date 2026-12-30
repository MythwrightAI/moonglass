// A press scrolls no board (moonglass-386), on a board of the check's own, small enough that its columns are cut at the
// foot and at its side. Pressed with the button down and up apart and a drawn frame between: a locator's own click
// scrolls a card into sight before it presses, and would hide the fault. test/board.mjs runs it.

import { waitForBadge } from '../src/check/browser.mjs';

export async function pressedWhereItStands(browser, address, said) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] });
  const frames = (n = 2) => page.evaluate(async (n) => { for (let i = 0; i < n; i += 1) await new Promise(requestAnimationFrame); }, n);
  // Long enough for a card to be drawn, measured and eased, and for anything that would scroll to have done so.
  const still = async () => { await frames(3); await page.waitForTimeout(500); await frames(); };
  // Whether a column came to rest within 10 s: the same place over ten frames and 200 ms together. A slowed page can show
  // one place for a few frames in the middle of a glide (moonglass-420).
  const atRest = (column) => page.evaluate((column) => new Promise((done) => {
    const list = document.querySelector(`#pressed [data-column-id="${column}"] .mg-board-cards`);
    const end = performance.now() + 10000;
    let top = list.scrollTop;
    let since = performance.now();
    let held = 0;
    const look = () => {
      const now = performance.now();
      if (list.scrollTop === top) held += 1;
      else [top, since, held] = [list.scrollTop, now, 0];
      if (held >= 10 && now - since >= 200) done(true);
      else if (now > end) done(false);
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }), column);
  const mount = async ({ fit = 'fixed', readOnly = false } = {}) => {
    await page.evaluate(({ fit, readOnly }) => {
      const { preact, jsx, kit } = window.moonglassParts;
      let host = document.querySelector('#pressed');
      if (!host) {
        const parent = document.body.appendChild(document.createElement('div'));
        parent.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--mg-bg)';
        parent.appendChild(document.createElement('input')).id = 'before';
        host = parent.appendChild(document.createElement('div'));
        host.id = 'pressed';
        parent.appendChild(document.createElement('input')).id = 'after';
      }
      preact.render(null, host);
      host.style.cssText = 'width:400px;height:330px';
      const columns = ['A', 'B', 'C'].map((id) => ({ id, name: `Column ${id}` }));
      let cards = columns.flatMap(({ id }) => Array.from({ length: 40 }, (_, i) => ({ id: `${id}${i}`, title: `Card ${id}${i}`, column: id, kind: 'fix', n: i })));
      let heard;
      const move = (id, column, before) => {
        const card = { ...cards.find((one) => one.id === id), column };
        cards = cards.filter((one) => one.id !== id);
        const at = before ? cards.findIndex((one) => one.id === before) : cards.length;
        cards.splice(at, 0, card);
        heard();
      };
      window.opened = [];
      window.sourceMoves = move;
      window.columnOfCard = (id) => cards.find((one) => one.id === id).column;
      const source = { columns: () => columns, stands: () => 'here', cards: (column) => cards.filter((one) => one.column === column), move, listen: (fn) => ((heard = fn), () => {}) };
      const face = fit === 'face'
        ? (card) => jsx.jsxs('div', { style: { height: `${60 + (card.n % 5) * 30}px` }, children: [jsx.jsx('div', { style: { height: '20px' }, children: card.id }), jsx.jsx('span', { 'data-card-title': '', children: card.title })] })
        : undefined;
      const draw = (query) => preact.render(jsx.jsx(kit.Board, { source, label: 'Pressed', fit, face, readOnly, query, onOpen: (card) => window.opened.push(card.id) }), host);
      window.search = draw;
      window.sourceRemoves = (id) => {
        cards = cards.filter((one) => one.id !== id);
        heard();
      };
      draw('');
    }, { fit, readOnly });
    await page.mouse.move(1400, 850);
    await still();
  };
  const card = (id) => `#pressed [data-card="${id}"]`;
  const list = (column) => `#pressed [data-column-id="${column}"] .mg-board-cards`;
  const at = (column = 'A') => page.evaluate((column) => ({
    top: Math.round(document.querySelector(`#pressed [data-column-id="${column}"] .mg-board-cards`).scrollTop),
    left: Math.round(document.querySelector('#pressed .mg-board').scrollLeft),
  }), column);
  const trail = (states) => states.map((one) => `${one.top},${one.left}`).join(' → ');
  const same = (states) => states.every((one) => one.top === states[0].top && one.left === states[0].left);
  const sight = (id) => page.evaluate((id) => {
    const card = document.querySelector(`#pressed [data-card="${id}"]`);
    if (!card) return 'gone';
    const box = card.getBoundingClientRect();
    const room = card.closest('.mg-board-cards').getBoundingClientRect();
    if (box.bottom <= room.top || box.top >= room.bottom) return 'gone';
    return box.top >= room.top - 1 && box.bottom <= room.bottom + 1 ? 'whole' : 'cut';
  }, id);
  // Scrolls a column until a card is cut at its foot or its top, its title left in sight.
  const cut = async (id, edge) => {
    await page.evaluate(({ id, edge }) => {
      const list = document.querySelector(`#pressed [data-column-id="${id[0]}"] .mg-board-cards`);
      const box = list.querySelector(`[data-card="${id}"] [data-card-title]`).getBoundingClientRect();
      const room = list.getBoundingClientRect();
      list.scrollTop += edge === 'foot' ? box.bottom + 3 - room.bottom : box.top - 3 - room.top;
    }, { id, edge });
    await still();
  };
  // The middle of what is in sight of a card's title, inside its column and the board.
  const point = (id) => page.evaluate((id) => {
    const card = document.querySelector(`#pressed [data-card="${id}"]`);
    const box = card.querySelector('[data-card-title]').getBoundingClientRect();
    const room = card.closest('.mg-board-cards').getBoundingClientRect();
    const board = card.closest('.mg-board').getBoundingClientRect();
    const mid = (from, to) => (from + to) / 2;
    return { x: mid(Math.max(box.left, board.left), Math.min(box.right, board.right)), y: mid(Math.max(box.top, room.top), Math.min(box.bottom, room.bottom)) };
  }, id);
  // The column's and board's scroll before, with the button down, as it is let go and once all is still.
  const press = async (id, { byFinger = false, beside = false } = {}) => {
    const spot = await point(id);
    if (beside) spot.x += 60;
    const states = [await at(id[0])];
    if (byFinger) await finger('touchStart', spot.x, spot.y);
    else {
      await page.mouse.move(spot.x, spot.y);
      await page.mouse.down();
    }
    await frames();
    states.push(await at(id[0]));
    if (byFinger) await finger('touchEnd');
    else await page.mouse.up();
    await frames();
    states.push(await at(id[0]));
    await still();
    states.push(await at(id[0]));
    return { states, opened: (await page.evaluate(() => window.opened.splice(0))).join(), chosen: (await page.locator(`${card(id)}.is-picked`).count()) === 1 };
  };

  // A card far enough down that it can be cut at either edge, the column drawn down to it first.
  const deep = async (id, edge) => {
    await page.locator(list(id[0])).evaluate((el) => { el.scrollTop = 420; });
    await still();
    await cut(id, edge);
  };

  // Every card cut at an edge of its column or of the board, its title in sight: one press opens it once, nothing moves.
  for (const fit of ['fixed', 'face']) {
    for (const byFinger of [false, true]) {
      for (const [where, id] of [['foot', 'A8'], ['top', 'A8'], ['side', 'B1'], ['top and side', 'B8']]) {
        await mount({ fit });
        // At the side the fault shows only once the board has the keyboard: another card is pressed first.
        if (where.includes('side')) await press('A0', { beside: true });
        if (where !== 'side') await deep(id, where === 'foot' ? 'foot' : 'top');
        const before = await sight(id);
        const sideCut = await page.locator(card(id)).evaluate((el) => el.getBoundingClientRect().right > el.closest('.mg-board').getBoundingClientRect().right + 1);
        const { states, opened } = await press(id, { byFinger });
        said(opened === id && same(states) && (where.includes('side') ? sideCut : before === 'cut'),
          `${fit}, ${byFinger ? 'a finger' : 'the mouse'}, cut at the ${where}: one press opens it once (${opened || 'nothing'}), scrollTop,scrollLeft ${trail(states)}`);
      }
    }
  }
  for (const byFinger of [false, true]) {
    await mount();
    await deep('A8', 'foot');
    const beside = await press('A8', { byFinger, beside: true });
    said(!beside.opened && beside.chosen && same(beside.states), `${byFinger ? 'a finger' : 'the mouse'} beside the title chooses the card and moves nothing (${trail(beside.states)})`);
  }

  // Pressed, then scrolled away: the column stays where it was left.
  for (const byFinger of [false, true]) {
    await mount();
    await press('A1', { byFinger, beside: true });
    const room = await page.locator(list('A')).boundingBox();
    if (byFinger) {
      for (let swipe = 0; swipe < 3; swipe += 1) {
        await finger('touchStart', room.x + 30, room.y + room.height - 10);
        for (let i = 1; i <= 8; i += 1) await finger('touchMove', room.x + 30, room.y + room.height - 10 - i * 26);
        await finger('touchEnd');
        await frames(4);
      }
    } else {
      await page.mouse.move(room.x + 30, room.y + 60);
      await page.mouse.wheel(0, 700);
    }
    await still();
    // A finger's swipe glides on, and a slow page is late with a wheel: where the column is left is read once it rests.
    const rested = await atRest('A');
    const left = await at();
    await page.evaluate(() => window.sourceMoves('C1', 'C', null));
    await still();
    const later = await at();
    const seen = await sight('A1');
    const by = byFinger ? 'a finger' : 'the wheel';
    said(rested && left.top > 300 && later.top === left.top && seen === 'gone', rested
      ? `a card pressed, ${by} carries the column past it and there it stays (${left.top}, ${later.top} after a redraw)`
      : `a card pressed, ${by} carries the column past it: the column never came to rest in 10 s (at ${left.top})`);
  }

  // A drag begun on a cut card: nothing scrolls as it begins, and it lands where it is let go.
  await mount();
  await deep('A8', 'foot');
  const from = await point('A8');
  const into = await page.locator(card('B0')).boundingBox();
  const dragged = [await at()];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await frames();
  dragged.push(await at());
  await page.mouse.move(from.x + 12, from.y - 4, { steps: 3 });
  await page.waitForSelector('.mg-board-ghost');
  await still();
  dragged.push(await at());
  await page.mouse.move(into.x + 20, into.y + into.height + 4, { steps: 8 });
  await frames();
  dragged.push(await at());
  await page.mouse.up();
  await still();
  const landed = await page.evaluate(() => [window.columnOfCard('A8'), [...document.querySelectorAll('#pressed [data-column-id="B"] .mg-board-card')].map((one) => one.dataset.card).indexOf('A8')]);
  const openedByDrag = await page.evaluate(() => window.opened.length);
  said(same(dragged) && landed.join() === 'B,1' && !openedByDrag, `a drag begun on a cut card scrolls nothing as it begins (${trail(dragged)}) and lands where it is let go (column ${landed[0]}, place ${landed[1]})`);

  // While the button is down nothing scrolls, whatever asks: a key, or the source carrying the card off.
  for (const asks of ['End', 'the source']) {
    await mount();
    await deep('A8', 'foot');
    const spot = await point('A8');
    const held = [await at()];
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.down();
    await frames();
    if (asks === 'End') await page.keyboard.press('End');
    else await page.evaluate(() => window.sourceMoves('A8', 'C', null));
    await still();
    held.push(await at());
    await page.mouse.up();
    said(same(held), `with the button down ${asks} scrolls nothing (${trail(held)})`);
  }

  // A key brings its card whole into sight, also as the cards on the way are still to be measured.
  for (const fit of ['fixed', 'face']) {
    for (const readOnly of [false, true]) {
      await mount({ fit, readOnly });
      const spot = await point('A0');
      await page.mouse.click(spot.x + 60, spot.y);
      await page.keyboard.press('End');
      await still();
      const end = [await sight('A39'), (await at()).top];
      // The wheel moves it on; the same key brings the card back, though the choice does not change.
      const room = await page.locator(list('A')).boundingBox();
      await page.mouse.move(room.x + 30, room.y + 60);
      await page.mouse.wheel(0, -130);
      await still();
      const wheeled = [await sight('A39'), (await at()).top];
      await page.keyboard.press('End');
      await still();
      const back = [await sight('A39'), (await at()).top];
      await page.keyboard.press('ArrowUp');
      await still();
      const up = await sight('A38');
      await page.keyboard.press('Home');
      await still();
      const home = await sight('A0');
      said(end[0] === 'whole' && wheeled[0] !== 'whole' && wheeled[1] < end[1] && back[0] === 'whole' && up === 'whole' && home === 'whole',
        `${fit}${readOnly ? ', read only' : ''}: End, ↑ and Home bring their card whole into sight (End ${end.join(' ')}, wheeled ${wheeled.join(' ')}, End again ${back.join(' ')}, ↑ ${up}, Home ${home})`);
    }
  }
  await mount();
  await page.locator(card('A0')).focus();
  await page.evaluate(() => window.sourceMoves('A0', 'C', null));
  await still();
  const carriedOff = await sight('A0');
  const kept = await page.evaluate(() => document.activeElement.dataset.card);
  said(carriedOff === 'whole' && kept === 'A0', `a card carried to another column while it has the keyboard is brought into sight there (${carriedOff})`);

  // Tab to a card cut at the foot: the browser brings it into sight.
  await mount();
  await page.locator(card('A3')).evaluate((el) => el.focus({ preventScroll: true }));
  await page.locator('#before').focus();
  await page.locator(list('A')).evaluate((el) => { el.scrollTop = 0; });
  await still();
  const tabbed = [await sight('A3'), (await at()).top];
  for (let i = 0; i < 6 && (await page.evaluate(() => document.activeElement.dataset.card)) !== 'A3'; i += 1) await page.keyboard.press('Tab');
  await still();
  const after = [await sight('A3'), (await at()).top];
  said(tabbed[0] === 'cut' && after[0] === 'whole', `Tab to a card cut at the foot brings it whole into sight (${tabbed.join(' ')} → ${after.join(' ')})`);

  // A board that shows any card has one that Tab reaches, and that card is drawn wherever the column stands.
  const keys = () => page.evaluate(() => document.activeElement?.dataset.card ?? null);
  const drawn = (column = 'A') => page.locator(`${list(column)} .mg-board-card`).evaluateAll((cards) => cards.map((one) => Number(one.dataset.card.slice(1))));
  // Cards drawn that do not stand next to any other: those kept apart from the ones in sight.
  const apart = (at) => at.filter((n) => !at.includes(n - 1) && !at.includes(n + 1)).length;
  const inOrder = (at) => at.every((n, i) => i === 0 || n > at[i - 1]);
  const wheel = async (by) => {
    const room = await page.locator(list('A')).boundingBox();
    await page.mouse.move(room.x + 30, room.y + 60);
    await page.mouse.wheel(0, by);
    await still();
  };
  // Keys from outside the board until a card has the keyboard, or the board is left behind.
  const tabTo = async (from = '#before', key = 'Tab') => {
    await page.locator(from).focus();
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press(key);
      const got = await keys();
      if (got) return got;
    }
    return null;
  };
  // The cards the board itself offers to Tab. What a browser reaches besides, out of a scroller it has focused, is not asked.
  const stops = () => page.locator('#pressed .mg-board-card[tabindex="0"]').evaluateAll((cards) => cards.map((one) => one.dataset.card).join());
  const tabOff = async () => {
    for (let i = 0; i < 12 && (await page.evaluate(() => Boolean(document.activeElement.closest('#pressed')))); i += 1) await page.keyboard.press('Tab');
  };
  // A card pressed, and the column wheeled until it is out of sight and past the cards drawn round those in sight.
  const leftBehind = async (options) => {
    await mount(options);
    await press('A2', { beside: true });
    await wheel(1400);
    return (await at()).top;
  };

  for (const fit of ['fixed', 'face']) {
    for (const readOnly of [false, true]) {
      const on = `${fit}${readOnly ? ', read only' : ''}`;
      const wheeled = await leftBehind({ fit, readOnly });
      const kept = [await keys(), await sight('A2'), (await at()).top];
      const far = await drawn();
      said(kept[0] === 'A2' && kept[1] === 'gone' && kept[2] === wheeled && wheeled > 1000 && !far.includes(3) && far[0] === 2 && apart(far) === 1 && inOrder(far),
        `${on}: a card wheeled out of sight keeps the keyboard, one card more drawn, the column left where it was wheeled (${kept.join(' ')}, drawn ${far.join()})`);
      // Its element is the same one out of sight and back.
      await wheel(-3000);
      await page.evaluate((which) => { const el = document.querySelector(which); if (el) el.kept = true; }, card('A2'));
      await wheel(1400);
      await wheel(-3000);
      const same2 = [await keys(), await page.evaluate((which) => document.querySelector(which)?.kept === true, card('A2'))];
      said(same2[0] === 'A2' && same2[1], `${on}: it is the same element out of sight and back, still with the keyboard (${same2.join(' ')})`);

      for (const [key, next] of [['ArrowDown', 'A3'], ['ArrowUp', 'A1']]) {
        await leftBehind({ fit, readOnly });
        await page.keyboard.press(key);
        await still();
        const got = [await keys(), await sight(next)];
        said(got[0] === next && got[1] === 'whole', `${on}: then ${key} goes on to ${next}, whole in sight (${got.join(' ')})`);
      }
      const before = await leftBehind({ fit, readOnly });
      await page.keyboard.press('Enter');
      await still();
      const entered = [(await page.evaluate(() => window.opened.splice(0))).join(), (await at()).top];
      said(entered[0] === 'A2' && entered[1] === before, `${on}: then Enter opens the chosen card and scrolls nothing (${entered.join(' ')})`);

      // Below the cards in sight, as above them.
      await mount({ fit, readOnly });
      await press('A0', { beside: true });
      await page.keyboard.press('End');
      await still();
      await wheel(-9000);
      const below = [await keys(), await sight('A39'), (await at()).top];
      const under = await drawn();
      await page.keyboard.press('ArrowUp');
      await still();
      const up = [await keys(), await sight('A38')];
      said(below[0] === 'A39' && below[1] === 'gone' && below[2] === 0 && under.at(-1) === 39 && apart(under) === 1 && inOrder(under) && up.join() === 'A38,whole',
        `${on}: a chosen card left below keeps the keyboard, and ↑ goes on from it (${below.join(' ')}, then ${up.join(' ')})`);

      await leftBehind({ fit, readOnly });
      await tabOff();
      const off = await keys();
      const offered = await stops();
      const again = await tabTo('#after', 'Shift+Tab');
      said(off === null && offered === 'A2' && again === 'A2', `${on}: off the board with Tab and back with Shift+Tab, the chosen card has the keyboard (${offered} ${again})`);

      await mount({ fit, readOnly });
      await wheel(1400);
      const none = await drawn();
      const reached = [await stops(), await tabTo()];
      said(none[0] === 0 && apart(none) === 1 && inOrder(none) && reached.join() === 'A0,A0', `${on}: nothing chosen and the first column wheeled down, Tab reaches its first card (${reached.join(' ')})`);
    }
    await mount({ fit });
    await press('A2', { beside: true });
    await page.evaluate(() => window.search('B1'));
    await still();
    const hidden = [await stops(), await tabTo()];
    said(hidden.join() === 'B1,B1', `${fit}: a chosen card hidden by the search, the first card shown is the one Tab reaches (${hidden.join(' ')})`);
    await mount({ fit });
    await press('A2', { beside: true });
    await page.evaluate(() => window.sourceRemoves('A2'));
    await still();
    const taken = [await stops(), await tabTo()];
    said(taken.join() === 'A0,A0', `${fit}: a chosen card taken away by the app, Tab reaches a card (${taken.join(' ')})`);
  }

  said(errors.length === 0, `the page of its own threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}
