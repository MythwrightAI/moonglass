// The messaging template (moonglass-430, decision 0232), in a headless Chromium: one box on an empty page; from the first
// words on the app, the box gliding from the middle to the foot and at once with reduced motion; home with the main agent, the
// channels and a board under it; from there to a thread and back with keys alone; a link from home to the message it came from;
// a document, a board and a person opened one at a time and closed by Esc, × and Back; a question answered; the space's menu and
// the settings; a phone's screens, every press a finger tall and the box over its keyboard; an app's own source
// (test/messagingapp.mjs has the rest of what an app says); no command without a key. Its shots `messaging-first`,
// `messaging-app`, `messaging-document` and `messaging-settings`, each at 1280 and 400, dark and light. And the sky behind
// (moonglass-433): bright on the first screen, one rush at the first words, quiet after; its ground in each look; still or
// off with reduced motion, flat and a hidden tab; the setting Stars, kept; and every word read with a star beside it.
//
//   node test/messaging.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   node test/messaging.mjs [address] --pictures   the pictures alone

import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, unreachable } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('messaging', said);
const alone = process.argv.includes('--pictures');
const NOW = '2026-12-30 10:00';
const ROOM = '.msg-room:not([hidden])';
const FIELD = `${ROOM} .mg-composer-field`;
const OPENED = '[data-messaging-opened]:not([data-presence="leaving"])';
const TITLE = `${ROOM} .msg-title`;
const words = 'A shop for my ceramics, with a page for each piece.';
const wrong = [];

async function open({ options = {}, theme = 'dark', width = 1280, height = 800, finger = false, motion = 'reduce', hash = '' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: motion, hasTouch: finger, isMobile: finger });
  const page = await context.newPage();
  page.on('pageerror', (error) => wrong.push(error.message));
  // What the browser says of its own graphics on a machine with none is not the app's.
  page.on('console', (one) => ['error', 'warning'].includes(one.type()) && !/No available adapters|GL Driver Message/.test(one.text()) && wrong.push(one.text()));
  await page.goto(`${address}/templates/?t=messaging&keep=0&options=${encodeURIComponent(JSON.stringify({ pace: 0, now: NOW, ...options }))}${hash}`);
  await page.waitForSelector('[data-messaging]');
  return { page, close: () => context.close() };
}

const holds = (page, selector) => page.waitForFunction((selector) => document.activeElement?.matches(selector), selector, { timeout: 5000 }).then(() => true, () => false);
const begin = async (page) => {
  await holds(page, FIELD);
  await page.keyboard.type(words);
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-thing="sold"]');
};
const at = (page) => page.evaluate(() => location.hash);
const seen = (page) => page.evaluate(() => [...document.querySelectorAll('[data-messaging-part]')].filter((one) => one.getClientRects().length > 0 && one.dataset.presence !== 'leaving').map((one) => one.dataset.messagingPart).join(' '));
const shows = (page, what) => page.waitForFunction((what) => [...document.querySelectorAll('[data-messaging-part]')].filter((one) => one.getClientRects().length > 0 && one.dataset.presence !== 'leaving').map((one) => one.dataset.messagingPart).join(' ') === what, what, { timeout: 5000 }).then(() => true, () => false);
const titled = (page, title) => page.waitForFunction(({ selector, title }) => document.querySelector(selector)?.textContent === title, { selector: TITLE, title }, { timeout: 5000 }).then(() => true, () => false);
const has = async (page, what) => `${what}: ${(await seen(page)) || 'nothing'} in sight at ${await at(page)}`;
const line = (name) => `.msg-list .mg-outline-line:has-text("${name}")`;

