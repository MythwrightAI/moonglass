// A board (decision 0030), on the demo's orders (Alt+B): a column of 300 cards drawing only those in sight; the keyboard
// through the cards; a card moved by Alt and an arrow and by `m` and a column's letter; moves refused as a server would
// (a column at its limit, an order shipped before what it waits on), said as a toast with the card back; a card dragged
// to another column with a ghost and a drop line, and a drag called off by Esc; Enter opening a card, and one title press opening
// one, once for a double press and not for a card carried; nothing over a board taller than its room scrolled as a card
// takes the keyboard (moonglass-205). Its shot is held to a baseline.
//
//   node test/board.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { pressedWhereItStands } from './boardpress.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('board', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.mg-board-card');
  await page.waitForTimeout(300);
  const columnOf = (id) => page.evaluate((id) => document.querySelector(`[data-card="${id}"]`)?.closest('[data-column-id]')?.dataset.columnId ?? null, id);
  const counts = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.mg-board-column')].map((one) => [one.dataset.columnId, one.querySelector('.mg-board-count').textContent])));
  const focused = () => page.evaluate(() => document.activeElement?.dataset.card ?? null);
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);

  // A long column draws only the cards in sight.
  const drawn = await page.locator('[data-column-id="ordered"] .mg-board-card').count();
  said((await counts()).ordered === '300' && drawn > 0 && drawn <= 24, `a column of 300 cards draws only those in sight (${drawn} drawn)`);

  // The keyboard: across to the next column, along it, to its end.
  await page.locator('[data-card="SO-52011"]').focus();
  await page.keyboard.press('ArrowRight');
  const across = await focused();
  await page.keyboard.press('ArrowDown');
  const along = await focused();
  await page.keyboard.press('End');
  const last = await focused();
  said(across === 'SO-52000' && along === 'SO-52001' && last === 'SO-52003', `the arrows go across and along the columns, End to a column's last (${across}, ${along}, ${last})`);

  // Keep the two refusals visible through the extra drag and the card-opened shot.
  await page.evaluate(() => window.moonglassDemo.app.toasts.hold(true));

  // Alt and an arrow move a card to the column beside; one past a column's limit is refused, and stays.
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(250);
  const moved = await columnOf('SO-52003');
  const full = await counts();
  await page.locator('[data-card="SO-52002"]').focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(350);
  said(moved === 'painting' && full.painting === '4 / 4' && (await columnOf('SO-52002')) === 'building' && /Painting holds at most 4/.test((await toast()) ?? ''), `Alt+→ moves a card to the next column; past a column's limit it is refused, said, and stays (${await toast()})`);

  // `m` and a column's letter: an order shipped before what it waits on is refused.
  await page.locator('[data-card="SO-52007"]').focus();
  await page.keyboard.press('m');
  const asked = await page.locator('.mg-board-naming').textContent();
  await page.keyboard.press('e');
  await page.waitForTimeout(350);
  said(/a Ordered/.test(asked ?? '') && (await columnOf('SO-52007')) === 'testing' && /waits on SO-52004/.test((await toast()) ?? ''), `m and a column's letter move a card; shipping one before what it waits on is refused (${await toast()})`);

  // The pointer: a card dragged to another column, a ghost under it and a line where it would land. The board kept the
  // column the keyboard went to in sight; Home on the first column's card brings it back.
  await page.locator('[data-card="SO-52011"]').focus();
  await page.waitForTimeout(150);
  const from = await page.locator('[data-card="SO-52011"]').boundingBox();
  const into = await page.locator('[data-column-id="building"] .mg-board-cards').boundingBox();
  await page.mouse.move(from.x + 40, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 140, { steps: 10 });
  await page.waitForTimeout(150);
  const midway = await page.evaluate(() => ({ ghost: document.querySelector('.mg-board-ghost')?.textContent, line: Boolean(document.querySelector('[data-column-id="building"] .mg-board-drop')) }));
  await pictures.look(page, 'board-drag', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.mouse.up();
  await page.waitForTimeout(350);
  said(midway.ghost && midway.line && (await columnOf('SO-52011')) === 'building', `a card dragged shows a ghost and a line where it lands, and moves there (${midway.ghost})`);

  // Esc calls a drag off: nothing moves.
  const second = await page.locator('[data-card="SO-52012"]').boundingBox();
  await page.mouse.move(second.x + 40, second.y + 30);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 60, { steps: 8 });
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(300);
  said((await columnOf('SO-52012')) === 'ordered' && (await page.locator('.mg-board-ghost').count()) === 0, 'Esc calls a drag off and the card stays');

  // The release went elsewhere after the ghost reached another column.
  await page.mouse.move(second.x + 40, second.y + 30);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 60, { steps: 8 });
  await page.waitForSelector('[data-column-id="building"] .mg-board-drop');
  await page.evaluate(() => window.addEventListener('pointerup', (event) => event.stopImmediatePropagation(), { once: true, capture: true }));
  await page.mouse.up();
  await page.mouse.move(into.x + 65, into.y + 60);
  await page.waitForSelector('.mg-board-ghost', { state: 'detached' });
  await page.mouse.click(2, 2);
  said(await columnOf('SO-52012') === 'ordered', 'a move without the button cancels a missed release without dropping the card');

  // Enter opens a card; the end of a long column is reached by End, still drawing only those in sight.
  await page.locator('[data-card="SO-52012"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const opened = await toast();
  await page.keyboard.press('End');
  await page.waitForTimeout(250);
  const bottom = await focused();
  const stillFew = await page.locator('[data-column-id="ordered"] .mg-board-card').count();
  said(/^SO-52012:/.test(opened ?? '') && bottom === 'SO-52310' && stillFew <= 24, `Enter opens a card; End reaches the last of 300, still drawing only ${stillFew} (${bottom})`);

  // One title press opens a card (moonglass-205); a double press opens it once; a card carried and let go on itself opens nothing.
  await page.locator('[data-card="SO-52310"]').focus();
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.activeElement?.dataset?.card && document.activeElement.closest('.mg-board-cards').scrollTop === 0, null, { timeout: 5000 });
  await page.evaluate(() => {
    const { toasts } = window.moonglassDemo.app;
    const add = toasts.add.bind(toasts);
    window.openedCards = [];
    toasts.add = (text, ...rest) => (window.openedCards.push(String(text).split(':')[0]), add(text, ...rest));
  });
  const openedCards = () => page.evaluate(() => window.openedCards.splice(0).join());
  const middle = async (id, part = '[data-card-title]') => {
    // Where it stands once it is still: a card that is given the keyboard brings its column to it a frame later.
    return page.evaluate(async (which) => {
      let was = null;
      for (let same = 0, end = performance.now() + 5000; same < 4 && performance.now() < end; ) {
        const box = document.querySelector(which)?.getBoundingClientRect();
        const now = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        same = now && was && now.x === was.x && now.y === was.y ? same + 1 : 0;
        was = now;
        await new Promise(requestAnimationFrame);
      }
      return was;
    }, `.mg-view:not([hidden]) [data-card="${id}"] ${part}`);
  };
  const body = await middle('SO-52013', '.mg-board-top');
  await page.mouse.click(body.x, body.y);
  const byBody = await openedCards();
  said(byBody === '' && (await focused()) === 'SO-52013', `pressing the body selects the card and opens ${byBody || 'nothing'}`);
  // A quick press is over before the board is drawn again: what moves after it carries nothing.
  await page.mouse.move(body.x + 60, body.y + 90, { steps: 4 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const ghosts = await page.locator('.mg-board-ghost').count();
  said(ghosts === 0, `after a quick press the pointer carries nothing (${ghosts || 'no'} card)`);

  // The title says it opens as it is pointed at, with a line under it; the rest of the card does not.
  const lined = async (part) => {
    const at = await middle('SO-52014', part);
    await page.mouse.move(at.x, at.y);
    return page.evaluate(() => getComputedStyle(document.querySelector('.mg-view:not([hidden]) [data-card="SO-52014"] [data-card-title]')).textDecorationLine);
  };
  const [off, on] = [await lined('.mg-board-top'), await lined('[data-card-title]')];
  said(off === 'none' && on === 'underline', `a title is underlined as it is pointed at (${on}), and not as the rest of its card is (${off})`);
  const one = await middle('SO-52014');
  await page.mouse.click(one.x, one.y);
  await page.mouse.move(2, 2);
  // The title opened this card, with neither a keyboard mark nor a pointer over it.
  await page.waitForFunction(() => window.openedCards.includes('SO-52014') &&
    document.activeElement?.matches('[data-card="SO-52014"].is-picked:not(:focus-visible):not(:hover)'));
  const byPress = await openedCards();
  // The plain shot is written before the baseline masks are applied.
  const hidden = pictures.shooting && await page.addStyleTag({ content: '.mg-toasts { visibility: hidden !important }' });
  await pictures.look(page, 'card-opened', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.evaluate(() => window.moonglassDemo.app.toasts.hold(false));
  if (hidden) await hidden.evaluate((style) => style.remove());
  const two = await middle('SO-52015');
  await page.mouse.dblclick(two.x, two.y);
  const byDouble = await openedCards();
  await page.mouse.move(two.x, two.y);
  await page.mouse.down();
  await page.mouse.move(two.x + 30, two.y, { steps: 4 });
  await page.waitForSelector('.mg-board-ghost');
  await page.mouse.move(two.x, two.y, { steps: 4 });
  await page.mouse.up();
  await page.waitForSelector('.mg-board-ghost', { state: 'detached' });
  const byCarry = await openedCards();
  said(byPress === 'SO-52014' && byDouble === 'SO-52015' && byCarry === '', `one title press opens a card (${byPress}), a double press once (${byDouble}), a card carried back onto itself nothing (${byCarry || 'nothing'})`);

  // The board's view put out of sight with a card picked at a column's end: the page goes on answering (0.48.1; it asked
  // the hidden column to scroll every frame, for ever).
  await page.evaluate(() => document.activeElement?.blur());
  const away = Date.now();
  await page.keyboard.press('Alt+8');
  const answered = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))).catch(() => false);
  said(answered && Date.now() - away < 5000, `the board put out of sight with a card picked, the page still answers (${Date.now() - away} ms)`);
  await page.keyboard.press('Alt+b');

  // The Lanes (decision 0074): the same orders as Mythwright draws a board, columns open and cards as tall as their face.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Alt+B');
  const lanes = '.mg-board[data-columns="open"]';
  await page.waitForSelector(`${lanes} .mg-board-card`);
  const laid = () =>
    page.evaluate((lanes) => {
      const board = document.querySelector(lanes);
      const columns = [...board.querySelectorAll('.mg-board-column')];
      const stacks = columns.map((column) => [...column.querySelectorAll('.mg-board-card')].map((card) => ({ id: card.dataset.card, top: parseFloat(card.style.top), height: card.getBoundingClientRect().height })).sort((a, b) => a.top - b.top));
      return {
        borders: columns.map((one) => getComputedStyle(one).borderTopColor),
        widths: columns.map((one) => Math.round(one.getBoundingClientRect().width)),
        says: columns.map((one) => one.querySelector('.mg-board-says')?.textContent ?? ''),
        letters: columns.filter((one) => getComputedStyle(one.querySelector('.mg-board-letter')).display !== 'none').length,
        heights: [...new Set(stacks.flat().map((one) => Math.round(one.height)))].length,
        // Each card stands its own height and the gap under the one above it.
        overlaps: stacks.flatMap((cards) => cards.slice(1).filter((card, at) => Math.abs(card.top - (cards[at].top + cards[at].height + 6)) > 0.5).map((card) => card.id)),
        ordered: columns[0].querySelectorAll('.mg-board-card').length,
      };
    }, lanes);
  await page.waitForFunction((lanes) => [...document.querySelectorAll(`${lanes} .mg-board-card`)].every((card) => card.getBoundingClientRect().height > 0), lanes, { timeout: 5000 }).catch(() => {});
  // Cards are measured as they are drawn; wait until each stands under the one above it, or say what is left.
  const settled = (lanes) => {
    const lists = [...document.querySelectorAll(`${lanes} .mg-board-space`)];
    return lists.every((list) => {
      const cards = [...list.querySelectorAll('.mg-board-card')].map((card) => ({ top: parseFloat(card.style.top), height: card.getBoundingClientRect().height })).sort((a, b) => a.top - b.top);
      return cards.every((card, at) => at === 0 || Math.abs(card.top - (cards[at - 1].top + cards[at - 1].height + 6)) <= 0.5);
    });
  };
  await page.waitForFunction(settled, lanes, { timeout: 5000 }).catch(() => {});
  const open = await laid();
  said(open.borders.every((one) => one === 'rgba(0, 0, 0, 0)') && new Set(open.widths).size === 1 && open.says[1] === 'On the body line, a shift each.' && open.letters === 0, `columns open: no box, sharing the width (${open.widths[0]} px each), a sentence under each name, no letters until m`);
  said(open.heights >= 2 && open.overlaps.length === 0 && open.ordered <= 30, `each card as tall as its face (${open.heights} heights), one under the other with nothing overlapping (${open.overlaps.join(", ") || "none"}), a column of 300 still drawing ${open.ordered}`);
  await page.mouse.move(700, 845);
  await pictures.look(page, 'board-lanes', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.locator(`${lanes} [data-card="SO-52000"]`).focus();
  await page.keyboard.press('m');
  await page.waitForSelector(`${lanes}[data-naming]`, { timeout: 3000 }).catch(() => {});
  const naming = (await laid()).letters;
  await page.keyboard.press('Escape');
  await page.locator(`${lanes} [data-card="SO-52011"]`).focus();
  await page.keyboard.press('End');
  await page.waitForFunction((lanes) => document.activeElement?.closest(lanes) && document.activeElement?.dataset.card === 'SO-52310', lanes, { timeout: 5000 }).catch(() => {});
  // The card is in sight once the cards drawn on the way are measured and their moves have run (`top` eases).
  await page
    .waitForFunction(() => {
      const card = document.activeElement;
      const list = card?.closest('.mg-board-cards');
      return list && card.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 0.5 && card.getBoundingClientRect().top >= list.getBoundingClientRect().top - 0.5;
    }, null, { timeout: 5000 })
    .catch(() => {});
  const lastLane = await page.evaluate((lanes) => {
    const card = document.activeElement;
    const list = card?.closest('.mg-board-cards');
    if (!card || !list) return null;
    const box = card.getBoundingClientRect();
    const room = list.getBoundingClientRect();
    return { id: card.dataset.card, whole: box.top >= room.top - 0.5 && box.bottom <= room.bottom + 0.5, drawn: list.querySelectorAll('.mg-board-card').length };
  }, lanes);
  await page.waitForFunction(settled, lanes, { timeout: 5000 }).catch(() => {});
  const after = await laid();
  said(naming === 5 && lastLane?.id === 'SO-52310' && lastLane.whole && lastLane.drawn <= 30 && after.overlaps.length === 0, `m shows the letters (${naming}); End reaches the last of 300 whole in sight, ${lastLane?.drawn} drawn, nothing overlapping`);

  // A page whose board is taller than its room (moonglass-205): a card pressed, and one the keys go to, scroll nothing over
  // the columns: the tabs and Add card stay where they are.
  const over = await page.evaluate(async (lanes) => {
    const board = document.querySelector(lanes);
    const boxes = [];
    for (let at = board.parentElement; at; at = at.parentElement) boxes.push(at);
    const page = board.closest('.demo-lanes');
    const was = [board.style.cssText, page.style.cssText];
    board.style.cssText += ';flex:none;height:1400px';
    page.style.cssText += ';overflow:auto;height:420px;min-height:0';
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    window.putBack = () => ((board.style.cssText = was[0]), (page.style.cssText = was[1]));
    window.scrolledOver = () => boxes.filter((one) => one.scrollTop > 0).length;
    boxes.forEach((one) => (one.scrollTop = 0));
    return page.scrollHeight - page.clientHeight;
  }, lanes);
  const card = page.locator(`${lanes} [data-column-id="building"] .mg-board-card`).first();
  const at = await card.boundingBox();
  await page.mouse.dblclick(at.x + 20, at.y + 10);
  await viewOpened(page);
  const afterPress = await page.evaluate(() => window.scrolledOver());
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await viewOpened(page);
  const afterKeys = await page.evaluate((lanes) => ({ scrolled: window.scrolledOver(), on: document.activeElement?.closest(lanes) !== null }), lanes);
  await page.evaluate(() => window.putBack());
  said(over > 100 && afterPress === 0 && afterKeys.scrolled === 0 && afterKeys.on, `a card pressed or gone to in a board ${over} px taller than its room scrolls nothing over the columns (${afterPress} and ${afterKeys.scrolled} scrolled)`);

  // Gap 44: the count at the head's right end, a menu beside a column's name by pointer and keys, its context the
  // column's; and the head's and a card's room, the name's weight and the count's type as tokens.
  const head = await page.evaluate((lanes) => {
    const column = document.querySelector(`${lanes} .mg-board-column`);
    const box = column.querySelector('.mg-board-head').getBoundingClientRect();
    const count = column.querySelector('.mg-board-count');
    const name = column.querySelector('.mg-board-name').getBoundingClientRect();
    const menu = column.querySelector('.mg-board-head [aria-haspopup="menu"]');
    const room = getComputedStyle(column.querySelector('.mg-board-head'));
    return { countEnd: Math.round(box.right - parseFloat(room.paddingRight) - count.getBoundingClientRect().right), countFont: getComputedStyle(count).fontFamily === getComputedStyle(column.querySelector('.mg-board-name')).fontFamily, menuAfter: menu && Math.round(menu.getBoundingClientRect().left - name.right), label: menu?.getAttribute('aria-label') };
  }, lanes);
  // Gap 75: a column's menu button marked where the app says, in words to a screen reader.
  const marked = await page.evaluate((lanes) => [...document.querySelectorAll(`${lanes} .mg-board-head [aria-haspopup="menu"]`)].map((one) => (one.querySelector('.mg-icon-mark') ? one.getAttribute('aria-label') : null)).filter(Boolean), lanes);
  const menuItems = () => page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]')].map((one) => one.textContent.trim()));
  await page.locator(`${lanes} .mg-board-column >> nth=1`).locator('.mg-board-head [aria-haspopup="menu"]').click();
  await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]', { timeout: 3000 }).catch(() => {});
  const byPointer = await menuItems();
  // Gap 62: a quiet heading over the items, never chosen, and a faint line of words under an item's label.
  const quiet = await page.evaluate(() => {
    const menu = document.querySelector('.mg-menu:not([data-presence="leaving"])');
    const heading = menu.querySelector('.mg-menu-heading');
    const hint = menu.querySelector('.mg-menu-hint');
    const label = hint?.parentElement.querySelector('.mg-menu-label');
    const faced = menu.querySelector('.mg-menu-item .mg-menu-face')?.closest('.mg-menu-item');
    const words = faced?.querySelector('.mg-menu-label');
    return { face: faced?.querySelector('.mg-avatar')?.getAttribute('aria-label'), lines: words ? Math.round(words.getBoundingClientRect().height / parseFloat(getComputedStyle(words).lineHeight)) : 0, inside: faced && words && words.getBoundingClientRect().right <= faced.getBoundingClientRect().right + 1, heading: heading?.textContent, role: heading?.getAttribute('role'), hint: hint?.textContent, under: hint && label && hint.getBoundingClientRect().top >= label.getBoundingClientRect().bottom - 1, faint: hint && getComputedStyle(hint).color !== getComputedStyle(label).color, current: menu.querySelector('[data-current]')?.textContent };
  });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  await page.locator(`${lanes} .mg-board-column >> nth=0`).locator('.mg-board-head [aria-haspopup="menu"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]', { timeout: 3000 }).catch(() => {});
  const byKeys = await menuItems();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('The rules for')), null, { timeout: 3000 }).catch(() => {});
  const ran = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).find((one) => one.includes('The rules for')));
  said(marked.join() === 'More for Building (A rule is paused)' && quiet.face === 'line-bot' && quiet.lines >= 2 && quiet.inside, `a column's menu button marked where the app says (${marked.join()}); a menu line with the app's face (${quiet.face}) wrapping over ${quiet.lines} lines inside the menu`);
  said(quiet.heading === 'The bot' && quiet.role === 'presentation' && quiet.hint === 'What the bot does as a card comes here' && quiet.under && quiet.faint, `a menu's quiet heading (${quiet.heading}), never an item, and a faint line under an item's label (${quiet.hint})`);
  said(head.countEnd >= 0 && head.countEnd <= 1 && head.countFont && head.menuAfter >= 0 && head.menuAfter <= 10 && /^Rules for \w+What the bot does/.test(byPointer[0] ?? '') && byPointer[0] !== byKeys[0] && /The rules for/.test(ran ?? ''), `the count at the head's right end in its words; a menu just after a column's name (${head.label}), its own by the pointer (${byPointer[0]}) and by the keys (${ran})`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'board-head-top': 10, 'board-head-side': 12, 'board-head-bottom': 6, 'board-name-weight': 650, 'board-count-size': 13, 'board-count-weight': 650, 'board-card-block': 9, 'board-card-inline': 10, 'board-card-lines': 5 }));
  const tokened = await page.evaluate((lanes) => {
    const head = getComputedStyle(document.querySelector(`${lanes} .mg-board-head`));
    const count = getComputedStyle(document.querySelector(`${lanes} .mg-board-count`));
    const card = getComputedStyle(document.querySelector(`${lanes} .mg-board-card`));
    return `${head.paddingTop} ${head.paddingRight} ${head.paddingBottom}; ${getComputedStyle(document.querySelector(`${lanes} .mg-board-name`)).fontWeight}; ${count.fontSize} ${count.fontWeight}; ${card.paddingTop} ${card.paddingLeft} ${card.rowGap}`;
  }, lanes);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'board-head-top': 8, 'board-head-side': 10, 'board-head-bottom': 8, 'board-name-weight': 600, 'board-count-size': 11, 'board-count-weight': 400, 'board-card-block': 7, 'board-card-inline': 9, 'board-card-lines': 4 }));
  said(tokened === '10px 12px 6px; 650; 13px 650; 9px 10px 5px', `a head's room, its name's weight, its count's type and a card's room by tokens (${tokened})`);
  await page.getByRole('button', { name: 'Search Orders', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search Orders' }).fill('no-order-has-this-title');
  await page.waitForFunction((board) => !document.querySelector(board + ' .mg-board-card'), lanes);
  const empty = await page.locator(lanes + ' .mg-board-count').allTextContents();
  said(empty.length > 0 && empty.every(count => /^0( |$)/.test(count)), 'a search matching no cards shows zero in every lane ' + JSON.stringify(empty));
  await page.evaluate(() => {
    const { app, watched } = window.moonglassDemo;
    window.advance = watched.move.bind(watched);
    window.moves = [];
    watched.move = (...args) => {
      window.moves.push(args);
      if (window.hold) return new Promise(resolve => { window.answer = resolve; });
      return false;
    };
    app.openView('watch');
  });
  const watch = page.locator('.mg-board[aria-label="Production"]');
  await watch.waitFor();
  await viewOpened(page);
  const order = (n) => watch.locator(`[data-card="SO-${52000 + n}"]`);
  const mode = (value) => page.getByLabel('Card moves').evaluate((select, value) => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  const offers = () => watch.locator('.mg-board-ghost,.mg-board-drop,.mg-board-naming,.is-dragged').count();
  const places = () => watch.locator('.mg-board-card').evaluateAll(cards => cards.map(card =>
    [card.dataset.card, card.closest('section').dataset.columnId, card.style.top].join('/')).join());
  const calls = () => page.evaluate(() => window.moves.splice(0).length);
  const advanceFocused = async (after) => {
    const before = await focused();
    await page.evaluate(() => window.advance('SO-52001', 'painting', 'SO-52004'));
    await watch.locator('[data-column-id="painting"] [data-card="SO-52001"]').waitFor();
    said(before === 'SO-52001' && await focused() === before, `the keyboard follows a card moved by the source after ${after}`);
    await page.evaluate(() => window.moonglassDemo.watched.reset());
    await watch.locator('[data-column-id="building"] [data-card="SO-52001"]').waitFor();
  };
  for (const setting of ['reason', 'manual']) {
    await mode(setting);
    // The browser can take a touch for scrolling before the board draws again.
    await order(2).evaluate(el => {
      for (const type of ['pointerdown', 'pointercancel']) {
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', button: 0 }));
      }
    });
    await order(1).focus();
    await advanceFocused(`an immediate pointercancel (${setting})`);
    await order(1).click({ position: { x: 4, y: 4 } });
    await advanceFocused(`a click (${setting})`);
    await order(0).focus();
    await page.keyboard.press('ArrowDown');
    await advanceFocused(`ArrowDown (${setting})`);
  }
  await mode('reason');
  const still = await places();
  const cursor = (element) => element.evaluate(el => getComputedStyle(el).cursor);
  said(await watch.getAttribute('data-readonly') !== null && await cursor(order(1)) === 'default' &&
    await cursor(order(1).locator('[data-card-title]')) === 'pointer', 'only the opening title offers a hand on a read-only card');
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] });
  const dragAcross = async (byTouch) => {
    const { x, y } = await order(1).boundingBox();
    if (byTouch) await finger('touchStart', x + 24, y + 8);
    else {
      await page.mouse.move(x + 24, y + 8);
      await page.mouse.down();
    }
    await viewOpened(page);
    if (byTouch) {
      for (let i = 1; i <= 9; i++) await finger('touchMove', x + 24 + i * 30, y + 8);
    } else await page.mouse.move(x + 294, y + 8, { steps: 9 });
    await viewOpened(page);
  };
  // Keep the browser from taking the horizontal gesture as a pan. Test native scrolling below.
  const pan = await page.addStyleTag({ content: '.mg-board-card { touch-action: none }' });
  for (const byTouch of [false, true]) {
    await dragAcross(byTouch);
    const during = await offers();
    if (byTouch) await finger('touchEnd');
    else await page.mouse.up();
    await viewOpened(page);
    const count = await calls();
    said(!during && !count && await places() === still, `a 270 px ${byTouch ? 'touch' : 'mouse'} drag offers and moves nothing`);
  }
  await pan.evaluate(el => el.remove());
  await openedCards();
  for (const setting of ['silent', 'reason']) {
    await mode(setting);
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'm']) {
      await order(1).focus();
      const taken = await order(1).evaluate((el, key) => [false, true].map(repeat =>
        !el.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: key !== 'm', repeat, bubbles: true, cancelable: true }))), key);
      const during = await offers();
      if (key === 'm') await page.keyboard.press('c');
      await viewOpened(page);
      const words = await openedCards();
      const count = await calls();
      said(!during && !count && await places() === still && taken.every(one => one === (setting === 'reason')) &&
        words === (setting === 'reason' ? 'Only the factory moves orders.' : ''), `${setting} read-only board, held ${key} (${taken}, ${count} moves, "${words}")`);
    }
  }
  await order(0).focus();
  await page.keyboard.press('Alt+ArrowUp');
  said(!await openedCards(), 'no refusal at the top of the column');
  const title = await order(1).locator('[data-card-title]').boundingBox();
  await page.mouse.move(title.x + 4, title.y + 5);
  await page.mouse.down();
  await viewOpened(page);
  await page.mouse.move(title.x + 18, title.y + 5, { steps: 4 });
  await viewOpened(page);
  await page.mouse.up();
  const pressed = await order(1).evaluate(el => el.matches('.is-picked:focus:not(:focus-visible)'));
  await page.keyboard.press('Enter');
  said(pressed && await openedCards() === 'SO-52001,SO-52001', 'a wandering title click selects without a keyboard mark and opens, then Enter opens');
  const visited = [];
  for (const key of ['End', 'Home', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
    await page.keyboard.press(key);
    visited.push(await focused());
  }
  said(visited.join() === 'SO-52003,SO-52000,SO-52001,SO-52005,SO-52004,SO-52000', 'End, Home and the four arrows still visit cards');
  await order(1).getByRole('button').click();
  said(await openedCards() === 'Details for SO-52001', 'a control in the face keeps its press');
  await watch.locator('.mg-board-head button').first().click();
  said((await menuItems()).some(item => item.includes('Ordered')), 'a column menu still opens');
  await page.keyboard.press('Escape');
  const list = watch.locator('.mg-board-cards').first();
  const box = await list.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 90);
  await page.mouse.wheel(0, 210);
  await page.waitForFunction(el => el.scrollTop > 100, await list.elementHandle());
  const start = await list.evaluate(el => el.scrollTop);
  await finger('touchStart', box.x + 30, box.y + 220);
  for (let i = 1; i <= 10; i++) await finger('touchMove', box.x + 30, box.y + 220 - i * 16);
  await finger('touchEnd');
  await viewOpened(page);
  said(await list.evaluate(el => el.scrollTop) > start + 60 && !await calls(), 'wheel and finger scroll the column past the pressed card');
  const search = page.getByLabel('Find orders');
  await search.fill('Lyon');
  said(await order(1).count() === 1 && await order(0).count() === 0, 'search keeps only matching cards');
  await search.fill('');
  await order(1).focus();
  await advanceFocused('a finger scroll');
  for (const action of ['drag', 'name']) {
    await mode('manual');
    await order(1).focus();
    if (action === 'drag') await dragAcross(false);
    else await page.keyboard.press('m');
    const began = await offers();
    await mode('reason');
    const stopped = !await offers();
    if (action === 'drag') await page.mouse.up();
    else await page.keyboard.press('c');
    said(began && stopped && !await calls(), `turning on read-only cancels a ${action} in progress`);
  }
  await mode('manual');
  await page.evaluate(() => { window.hold = true; window.openedCards = []; });
  await order(1).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForFunction(() => !!window.answer);
  await mode('reason');
  const column = () => order(1).evaluate(el => el.closest('section').dataset.columnId);
  const pending = await column();
  await page.evaluate(() => window.answer('The line is full.'));
  await viewOpened(page);
  said(pending === 'painting' && await column() === 'building' && await openedCards() === 'The line is full.',
    'a pending move still shows and receives its refusal after the switch');
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
  await pressedWhereItStands(browser, address, said);
} finally {
  await browser.close();
}
process.exit(end('board'));
