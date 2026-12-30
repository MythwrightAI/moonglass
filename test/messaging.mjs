// The messaging template (moonglass-430, decision 0232), in a headless Chromium: one box on an empty page; from the first
// words on the app, the box gliding from the middle to the foot and at once with reduced motion; home with the main agent, the
// channels and a board under it; from there to a thread and back with keys alone; a link from home to the message it came from;
// a document, a board and a person opened one at a time and closed by Esc, × and Back; a question answered; the space's menu and
// the settings; a phone's screens, every press a finger tall and the box over its keyboard; an app's own source
// (test/messagingapp.mjs has the rest of what an app says); no command without a key. Its shots `messaging-first`,
// `messaging-app`, `messaging-document` and `messaging-settings`, each at 1280 and 400, dark and light.
//
//   node test/messaging.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   node test/messaging.mjs [address] --pictures   the pictures alone

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable } from '../src/check/browser.mjs';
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
  page.on('console', (one) => ['error', 'warning'].includes(one.type()) && wrong.push(one.text()));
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
        return { waits: document.querySelectorAll('.msg-waits').length, count: count.textContent, faint: ink(count) === ink(document.querySelector('.msg-about')), signs: document.querySelectorAll('.mg-outline-line-section .mg-outline-icon').length };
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