try {
  if (!alone) {
    // ---- The first screen, and what it becomes ----
    {
      const { page, close } = await open({ motion: 'no-preference' });
      const first = await page.evaluate(() => {
        const box = document.querySelector('.msg-foot .mg-composer').getBoundingClientRect();
        return {
          middle: Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1 && box.top > innerHeight * 0.25 && box.bottom < innerHeight * 0.6,
          question: document.querySelector('h1').textContent,
          who: document.querySelector('.msg-who').textContent,
          bars: document.querySelectorAll('.mg-topbar, .tpl-menubar, .mg-tabbar, nav, aside, header').length,
        };
      });
      said(first.middle && first.question === 'What do you want to build?' && first.who === 'Builder answers' && first.bars === 0, `the first screen is one box in the middle under “${first.question}”, “${first.who}” under it, with no bar, list, panel or tab`);
      await holds(page, FIELD);
      await page.keyboard.press('Enter');
      said((await page.getAttribute('[data-messaging]', 'data-messaging')) === 'first', 'Enter with nothing written sends nothing and stays');
      await page.keyboard.type(words);
      // The box's place each frame from the press on.
      const glide = page.evaluate(
        () =>
          new Promise((done) => {
            const tops = [];
            const from = document.querySelector('.msg-foot .mg-composer');
            const look = () => {
              const box = document.querySelector('.msg-foot .mg-composer');
              tops.push({ top: box.getBoundingClientRect().top, same: box === from, app: document.querySelector('[data-messaging]').dataset.messaging === 'app' });
              if (tops.length < 400 && !(tops.at(-1).app && tops.filter((one) => one.app).length > 5 && !document.getAnimations().some((one) => one.effect?.target?.closest?.('.msg-foot')))) requestAnimationFrame(look);
              else done(tops);
            };
            requestAnimationFrame(look);
          }),
      );
      await page.keyboard.press('Enter');
      const tops = await glide;
      const moving = tops.filter((one) => one.app).map((one) => one.top);
      const between = moving.filter((top) => top > tops[0].top + 20 && top < moving.at(-1) - 20).length;
      said(tops.every((one) => one.same) && Math.abs(moving[0] - tops[0].top) < 40 && between >= 2 && moving.at(-1) > 700, `the box, one and the same, glides from ${Math.round(tops[0].top)} px down to ${Math.round(moving.at(-1))}, seen between on ${between} frames`);
      said((await page.textContent('.msg-said .mg-message')).includes(words) && (await seen(page)) === 'list room' && (await page.textContent(TITLE)) === 'Builder', 'the words sent are the first message of home, the conversation with the main agent, with the list at its left');
      await close();
    }
    {
      const { page, close } = await open();
      await holds(page, FIELD);
      await page.keyboard.type(words);
      const moved = page.evaluate(() => new Promise((done) => {
        const look = () => (document.querySelector('[data-messaging]').dataset.messaging === 'app' ? done({ top: document.querySelector('.msg-foot .mg-composer').getBoundingClientRect().top, running: document.getAnimations().filter((one) => one.playState === 'running').length }) : requestAnimationFrame(look));
        look();
      }));
      await page.keyboard.press('Enter');
      const { top, running } = await moved;
      said(top > 700 && running === 0, `with reduced motion the box is at the foot in the first frame of the app (${Math.round(top)} px), and nothing moves`);
      said(await holds(page, FIELD), 'and the keyboard is still in it');

      // ---- The list ----
      await page.waitForSelector('[data-thing="sold"]');
      const lines = await page.evaluate(() => [...document.querySelectorAll('.msg-list .mg-outline-line')].map((one) => `${one.dataset.kind === 'section' ? '/' : ''}${one.querySelector('.mg-outline-name').firstChild.textContent}`));
      said(lines.join() === 'Builder,/Channels and boards,pages,pieces,asking,The work', `the list is home, then one group with the channels and the board, and no heading for direct messages there are none of (${lines.join(', ')})`);
      const marks = await page.evaluate(() => {
        const ink = (element) => getComputedStyle(element).color;
        const count = document.querySelector('.msg-list .mg-outline-line:not([data-kind]) .mg-outline-count');
        return { waits: document.querySelectorAll('.msg-waits').length, count: count.textContent, faint: ink(count) === ink(document.querySelector('.msg-label')), signs: document.querySelectorAll('.mg-outline-line-section .mg-outline-icon').length };
      });
      said(marks.waits === 1 && marks.count === '2' && marks.faint && marks.signs === 0, `one mark says something waits on the reader; the channels’ counts (${marks.count}) are in the faint ink, and a group has no sign`);
      said((await page.locator(`${ROOM} .mg-messages-new`).count()) === 0, 'nothing said while the reader looks is called new');

      // ---- To a thread and back by the keys ----
      await page.keyboard.press('Alt+Shift+m');
      const last = await page.evaluate(() => document.activeElement.dataset.key);
      await page.keyboard.press('ArrowUp');
      const before = await page.evaluate(() => document.activeElement.dataset.key);
      await page.keyboard.press('Enter');
      said((await shows(page, 'list room opened')) && (await holds(page, `${OPENED} .mg-composer-field`)) && before !== last, await has(page, 'Alt+Shift+M, ↑ and Enter open a message’s thread, the keyboard in its box'));
      await page.keyboard.type('Leave the prices out for now.');
      await page.keyboard.press('Enter');
      await page.waitForFunction((opened) => document.querySelectorAll(`${opened} .mg-message`).length === 3, OPENED);
      await page.keyboard.press('Escape');
      said((await shows(page, 'list room')) && (await holds(page, `${ROOM} .mg-message[data-key="${before}"]`)), await has(page, 'a reply is said and answered there, and Esc closes it with the keyboard back on the message'));
      said((await page.textContent(`${ROOM} .mg-message[data-key="${before}"]`)).includes('2 replies'), 'which now says its 2 replies');

      // ---- From home to where it came from ----
      const from = await page.evaluate(() => document.querySelector('.msg-room:not([hidden]) .mg-messages-list').scrollTop);
      await page.click(`${ROOM} a:text("#pages")`);
      said((await titled(page, '#pages')) && (await holds(page, `${ROOM} .mg-message[data-key="sold-asked"]`)) && (await page.locator(`${ROOM} .mg-message.is-marked`).count()) === 1, await has(page, 'a link in home goes to the channel, at the message it came from, which is marked'));
      said((await page.locator(`${ROOM} .mg-messages-new`).count()) === 1, 'a line stands over what is new there');
      await page.goBack();
      said((await titled(page, 'Builder')) && Math.abs((await page.evaluate(() => document.querySelector('.msg-room:not([hidden]) .mg-messages-list').scrollTop)) - from) < 2, 'Back is home, where it was left');

      // ---- One thing at a time, closed by Esc, × and Back ----
      await page.focus('[data-thing="plan"] button');
      await page.keyboard.press('Enter');
      said((await shows(page, 'list room opened')) && (await page.textContent(`${OPENED} .msg-title`)) === 'The plan' && (await holds(page, `${OPENED} .msg-opened-body`)), await has(page, 'Enter on a document’s card opens it, the keyboard on its words'));
      await page.click('[data-thing="work"] button');
      await page.waitForSelector(`${OPENED}[data-made="tasks"] .mg-board-card`);
      said((await page.locator(OPENED).count()) === 1 && (await page.locator(`${OPENED} .mg-board-card`).count()) === 4, 'the tasks’ card opens its board in the document’s place, with its 4 tasks');
      await page.click(`${OPENED} .msg-back`);
      said(await page.waitForSelector(`${OPENED}[data-made="document"]`).then(() => true, () => false), '‹ goes one step back to the document');
      await page.click(`${OPENED} .msg-shut`);
      said(await shows(page, 'list room'), await has(page, '× closes it'));
      await page.click('[data-thing="joined-reviewer"] button');
      await shows(page, 'list room opened');
      const person = await page.textContent(OPENED);
      await page.goBack();
      said(person.includes('Reads what is made') && person.includes('#pages') && (await shows(page, 'list room')), await has(page, 'who joined opens too, and the browser’s Back closes them'));
      await page.goForward();
      said(await shows(page, 'list room opened'), await has(page, 'and Forward opens them again'));
      await page.keyboard.press('Escape');
      await shows(page, 'list room');

      // ---- Who is at work ----
      const work = await page.textContent('.msg-at-work');
      await page.click('.msg-at-work');
      await shows(page, 'list room opened');
      const agents = await page.locator(`${OPENED} .msg-work-name`).allTextContents();
      await page.click('.msg-at-work');
      said(work === '3 at work' && agents.join() === 'Designer,Reviewer,Clerk' && (await shows(page, 'list room')), `“${work}” over home’s box opens who they are (${agents.join(', ')}), and pressed again closes it`);
      await page.keyboard.press('Alt+j');
      await shows(page, 'list room opened');
      await page.click(`${OPENED} .msg-work button:text("#pieces")`);
      said((await titled(page, '#pieces')) && (await page.textContent(`${ROOM} .msg-over`)).includes('Clerk'), 'from there one goes to the channel an agent is at work in, which says what it is doing');

      // ---- The board, unread, a question ----
      await page.click(line('The work'));
      said((await titled(page, 'The work')) && (await shows(page, 'list room')) && (await page.locator(`${ROOM} .mg-board-card`).count()) === 4, await has(page, 'a board of the list stands whole in the middle'));
      await page.keyboard.press('Alt+h');
      await titled(page, 'Builder');
      await page.keyboard.press('Alt+l');
      await holds(page, '.msg-list .mg-outline-line');
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      said(await holds(page, `${ROOM} .mg-message:has([data-thing="sold"])`), 'home’s line, while something waits, goes to the message that asks');
      await page.focus('[data-thing="sold"] button');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-thing="sold"] .msg-answered');
      await page.waitForFunction(() => !document.querySelector('.msg-waits'));
      const answered = await page.textContent('[data-thing="sold"] .msg-answered');
      said(answered.includes('Stay, marked as sold') && answered.includes('you'), `an answer pressed says what and by whom (“${answered}”), and nothing waits any more`);
      await page.focus(FIELD);
      await page.keyboard.type('Not sent yet');
      await page.keyboard.press('Alt+Shift+ArrowDown');
      await titled(page, '#pages');
      const other = await page.inputValue(FIELD);
      const hint = await page.getAttribute(FIELD, 'placeholder');
      await page.keyboard.press('Alt+Shift+ArrowUp');
      await titled(page, 'Builder');
      said(other === '' && (await page.inputValue(FIELD)) === 'Not sent yet', 'words not sent stay in their own conversation while another is read');
      said(hint === 'Write to Designer and Reviewer in #pages', `a channel’s box says whom one writes to (“${hint}”)`);

      // ---- The search, to a card of the board ----
      await page.click('.msg-list [aria-label*="earch"]');
      await holds(page, '[role="dialog"] input');
      await page.keyboard.type('asking for a piece kind:card');
      await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('1 found'));
      await page.keyboard.press('Enter');
      said((await titled(page, 'The work')) && (await holds(page, `${ROOM} [data-key="w3"], ${ROOM} .mg-board-card`)) && (await at(page)) === '#/board/work#w3', await has(page, 'the search, by the button over the list, leads to the very card on its board'));
      await page.keyboard.press('Alt+h');
      await titled(page, 'Builder');

      // ---- F6, the space's menu, the settings ----
      const round = [];
      for (let i = 0; i < 2; i += 1) {
        await page.keyboard.press('F6');
        round.push(await page.evaluate(() => document.activeElement.closest('[data-messaging-part]')?.dataset.messagingPart));
      }
      said(round.join() === 'list,room', `F6 goes round the parts in sight (${round.join(', ')})`);
      await page.keyboard.press('Alt+s');
      await page.waitForSelector('[role="menu"]');
      const items = (await page.locator('[role="menu"]').innerText()).replace(/\s+/g, ' ');
      said(/Settings/.test(items) && /dark/i.test(items) && /light/i.test(items) && /follow the system/i.test(items) && /Garden club/.test(items), `Alt+S opens the space’s menu: ${items}`);
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      said(await shows(page, 'settings'), await has(page, 'Settings in it opens them, alone'));
      const sections = await page.locator('.msg-settings [role="tab"]').allTextContents();
      said(await holds(page, '.msg-settings [role="tab"][aria-selected="true"]'), 'the keyboard on their section');
      const samples = [];
      for (let i = 0; i < 3; i += 1) {
        await page.keyboard.press('ArrowDown');
        await page.waitForFunction((n) => document.querySelectorAll('.msg-settings [role="tab"]')[n].getAttribute('aria-selected') === 'true', i + 1);
        samples.push(await page.textContent('.msg-settings .mg-settings-body'));
      }
      said(sections.join() === 'Look,People and roles,Security,Where it runs' && samples.every((one) => one.includes('These lines are a sample')), `its sections down the left (${sections.join(', ')}), those with sample lines saying so`);
      said(!/buy|upgrade|pay|\bplan\b|price|\$|€/i.test(samples.join()), 'and none of them offers to buy anything');
      await page.keyboard.press('Escape');
      said((await shows(page, 'list room')) && (await titled(page, 'Builder')), await has(page, 'Esc goes back to home'));

      const none = await unreachable(page);
      const listed = await page.evaluate(() => window.moonglassDemo.app.commands.list().filter((one) => one.id.startsWith('messaging.')).map((one) => one.name));
      said(none.length === 0 && listed.includes('Go to Builder') && listed.includes('Go to #pages'), `no command is without a key or the palette (${listed.length} of the template’s, home and each channel by name)${none.length ? `: ${none.join(', ')}` : ''}`);
      await close();
    }

    // ---- Two side by side ----
    {
      const { page, close } = await open({ width: 900 });
      await begin(page);
      await page.click('[data-thing="plan"] button');
      const two = await shows(page, 'room opened');
      await page.keyboard.press('Escape');
      said(two && (await shows(page, 'list room')), 'at 900 px the list gives way to what is opened, and is back once it is closed');
      await close();
    }

    // ---- To a thread and back by the keys, where what is opened takes the conversation's place or the list's (moonglass-440) ----
    for (const width of [900, 400]) {
      const { page, close } = await open({ width });
      await begin(page);
      await page.keyboard.press('Alt+Shift+m');
      await page.keyboard.press('ArrowUp');
      const from = await page.evaluate(() => document.activeElement.dataset.key);
      await page.keyboard.press('Enter');
      await holds(page, `${OPENED} .mg-composer-field`);
      await page.keyboard.type('Leave the prices out for now.');
      await page.keyboard.press('Enter');
      await page.waitForFunction((opened) => document.querySelectorAll(`${opened} .mg-message`).length === 3, OPENED);
      await page.keyboard.press('Escape');
      await shows(page, width === 400 ? 'room' : 'list room');
      const back = await holds(page, `${ROOM} .mg-message[data-key="${from}"]`);
      await page.waitForTimeout(100);
      said(back && (await page.evaluate(() => document.activeElement.dataset.key)) === from, `at ${width} px a thread replied in is closed by Esc with the keyboard back on its message (${from}), and it stays there`);
      await close();
    }

    // ---- A phone ----
    {
      const { page, close } = await open({ width: 400, finger: true });
      await begin(page);
      const small = () => page.evaluate(() => [...document.querySelectorAll('.msg :is(button, [role="treeitem"], [role="tab"], textarea)')].filter((one) => one.getClientRects().length > 0 && getComputedStyle(one).visibility !== 'hidden' && one.getBoundingClientRect().height < 43.5).map((one) => `${one.className || one.tagName} ${Math.round(one.getBoundingClientRect().height)}`));
      const short = await small();
      said(await shows(page, 'room'), await has(page, 'a phone shows home alone'));
      const card = await page.evaluate(() => {
        const title = document.querySelector('[data-thing="joined-reviewer"] .msg-card-title');
        return title.scrollWidth <= title.clientWidth;
      });
      said(card, 'a card’s title is whole there, what is said after it giving way');
      await page.tap('[data-thing="plan"] button');
      said(await shows(page, 'opened'), await has(page, 'what is opened alone'));
      short.push(...(await small()));
      await page.goBack();
      const back = await shows(page, 'room');
      await page.tap(`${ROOM} .msg-back`);
      said(back && (await shows(page, 'list')), await has(page, 'Back is home again, and the button at its top left the list'));
      short.push(...(await small()));
      await page.tap(line('pages'));
      const paged = (await shows(page, 'room')) && (await titled(page, '#pages'));
      const way = await page.evaluate((room) => ({ seen: document.querySelector(`${room} .msg-way-waits`)?.textContent, said: document.querySelector(`${room} .msg-back`).getAttribute('aria-label') }), ROOM);
      said(way.seen === '1' && way.said === 'Back to the list, 1 thing waits on you', `in a channel the way to the list carries the mark of what waits in home, in words too (“${way.said}”)`);
      await page.tap(`${ROOM} .msg-back`);
      said(paged && (await shows(page, 'list')), 'a press opens a channel, and the arrow in its head goes back');
      await page.tap('.msg-list .mg-switcher');
      await page.waitForSelector('[role="menu"]');
      await page.tap('[role="menu"] [role^="menuitem"]:has-text("Settings")');
      const list = (await shows(page, 'settings')) && (await page.locator('.msg-settings .mg-settings-body').isHidden());
      short.push(...(await small()));
      said(await page.locator('.msg-settings .mg-section-mark').isHidden(), 'the settings’ list, a screen of its own, lights none of its sections');
      await page.tap('.msg-settings [role="tab"]:has-text("Look")');
      const section = await page.waitForSelector('.msg-settings .mg-settings-body', { state: 'visible', timeout: 5000 }).then(() => page.locator('.msg-settings .mg-settings-list').isHidden(), () => false);
      short.push(...(await small()));
      await page.goBack();
      said(list && section && (await page.waitForSelector('.msg-settings .mg-settings-list', { state: 'visible', timeout: 5000 }).then(() => true, () => false)), 'the settings are their list, a section a screen of its own, and Back the list again');
      // What may be done with a message, by a finger: a row under its own words, one message's at a time.
      await page.goto(`${address}/templates/?t=messaging&keep=0&options=${encodeURIComponent(JSON.stringify({ pace: 0, now: NOW, first: false }))}`);
      await page.waitForSelector('[data-thing="sold"]');
      const signs = (where = ROOM) => page.evaluate((room) => {
        const seen = [...document.querySelectorAll(`${room} .mg-message-actions`)].filter((one) => getComputedStyle(one).visibility === 'visible' && one.getClientRects().length > 0);
        const covered = [];
        for (const row of seen) {
          const at = row.getBoundingClientRect();
          for (const words of document.querySelectorAll(`${room} .mg-message :is(.mg-message-name, .mg-message-quiet, .mg-prose p, .mg-prose li, .mg-message-parts button, .mg-message-parts strong, .mg-message-replies, .mg-message-after)`)) {
            // The words after a message hold the row's room under them, which is no words.
            const under = parseFloat(getComputedStyle(words).paddingBottom);
            const box = words.getBoundingClientRect();
            if (!row.contains(words) && box.width && box.left < at.right - 0.5 && box.right > at.left + 0.5 && box.top < at.bottom - 0.5 && box.bottom - under > at.top + 0.5) covered.push(words.textContent.slice(0, 24));
          }
        }
        return { of: seen.map((one) => one.closest('.mg-message').dataset.key), tall: seen.map((one) => Math.round(one.getBoundingClientRect().height)), covered };
      }, where);
      const settled = () => page.evaluate(() => new Promise((done) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(done)), 120)));
      const message = (nth) => page.locator(`${ROOM} .mg-message`).nth(nth);
      const keyOf = (nth) => message(nth).getAttribute('data-key');
      const plain = await signs();
      await message(1).locator('.mg-message-words').tap();
      await settled();
      const one = await signs();
      const tallest = await message(1).evaluate((line) => line.getBoundingClientRect().height);
      said(plain.of.length === 0 && one.of.join() === (await keyOf(1)) && one.covered.length === 0 && one.tall[0] >= 44, `a message tapped shows what may be done with it in a row under its words, over none${one.covered.length ? `, but over ${one.covered.join('; ')}` : ''} (${one.tall[0]} px)`);
      await page.tap('[data-thing="sold"] [data-act="stay"]');
      await page.waitForSelector('[data-thing="sold"] .msg-answered');
      await settled();
      const two = await signs();
      said((await page.textContent('[data-thing="sold"] .msg-answered')).includes('Stay, marked as sold') && two.of.length === 0 && two.covered.length === 0 && (await message(1).evaluate((line) => line.getBoundingClientRect().height)) < tallest - 40, 'an answer tapped in another message is the one taken, and no row comes for it; the first one’s is gone with its room');
      await message(2).locator('.mg-message-words').tap();
      await settled();
      const three = await signs();
      said(three.of.join() === (await keyOf(2)) && three.covered.length === 0, 'a third message tapped shows its own alone');
      const apart = () => page.evaluate((room) => {
        const lines = [...document.querySelectorAll(`${room} .mg-messages-line`)].map((one) => one.getBoundingClientRect()).sort((a, b) => a.top - b.top);
        return Math.max(...lines.slice(1).map((one, k) => Math.abs(one.top - lines[k].bottom)));
      }, ROOM);
      const withIt = await apart();
      await page.tap(FIELD);
      await settled();
      said(withIt <= 1 && (await apart()) <= 1 && (await signs()).of.length === 0, 'the messages stand one under the other with it and, once the box is written in, without it, no room left');
      await message(2).locator('.mg-message-words').tap();
      await settled();
      await message(2).locator('.mg-message-actions button').first().tap();
      said(await shows(page, 'opened'), 'and its first sign opens its thread');
      await page.fill(`${OPENED} textarea.mg-composer-field`, 'One more thing');
      await page.tap(`${OPENED} .mg-composer [aria-label^="Send"]`);
      await page.waitForSelector(`${OPENED} .mg-message-after`);
      await page.locator(`${OPENED} .mg-message .mg-message-words`).first().tap();
      await settled();
      const above = await signs(OPENED);
      said(above.of.length === 1 && above.covered.length === 0, `in a thread the first message’s row stands under how many replies it has${above.covered.length ? `, but over ${above.covered.join('; ')}` : ''}`);
      await page.tap(`${OPENED} .msg-back`);
      await shows(page, 'middle');
      await page.locator(`${ROOM} .mg-message a:text("#pages")`).tap();
      await holds(page, '[data-key="sold-asked"]');
      await settled();
      const linked = await signs();
      said(linked.of.length === 0, 'a link tapped in a message goes where it leads, and the message gone to shows none until it is tapped');
      said(short.length === 0, `every press is a finger tall${short.length ? `, but ${[...new Set(short)].join(', ')}` : ''}`);
      const across = await page.evaluate(() => document.documentElement.scrollWidth);
      said(across === 400, `nothing is wider than the phone (${across} px)`);
      await close();
      const again = await open({ width: 400, finger: true, options: { first: false }, hash: '#/in/pages' });
      said(await titled(again.page, '#pages'), 'an address that names a channel opens it, and any other start is home');
      // The keyboard of a phone lies over the page: only the window seen gets shorter.
      const over = await again.page.evaluate(async (field) => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => 460 });
        visualViewport.dispatchEvent(new Event('resize'));
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        const box = document.querySelector(field);
        return { bottom: box.closest('.mg-composer').getBoundingClientRect().bottom, size: parseFloat(getComputedStyle(box).fontSize) };
      }, FIELD);
      said(over.bottom <= 460 && over.bottom > 380 && over.size >= 16, `the box stands over a keyboard that leaves 460 px (its foot at ${Math.round(over.bottom)}), its words ${over.size} px`);
      await again.close();
    }
  }

  // ---- The sky behind (moonglass-433) ----
  if (!alone) {
    const sky = (page) => page.evaluate(() => document.querySelector('canvas.mg-backdrop-layer')?.backdrop.stats() ?? null);
    const drawn = (page) => page.waitForFunction(() => document.querySelector('canvas.mg-backdrop-layer')?.backdrop?.stats().drawn > 3, null, { timeout: 30000 });
    const till = (page, test) => page.waitForFunction(`(() => { const s = document.querySelector('canvas.mg-backdrop-layer')?.backdrop.stats(); return Boolean(s && (${test})); })()`, null, { timeout: 8000 }).then(() => true, () => false);
    // Every beginning of a rush, however the check comes by.
    const counting = (page) => page.evaluate(() => {
      window.rushes = 0;
      let was = 0;
      setInterval(() => {
        const now = document.querySelector('canvas.mg-backdrop-layer')?.backdrop.stats().sceneStats?.rushing ?? 0;
        if (now && !was) window.rushes += 1;
        was = now;
      }, 30);
    });
    const rushes = (page) => page.evaluate(() => window.rushes);
    /** The backdrop alone (the app not seen, its places kept), inside `clip` or whole: its corner and its lightest. */
    const behind = async (page, clip) => {
      const hide = await page.addStyleTag({ content: '.tpl { opacity: 0 !important; }' });
      const png = await page.screenshot(clip ? { clip } : undefined);
      const rushing = (await sky(page))?.sceneStats?.rushing === 1;
      await hide.evaluate((one) => one.remove());
      const found = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const data = ctx.getImageData(0, 0, image.width, image.height).data;
        const sum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        const corner = [data[0], data[1], data[2]];
        let most = corner;
        let least = corner;
        for (let i = 0; i < data.length; i += 4) {
          const one = [data[i], data[i + 1], data[i + 2]];
          if (sum(one) > sum(most)) most = one;
          if (sum(one) < sum(least)) least = one;
        }
        return { corner, most, least };
      }, png.toString('base64'));
      return { ...found, rushing };
    };
    const contrast = (a, b) => {
      const light = (rgb) => {
        const [r, g, bl] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      };
      const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    /** The words against the lightest the sky draws in and round them, with a near bright star put just beside. */
    const beside = async (page, selector, pseudo) => {
      const element = page.locator(selector).first();
      const box = await element.boundingBox();
      await page.evaluate(([x, y]) => new Promise((done) => {
        document.querySelector('canvas.mg-backdrop-layer').backdrop.probe().place(x, y, 0.12);
        setTimeout(done, 120);
      }), [Math.min(box.x + box.width + 3, page.viewportSize().width - 3), box.y + box.height / 2]);
      const got = await behind(page, { x: Math.max(0, box.x - 4), y: Math.max(0, box.y - 4), width: Math.min(box.width + 8, page.viewportSize().width - Math.max(0, box.x - 4)), height: box.height + 8 });
      const ink = await element.evaluate((one, pseudo) => getComputedStyle(one, pseudo).color.match(/\d+/g).slice(0, 3).map(Number), pseudo ?? null);
      const ground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor.match(/\d+/g).slice(0, 3).map(Number));
      return { with: contrast(ink, got.most), without: contrast(ink, ground), rushing: got.rushing };
    };
    /** Each of the words at rest and in the middle of a rush; none may read worse than the look asks of it. */
    const reads = async (page, width, where, words) => {
      for (const rushing of [false, true]) {
        const got = [];
        for (const [what, selector, pseudo] of words) {
          let one = null;
          // On a busy machine a picture may take longer than what is left of a rush: it counts where the rush goes on after it.
          for (let tries = 0; tries < 4 && (!one || one.rushing !== rushing); tries += 1) {
            await till(page, 's.sceneStats.rushing === 0');
            if (rushing) {
              await page.evaluate(() => document.querySelector('canvas.mg-backdrop-layer').backdrop.rush());
              await till(page, 's.sceneStats.rushing === 1');
              await page.waitForTimeout(500);
            }
            one = await beside(page, selector, pseudo);
          }
          got.push({ what, ...one });
        }
        const late = got.filter((one) => one.rushing !== rushing).map((one) => one.what);
        const worse = got.filter((one) => one.with < Math.min(4.5, one.without) - 0.05);
        said(worse.length === 0 && late.length === 0, `${width} px, ${where}, ${rushing ? 'mid rush' : 'at rest'}, a star beside each${late.length ? ` (no picture in time of ${late.join(', ')})` : ''}: ${got.map((one) => `${one.what} ${one.with.toFixed(1)} to 1 (${one.without.toFixed(1)} without)`).join(', ')}`);
      }
      await till(page, 's.sceneStats.rushing === 0');
    };

    for (const width of [1280, 400]) {
      const { page, close } = await open({ width, motion: 'no-preference' });
      await drawn(page);
      const first = await sky(page);
      said(first.scene === 'space' && first.state === 'running' && first.sceneStats.quiet === 0 && first.sceneStats.things > 20, `${width} px: empty space behind the first screen, bright (${first.sceneStats.things} stars, quiet ${first.sceneStats.quiet}, on ${first.rung})`);
      const whole = await behind(page);
      said(String(whole.most) !== String(whole.corner), `${width} px: stars are seen there (${whole.corner} the ground, ${whole.most} the lightest)`);
      await reads(page, width, 'the first screen', [['the question', '.msg-question'], ['the hint', FIELD, '::placeholder'], ['the quiet line', '.msg-who']]);
      await counting(page);
      await begin(page);
      const quieted = await till(page, 'Math.abs(s.sceneStats.quiet - 0.8) < 0.02 && s.sceneStats.rushing === 0');
      said((await rushes(page)) === 1 && quieted, `${width} px: the first words rush the view once (${await rushes(page)}), which comes to rest quiet (${quieted})`);
      await page.fill(FIELD, '');
      await reads(page, width, 'a conversation', [['a message', `${ROOM} .mg-message .mg-prose p`], ['the hint', FIELD, '::placeholder'], ['the line over the box', '.msg-at-work']]);
      await page.evaluate(() => (window.rushes = 0));
      await page.keyboard.press('Alt+l');
      await holds(page, '.msg-list .mg-outline-line');
      await reads(page, width, 'the list', [['a line of the list', `${line('pages')} .mg-outline-name`]]);
      await page.evaluate(() => (window.rushes = 0));
      await page.click(line('pages'));
      await titled(page, '#pages');
      await page.keyboard.press('Alt+h');
      await titled(page, 'Builder');
      await page.keyboard.type('And a second thing.');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      said((await rushes(page)) === 0, `${width} px: coming home later, and writing there, rushes nothing`);
      await close();
    }
    {
      const { page, close } = await open({ options: { first: false }, motion: 'no-preference' });
      await counting(page);
      await drawn(page);
      await page.waitForTimeout(800);
      const got = await sky(page);
      said(got.sceneStats.quiet === 0.8 &&(await rushes(page)) === 0, `opened in a conversation, it is quiet from the start and nothing rushes (${got.sceneStats.quiet}, ${await rushes(page)})`);
      const read = await page.evaluate(() => {
        const at = document.querySelector('canvas.mg-backdrop-layer').backdrop.probe();
        const list = document.querySelector('.msg-list').getBoundingClientRect();
        const inside = at.things.filter((one) => at.clear.some((r) => one.x > r.x && one.x < r.x + r.width && one.y > r.y && one.y < r.y + r.height));
        return { lists: at.clear.filter((r) => Math.abs(r.x - list.x) < 1 && Math.abs(r.height - list.height) < 1).length, inside: inside.length, veiled: inside.every((one) => one.veil > 0.5) };
      });
      said(read.lists === 1 && read.inside > 0 && read.veiled, `what is read is kept clear, the list as one box; the stars behind it are veiled (${read.inside})`);

      // The look changed: the ground goes with it, and what was is never seen on it.
      const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor.match(/\d+/g).slice(0, 3).join());
      const dark = [await ground(), String((await behind(page)).corner)];
      await page.emulateMedia({ colorScheme: 'light' });
      await page.waitForFunction(() => 'light' in document.documentElement.dataset && document.querySelector('canvas.mg-backdrop-layer').style.opacity === '', null, { timeout: 5000 });
      const pale = [await ground(), await behind(page)];
      said(dark[0] === dark[1] && pale[0] === String(pale[1].corner) && dark[0] !== pale[0], `the ground is the page’s in each look (dark ${dark.join(' drawn ')}; light ${pale[0]} drawn ${pale[1].corner})`);
      said(String(pale[1].most) === String(pale[1].least), 'over the light ground no star is drawn');
      await page.emulateMedia({ colorScheme: 'dark' });

      await page.keyboard.press('Alt+t');
      const flat = await till(page, "s.state === 'off'");
      await page.waitForTimeout(200);
      const asked = await framesAsked(page, 1200);
      said(flat && asked.asked === 0, `flat: no frame is asked for (${asked.asked})`);
      // The look changed while it is off: seen again on its new ground once it is on.
      const seen = () => page.waitForFunction(() => document.querySelector('canvas.mg-backdrop-layer').style.opacity === '', null, { timeout: 5000 }).then(() => true, () => false);
      await page.emulateMedia({ colorScheme: 'light' });
      await page.waitForFunction(() => 'light' in document.documentElement.dataset && document.querySelector('canvas.mg-backdrop-layer').style.opacity === '0', null, { timeout: 5000 });
      await page.keyboard.press('Alt+t');
      await till(page, "s.state === 'running'");
      const back = await seen();
      const there = [await ground(), String((await behind(page)).corner)];
      said(back && there[0] === there[1], `the look changed at flat: on again, it is seen on the new ground (${there.join(' drawn ')})`);
      await page.emulateMedia({ colorScheme: 'dark' });
      await seen();
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await till(page, "s.state === 'hidden'");
      await page.waitForTimeout(200);
      const hidden = await framesAsked(page, 1200);
      said(hidden.asked === 0, `a hidden tab: no frame is asked for (${hidden.asked})`);
      await close();
    }
    {
      const { page, close } = await open({ motion: 'reduce' });
      await drawn(page).catch(() => {});
      await till(page, 's.still');
      await counting(page);
      await begin(page);
      await till(page, 's.still && s.sceneStats.quiet === 0.8');
      await page.waitForTimeout(600);
      const asked = await framesAsked(page, 1200);
      said(asked.asked === 0 && (await rushes(page)) === 0, `with reduced motion the stars stand still, no frame is asked for (${asked.asked}) and nothing rushes`);
      await close();
    }
    {
      // The setting, by the keys that open the settings, and kept over a reload.
      const { page, close } = await open({ options: { first: false }, motion: 'no-preference' });
      await drawn(page);
      const settings = async () => {
        await page.keyboard.press('Alt+Shift+s');
        await page.waitForSelector('.msg-set');
      };
      const stars = '.msg-set:has(.msg-set-name:text-is("Stars"))';
      const state = () => page.evaluate(() => ({ layers: document.querySelectorAll('.mg-backdrop-layer').length, mark: 'msgSky' in document.documentElement.dataset }));
      await settings();
      const names = await page.locator('.msg-set-name').allTextContents();
      const note = page.locator('.msg-set-note');
      said(names.join() === 'Light or dark,Motion,Stars' && (await note.isHidden()), `Look has Stars under Motion (${names.join(', ')}), with no note in the dark look`);
      await page.emulateMedia({ colorScheme: 'light' });
      await note.waitFor({ timeout: 5000 }).catch(() => {});
      said((await note.isVisible()) &&(await note.textContent()) === 'Seen in the dark look.', 'in the light look the line says where they are seen');
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.click(`${stars} button:text-is("Off")`);
      await page.waitForFunction(() => !document.querySelector('.mg-backdrop-layer'));
      const off = await state();
      await page.reload();
      await page.waitForSelector('[data-messaging]');
      await settings();
      const kept = await state();
      said(off.layers === 0 && !off.mark && kept.layers === 0 && (await page.getAttribute(`${stars} button:text-is("Off")`, 'aria-checked')) === 'true', 'Off takes the sky down, and is kept over a reload');
      await page.click(`${stars} button:text-is("On")`);
      await drawn(page);
      await page.reload();
      await drawn(page);
      said((await state()).layers === 1, 'On puts one sky back, kept too');
      await close();
    }
  }

  // ---- The pictures ----
  for (const theme of ['dark', 'light'])
    for (const [size, width] of [['', 1280], ['-400', 400]]) {
      const name = (what) => `messaging-${what}${size}${theme === 'light' ? '-light' : ''}`;
      const { page, close } = await open({ theme, width, finger: width === 400 });
      await pictures.look(page, name('first'));
      await begin(page);
      await page.mouse.move(2, 780);
      await pictures.look(page, name('app'));
      if (size) {
        await page.locator(`${ROOM} .mg-message`).nth(1).locator('.mg-message-words').tap();
        await page.waitForFunction((room) => document.querySelector(`${room} .mg-message[data-tapped]`)?.matches(':focus'), ROOM);
        await pictures.look(page, name('signs'));
      }
      await page.click('[data-thing="plan"] button');
      await page.waitForSelector(`${OPENED} .mg-prose`);
      await pictures.look(page, name('document'));
      await page.keyboard.press('Escape');
      if (theme === 'dark') {
        await page.click(`${ROOM} a:text("#pages")`);
        await titled(page, '#pages');
        await holds(page, '[data-key="sold-asked"]');
        await pictures.look(page, name('channel'));
        await page.keyboard.press('Enter');
        await page.waitForSelector(`${OPENED} .mg-message`);
        await pictures.look(page, name('thread'));
        await page.keyboard.press('Escape');
        await page.keyboard.press('Alt+l');
        await holds(page, '.msg-list .mg-outline-line');
        if (size) await pictures.look(page, name('list'));
        await page.click(line('The work'));
        await page.waitForSelector(`${ROOM} .mg-board-card`);
        await page.mouse.move(2, 780);
        await pictures.look(page, name('board'));
      }
      await page.keyboard.press('Alt+Shift+s');
      await page.waitForSelector('.msg-settings');
      if (size && theme === 'dark') await pictures.look(page, name('sections'));
      await page.click('.msg-settings [role="tab"]:has-text("People")');
      await page.waitForSelector('.msg-sample');
      await page.mouse.move(2, 780);
      await pictures.look(page, name('settings'));
      await close();
    }
  said(wrong.length === 0, `nothing goes wrong in any of them${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('messaging'));
