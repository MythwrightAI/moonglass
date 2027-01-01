// A board of the app's own kind in the messaging template's list (moonglass-445), on the allotments' example page with `?own`,
// in a headless Chromium at 1280, at 900 and at 400 under a finger, and from its list at 400 by the keys: chosen in the list, it stands in the middle with its foot;
// a card on it opened beside it and closed by each way out, with the keyboard back on that card, drawn anew meanwhile or not;
// scrolled and written in as it was after another conversation; reached by an address, the search and F6; drawn by what its
// kind has opened, by its words where nobody draws it, gone, and signed out. Its shots `messaging-board-own`.
//
//   node test/messagingboard.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('messagingboard', said);
const ROOM = '.msg-room:not([hidden])';
const OPENED = '[data-messaging-opened]:not([data-presence="leaving"])';
const BOARD = `${ROOM} .msg-board`;
const FOOT = `${ROOM} > .msg-opened-foot`;
const line = (name) => `.msg-list .mg-outline-line:has-text("${name}")`;
const card = (n) => (n === 1 ? `${BOARD} [data-thing="tool-1"]` : `${BOARD} [data-thing="tool-${n}"] button`);
const wrong = [];

try {
  for (const { width, finger } of [{ width: 1280 }, { width: 900 }, { width: 400 }, { width: 400, finger: true }]) {
    const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: Boolean(finger), isMobile: Boolean(finger) });
    const page = await own.newPage();
    page.on('pageerror', (error) => wrong.push(error.message));
    // What the browser says of its own graphics on a machine with none is not the app's.
    page.on('console', (one) => ['error', 'warning'].includes(one.type()) && !/No available adapters|GL Driver Message/.test(one.text()) && wrong.push(one.text()));
    const till = (what, given) => page.waitForFunction(what, given, { timeout: 6000 }).then(() => true, () => false);
    const there = (selector) => page.waitForSelector(selector, { timeout: 6000 }).then(() => true, () => false);
    const titled = (title) => till((title) => document.querySelector('.msg-room:not([hidden]) .msg-title')?.textContent === title, title);
    const press = (selector) => (finger ? page.tap(selector) : page.click(selector));
    const opened = () => there(`${OPENED}[data-made="app:tool"]`);
    const gone = () => till(() => !document.querySelector('[data-messaging-opened]'));
    /** Where the keyboard is, in a word, once nothing has moved it for some frames. */
    const keyboard = () =>
      page.evaluate(async () => {
        const word = () => {
          const at = document.activeElement;
          if (!at || at === document.body) return 'nowhere';
          if (at.closest('.msg-list')) return 'the list';
          const card = at.closest('.msg-room:not([hidden]) .msg-board :is([data-card], [data-thing])');
          return card ? (card.dataset.card ?? card.dataset.thing) : at.matches('.msg-board') ? 'the board' : at.className || at.tagName;
        };
        let was = word();
        for (let same = 0; same < 8; ) {
          await new Promise((done) => requestAnimationFrame(done));
          const now = word();
          same = now === was ? same + 1 : 0;
          was = now;
        }
        return was;
      });
    const scrolled = () => page.evaluate((board) => document.querySelector(board).scrollTop, BOARD);
    const boxOf = (selector) => page.evaluate((selector) => (({ top, bottom }) => ({ top, bottom }))(document.querySelector(selector).getBoundingClientRect()), selector);
    const name = `${width} px${finger ? ', by a finger' : ''}`;
    const begin = async (hash = '') => {
      // Another page between, so that an address that differs by its # alone is opened anew.
      await page.goto('about:blank');
      await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&own${hash}`);
      await page.waitForSelector(hash.includes('/thing/') ? OPENED : '[data-messaging="app"]');
    };

    // One screen at a time, by the keys: the list goes out of sight with the line that had the keyboard (moonglass-456).
    if (width === 400 && !finger) {
      const lost = [];
      for (const [from, title, right] of [
        ['Enter on the line of a board', 'The shed', (at) => at === 'the board'],
        ['Enter on the line of a channel', '#plots', (at) => at.includes('mg-composer-field')],
      ]) {
        await begin('#/in/plots');
        await page.evaluate(() => (location.hash = '#/list'));
        await there('.msg-list:not([hidden])');
        await page.focus(line(from.includes('board') ? 'The shed' : 'plots'));
        await keyboard();
        await page.keyboard.press('Enter');
        const arrived = await titled(title);
        const now = await keyboard();
        if (!arrived || !right(now)) lost.push(`${from}: arrived ${arrived}, ${now}`);
      }
      said(lost.length === 0, `${name}: from the list, which goes out of sight, the keyboard is on the board or in the channel’s box${lost.length ? `; but ${lost.join('; ')}` : ''}`);
      await own.close();
      continue;
    }

    // From the list.
    await begin('#/list');
    await press(line('The shed'));
    const drawn = await till((board) => document.querySelectorAll(`${board} .shed-card`).length === 90, BOARD);
    said(drawn && (await titled('The shed')), `${name}: chosen in the list, the app’s board stands in the middle under its name`);
    if (!drawn) {
      await own.close();
      continue;
    }
    const region = await page.evaluate((board) => (({ role, tabIndex, ariaLabel, scrollHeight, clientHeight }) => ({ role, tabIndex, ariaLabel, scrolls: scrollHeight > clientHeight + 1 }))(document.querySelector(board)), BOARD);
    said(region.role === 'region' && region.tabIndex === 0 && region.ariaLabel === 'The shed' && region.scrolls, `${name}: its body has its name, takes the keyboard and scrolls by itself (${JSON.stringify(region)})`);
    const foot = await boxOf(FOOT);
    await page.evaluate((board) => (document.querySelector(board).scrollTop = 9999), BOARD);
    const after = await boxOf(FOOT);
    said(after.top === foot.top && foot.bottom <= 800 && (await boxOf(BOARD)).bottom <= foot.top + 0.1 && (await page.innerText(FOOT)).includes('Lock the shed'), `${name}: the thing’s acts stand at its foot and stay as the board scrolls`);
    const clear = await till(
      ({ board, foot }) => {
        const kept = document.querySelector('canvas.mg-backdrop-layer')?.backdrop?.probe()?.clear ?? [];
        return [board, foot].every((selector) => {
          const box = document.querySelector(selector).getBoundingClientRect();
          return kept.filter((one) => Math.abs(one.y - box.top) < 1 && Math.abs(one.height - box.height) < 1).length === 1;
        });
      },
      { board: BOARD, foot: FOOT },
    );
    said(clear, `${name}: the sky leaves the body and the foot clear, one box each`);
    await page.focus(BOARD);
    await page.keyboard.press('Control+a');
    const marks = await page.evaluate(() => getSelection().toString());
    said(marks.includes('Note on the shed') && !marks.includes('What hangs there') && !marks.includes('Allotments') && !marks.includes('Lock the shed'), `${name}: Ctrl+A in the body marks what the board says alone (${JSON.stringify(marks.trim().slice(0, 40))})`);
    const stillMarked = marks.length > 0;

    // A card pressed, and closed by each way out.
    const ways = {
      ...(width === 400 ? { '‹': () => press(`${OPENED} .msg-back`) } : { '×': () => press(`${OPENED} .msg-shut`) }),
      ...(finger ? {} : { Esc: () => page.keyboard.press('Escape') }),
      Back: () => page.goBack(),
    };
    /** Closes what is opened by one way, once the keyboard has settled there; where the keyboard is then. */
    const shut = async (close = Object.values(ways)[0]) => {
      await keyboard();
      await close();
      await gone();
      return keyboard();
    };
    // A press on words still marked gives the card no keyboard, and it is what was pressed all the same.
    if (!finger) {
      const back = [];
      for (const n of [1, 14]) {
        await page.locator(card(n)).scrollIntoViewIfNeeded();
        await page.focus(BOARD);
        await page.keyboard.press('Control+a');
        await press(card(n));
        await opened();
        back.push(await shut());
      }
      said(stillMarked && back.join() === 'tool-1,tool-14', `${name}: a card pressed among words just marked has the keyboard again once it is closed (${back.join(', ')})`);
    }
    await page.evaluate(() => getSelection().removeAllRanges());
    for (const n of [1, 14]) {
      const other = [];
      for (const [way, close] of Object.entries(ways)) {
        await page.locator(card(n)).scrollIntoViewIfNeeded();
        const at = await scrolled();
        await press(card(n));
        const came = await opened();
        const beside = await page.evaluate(() => Boolean(document.querySelector('.msg-room:not([hidden]) .msg-board')));
        const now = await shut(close);
        const moved = Math.abs((await scrolled()) - at);
        if (!came || beside !== width > 400 || now !== `tool-${n}` || moved > 1) other.push(`${way}: opened ${came}, beside ${beside}, ${now}, ${moved} px`);
      }
      said(other.length === 0, `${name}: card ${n} pressed opens ${width > 400 ? 'beside the board' : 'on a screen of its own'}; closed by ${Object.keys(ways).join(', ')}, the board is as it was and the keyboard on the card${other.length ? `; but ${other.join('; ')}` : ''}`);
    }
    if (!finger) {
      await page.focus(card(14));
      await page.keyboard.press('Enter');
      await opened();
      said((await shut(ways.Esc)) === 'tool-14', `${name}: and so by Enter`);
    }

    // Drawn anew while something was opened from it, and gone meanwhile.
    for (const n of [1, 14]) {
      await page.locator(card(n)).scrollIntoViewIfNeeded();
      await press(card(n));
      await opened();
      await keyboard();
      await page.evaluate((n) => {
        window.stood = document.querySelector(`.msg-board [data-thing="tool-${n}"]`);
        return window.moonglassDemo.shed.anew(`tool-${n}`);
      }, n);
      const now = await shut();
      said(now === `tool-${n}` && !(await page.evaluate(() => window.stood.isConnected)), `${name}: card ${n} drawn anew while it was open, the keyboard is on the one there is now (${now})`);
    }
    await press(card(14));
    await opened();
    await keyboard();
    await page.evaluate(() => window.moonglassDemo.shed.gone('tool-14'));
    const lost = await shut();
    said(lost === (finger ? 'nowhere' : 'the board'), `${name}: the card gone meanwhile, the keyboard is ${finger ? 'nowhere' : 'on the board’s body'} (${lost})`);

    // It stays while another conversation is read, and under what lies over it.
    await page.fill(`${BOARD} .shed-note input`, 'The roof leaks');
    await page.evaluate((board) => (document.querySelector(board).scrollTop = 120), BOARD);
    await keyboard();
    await page.evaluate(() => (location.hash = '#/in/plots'));
    await titled('#plots');
    await page.evaluate(() => (location.hash = '#/board/shed'));
    await titled('The shed');
    await keyboard();
    const stayed = [await scrolled(), await page.inputValue(`${BOARD} .shed-note input`)];
    await page.evaluate(() => (location.hash = '#/board/shed/thing/tool-2'));
    await opened();
    await shut();
    stayed.push(await scrolled(), await page.inputValue(`${BOARD} .shed-note input`));
    said(stayed.join() === '120,The roof leaks,120,The roof leaks', `${name}: it is as it was after another conversation and after what lay over it (${stayed.join(', ')})`);

    // By addresses. Back needs somewhere to go back to, so there it is gone to from the board.
    for (const [way, close] of Object.entries(ways)) {
      await begin(way === 'Back' ? '#/board/shed' : '#/board/shed/thing/tool-3');
      if (way === 'Back') {
        await keyboard();
        await page.evaluate(() => (location.hash = '#/board/shed/thing/tool-3'));
      }
      const came = await opened();
      const now = await shut(close);
      said(came && (await titled('The shed')) && now === (finger ? 'nowhere' : 'the board'), `${name}: a card opened by its address and closed by ${way} comes to the board, the keyboard ${finger ? 'nowhere' : 'on its body'} (${now})`);
    }
    await begin('#/board/shed#tool-57');
    const inSight = await till((board) => {
      const body = document.querySelector(board);
      const one = body?.querySelector('[data-thing="tool-57"][data-marked]')?.getBoundingClientRect();
      const box = body?.getBoundingClientRect();
      return Boolean(one && one.top >= box.top && one.bottom <= box.bottom);
    }, BOARD);
    said(inSight, `${name}: a link to a card brings it into sight`);

    // From the search.
    await begin('#/in/plots');
    await page.keyboard.press('Control+Shift+f');
    await till(() => document.activeElement?.matches('[role="dialog"] input'));
    await page.keyboard.type('Saw 30');
    await till(() => document.querySelector('[role="dialog"]').textContent.includes('1 found'));
    await page.keyboard.press('Enter');
    said((await titled('The shed')) && (await there(`${BOARD} [data-thing="tool-30"][data-marked]`)), `${name}: the search leads to a card on the board`);

    // Part to part by the keys.
    if (!finger) {
      let reached = false;
      for (let k = 0; k < 4 && !reached; k += 1) {
        await page.keyboard.press('F6');
        reached = (await keyboard()) === 'the board';
      }
      said(reached, `${name}: F6 reaches the board’s body`);
    }

    // The pictures: a card opened beside the board, and on a phone the board itself.
    if (width !== 900) {
      await begin('#/board/shed');
      if (!finger) {
        await press(card(2));
        await opened();
      }
      await keyboard();
      await page.mouse.move(2, 790);
      await pictures.look(page, `messaging-board-own${finger ? '-400' : ''}`);
    }

    // Another kind, one nobody draws, and a board that is not there.
    await begin('#/board/shed');
    await page.evaluate(() => window.moonglassDemo.shed.kind('app:rota'));
    const fallen = await till((board) => document.querySelector(board).textContent.includes('What grows is in'), BOARD);
    said(fallen && (await page.innerText(FOOT)).includes('Lock the shed'), `${name}: a kind with no board of its own has in the middle what it has opened, the acts at its foot`);
    await press(`${FOOT} button`);
    said(await till((foot) => document.querySelector(foot).textContent.includes('Lock the shed · you'), FOOT), `${name}: an act at the foot is taken and said`);
    for (const [kind, says] of [['app:ledger', 'Ninety tools, and who has them'], ['app:nothing', 'The shed']]) {
      await page.evaluate((kind) => window.moonglassDemo.shed.kind(kind), kind);
      said(await till(({ board, says }) => document.querySelector(board).textContent === says, { board: BOARD, says }), `${name}: a kind nobody draws is ${kind === 'app:ledger' ? 'what it says' : 'its title'}`);
    }
    await page.evaluate(() => (location.hash = '#/board/nothing'));
    said(await till((selector) => document.querySelector(selector)?.textContent.startsWith('That board is not here any more.'), `${ROOM} .msg-quiet`), `${name}: a board that is not there says so`);

    // Of tasks the app says only their words: the template's board stands in the middle still.
    await page.goto('about:blank');
    await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&own&about#/board/digging`);
    said((await there(`${BOARD} .mg-board`)) && (await page.innerText(BOARD)).includes('Turn the bed by the gate'), `${name}: an app that says only the words of tasks has their board as ever`);

    // On the way to a board and to a channel, the keyboard is on what was opened (moonglass-456).
    const FIELD = `${ROOM} .mg-composer-field`;
    const enter = async (selector) => {
      if (finger) return page.tap(selector);
      await page.focus(selector);
      await page.keyboard.press('Enter');
    };
    const WAY = (to) => `${ROOM} button:text-is("Go to the ${to}")`;
    const link = (words) => `${ROOM} .mg-message a:text-is("${words}")`;
    const onField = (word) => word.includes('mg-composer-field');
    const onMessage = (word) => word.includes('mg-message');
    const came = [];
    /** Goes one way, to what is titled so, and says where the keyboard came to; by a finger it is given nowhere. */
    const way = async (how, go, title, expected, underFinger = finger) => {
      await keyboard();
      await go();
      const arrived = await titled(title);
      const now = await keyboard();
      const right = underFinger ? now === 'nowhere' : typeof expected === 'function' ? expected(now) : now === expected;
      if (!arrived || !right) came.push(`${how}: arrived ${arrived}, ${now}`);
    };
    const home = async () => {
      await begin();
      await page.fill(FIELD, 'See [the shed](#/board/shed), [the saw](#/board/shed#tool-30) and [the beds](#/in/plots).');
      await page.press(FIELD, 'Enter');
      await page.waitForSelector(link('the saw'));
    };
    await home();
    await way('a card to a board', () => enter(WAY('shed')), 'The shed', 'the board');
    await way('Back to the first conversation', () => page.goBack(), 'Almanac', onField);
    await way('a link in words to a board', () => enter(link('the shed')), 'The shed', 'the board');
    await way('to a channel by an address', () => page.evaluate(() => (location.hash = '#/in/plots')), '#plots', onField);
    await way('Back to a board', () => page.goBack(), 'The shed', 'the board');
    await home();
    await way('a link to a card on a board', () => enter(link('the saw')), 'The shed', 'the board');
    await home();
    await way('a card to a channel', () => enter(WAY('plots')), '#plots', onField);
    await home();
    await way('a link in words to a channel', () => enter(link('the beds')), '#plots', onField);
    await home();
    // A message gone to, and a card the kit's board reveals, take the keyboard themselves, by a finger too.
    await way('a link to a message', () => enter(link('#plots')), '#plots', onMessage, false);
    if (!finger) {
      await begin('#/in/plots');
      await way('the next conversation', () => page.keyboard.press('Alt+Shift+ArrowDown'), 'The shed', 'the board');
      await way('the one before', () => page.keyboard.press('Alt+Shift+ArrowUp'), '#plots', onField);
      await begin('#/in/plots');
      await way(
        'the search',
        async () => {
          await page.keyboard.press('Control+Shift+f');
          await till(() => document.activeElement?.matches('[role="dialog"] input'));
          await page.keyboard.type('Saw 30');
          await till(() => document.querySelector('[role="dialog"]').textContent.includes('1 found'));
          await page.keyboard.press('Enter');
        },
        'The shed',
        'the board',
      );
    }
    for (const hash of ['#/board/shed', '#/board/shed#tool-57']) {
      await begin(hash);
      await way(`the address ${hash}`, async () => {}, 'The shed', 'the board');
    }
    // A board that gives the marked card the keyboard itself keeps it there.
    await home();
    await page.evaluate(() => window.moonglassDemo.shed.kind('app:racks'));
    await way('a link to a card on the kit’s board', () => enter(link('the saw')), 'The shed', 'tool-30', false);
    await page.goto('about:blank');
    await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&own&about#/board/digging#g1`);
    await way('the address of a task', async () => {}, 'Digging', 'g1', false);
    said(came.length === 0, `${name}: ${finger ? 'by each way to a board or a channel nothing is given the keyboard' : 'by each way the keyboard is on the board, or in the channel’s box or on its message'}${came.length ? `; but ${came.join('; ')}` : ''}`);

    if (!finger) {
      await begin('#/list');
      await enter(line('The shed'));
      await titled('The shed');
      const chosen = await keyboard();
      said(chosen === 'the list', `${name}: a board chosen in the list, the keyboard stays on its line (${chosen})`);
      const put = [];
      for (const [to, title] of [['shed', 'The shed'], ['plots', '#plots']]) {
        await begin();
        await page.evaluate(async (words) => {
          [...document.querySelectorAll('.msg-room:not([hidden]) button')].find((one) => one.textContent === words).click();
          // Drawn, and the keyboard not yet given.
          for (let k = 0; k < 3; k += 1) await null;
          document.querySelector('.msg-list [tabindex="0"]').focus();
        }, `Go to the ${to}`);
        await titled(title);
        put.push(await keyboard());
      }
      said(put.join() === 'the list,the list', `${name}: the keyboard put elsewhere in the same moment stays there (${put.join(', ')})`);
    }

    // Back to a card that has moved to the other column, on the kit’s board and on the app’s own drawing.
    const kinds = {
      'app:racks': { name: 'the kit’s board', one: `${BOARD} [data-card="tool-14"]`, press: `${BOARD} [data-card="tool-14"] [data-card-title]`, moved: `${BOARD} [data-column-id="out"] [data-card="tool-14"]` },
      'app:shed': { name: 'the app’s own drawing', one: card(14), press: card(14), moved: `${BOARD} [aria-label="Lent out"] [data-thing="tool-14"]` },
    };
    /** How far each box of the board is scrolled, and what stands round it. */
    const places = () => page.evaluate((board) => [document.querySelector(board), ...document.querySelector(board).querySelectorAll('.mg-board-cards'), document.scrollingElement, document.querySelector('.msg'), document.querySelector('.msg-room:not([hidden])')].map((one) => Math.round(one.scrollTop)).join(), BOARD);
    const whole = (selector) =>
      page.evaluate((selector) => {
        const one = document.querySelector(selector)?.getBoundingClientRect();
        if (!one) return false;
        const boxes = [document.querySelector(selector).closest('.msg-board'), document.querySelector(selector).closest('.mg-board-cards')].filter(Boolean);
        return boxes.every((box) => (({ top, bottom }) => one.top >= top - 1 && one.bottom <= bottom + 1)(box.getBoundingClientRect())) && one.bottom <= innerHeight;
      }, selector);
    for (const [kind, of] of Object.entries(kinds)) {
      const onto = async () => {
        await begin('#/board/shed');
        await page.evaluate((kind) => window.moonglassDemo.shed.kind(kind), kind);
        await page.locator(of.one).scrollIntoViewIfNeeded();
        await keyboard();
      };
      const go = async () => {
        if (finger) await page.tap(of.press);
        else await enter(of.one);
        await opened();
        await keyboard();
      };
      const other = [];
      for (const [how, close] of Object.entries(ways)) {
        await onto();
        const at = await places();
        await go();
        let now = await shut(close);
        if (now !== 'tool-14' || (await places()) !== at) other.push(`${how}, not moved: ${now}, ${at} to ${await places()}`);
        await go();
        await page.evaluate(() => window.moonglassDemo.shed.move('tool-14'));
        now = await shut(close);
        const there_ = await there(of.moved);
        // By a finger as it was: only the card that says which thing it is is found again, and nothing is scrolled for it.
        const right = finger ? now === (kind === 'app:shed' ? 'tool-14' : 'nowhere') && (await places()) === at : now === 'tool-14' && (await whole(of.moved));
        if (!there_ || !right) other.push(`${how}, moved: there ${there_}, ${now}, in sight ${await whole(of.moved)}, ${at} to ${await places()}`);
        await onto();
        await go();
        await page.evaluate(() => window.moonglassDemo.shed.gone('tool-14'));
        now = await shut(close);
        if (now !== (finger ? 'nowhere' : 'the board')) other.push(`${how}, gone: ${now}`);
      }
      said(other.length === 0, `${name}, ${of.name}: closed by ${Object.keys(ways).join(', ')}, ${finger ? 'by a finger all is as before' : 'the keyboard is on the card, moved to the other column and in sight, or not moved with nothing scrolled, or gone and on the board'}${other.length ? `; but ${other.join('; ')}` : ''}`);
    }

    // Signed out.
    await begin('#/board/shed');
    await press(card(2));
    await opened();
    await page.evaluate(() => window.moonglassDemo.signOut());
    await page.waitForSelector('button:text("Sign in")');
    const left = await page.evaluate(() => ({ words: document.body.textContent, parts: document.querySelectorAll('.msg-board, .msg-opened-foot, .shed, [data-messaging-opened]').length }));
    said(left.parts === 0 && !/shed|Spade|Fork/.test(left.words), `${name}: signed out, nothing of the board is left`);
    await own.close();
  }
  said(wrong.length === 0, `nothing goes wrong meanwhile${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('messagingboard'));
