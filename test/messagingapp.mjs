// An app's own source in the messaging template (moonglass-430, decision 0232), on its example page, in a headless Chromium:
// none of the sample's words; a line of the app's own at its place in time; a card with facts, its own kind opened beside the
// conversation with its presses at the foot, something opened from it and ‹ back; comments beside a document's words; an
// answer refused in a sentence and one taken; a message refused with its words back, and one that may have arrived; what is not
// known said as that; a search over every conversation to the very message, a day in a long channel whose pages are fetched for
// it, a message's link; a channel put in the archive and taken out; and signed out, nothing left of any of it at once. Its
// shot `messaging-own`.
//
//   node test/messagingapp.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('messagingapp', said);
const ROOM = '.msg-room:not([hidden])';
const FIELD = `${ROOM} .mg-composer-field`;
const OPENED = '[data-messaging-opened]:not([data-presence="leaving"])';
const wrong = [];

const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce' });
await context.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await context.newPage();
page.on('pageerror', (error) => wrong.push(error.message));
// What the browser says of its own graphics on a machine with none is not the app's.
page.on('console', (one) => ['error', 'warning'].includes(one.type()) && !/No available adapters|GL Driver Message/.test(one.text()) && wrong.push(one.text()));

const until = (what, given) => page.waitForFunction(what, given, { timeout: 6000 }).then(() => true, () => false);
const holds = (selector) => until((selector) => document.activeElement?.matches(selector), selector);
const there = (selector) => page.waitForSelector(selector, { timeout: 6000 }).then(() => true, () => false);
const titled = (title) => until((title) => document.querySelector('.msg-room:not([hidden]) .msg-title')?.textContent === title, title);
const reads = (selector, words) => until(({ selector, words }) => [...document.querySelectorAll(selector)].some((one) => one.textContent.includes(words)), { selector, words });
const line = (name) => `.msg-list .mg-outline-line:has-text("${name}")`;
const marked = (id) => until((id) => {
  const one = document.querySelector(`.msg-room:not([hidden]) .mg-message.is-marked[data-key="${id}"]`);
  const box = one?.getBoundingClientRect();
  return Boolean(box && box.top >= 0 && box.bottom <= innerHeight);
}, id);

try {
  await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00`);
  await there('[data-messaging="app"]');
  await there('[data-thing="beds"]');
  const whole = await page.textContent('body');
  said(!/Builder|Designer|Reviewer|Clerk|ceramics|Garden club|My space|Prototype/.test(whole) && whole.includes('Almanac') && whole.includes('Allotments'), 'an app’s own source is shown, and none of the sample’s words');

  // ---- Its own line and card ----
  const order = await page.evaluate(() => [...document.querySelectorAll('.msg-room:not([hidden]) :is(.mg-message, .mg-messages-own)')].map((one) => one.textContent));
  const at = (words) => order.findIndex((one) => one.includes(words));
  said(at('The frost is over') < at('above zero') && at('above zero') < at('I wrote down') && at('above zero') > 0, 'a line of the app’s own stands among the messages at its place in time');
  const facts = await page.innerText('[data-thing="rota"]');
  said(facts.includes('Tuesday') && facts.includes('Nobody yet') && facts.includes('Friday'), `its card has the app’s facts (${facts.replace(/\s+/g, ' ')})`);
  await page.mouse.move(2, 780);
  await pictures.look(page, 'messaging-own');
  const plots = await page.evaluate(() => [...document.querySelectorAll('.msg-list [role="treeitem"]')].find((one) => one.textContent.includes('plots')).textContent);
  said(plots.includes('not known') && plots.includes('?'), 'a count the app does not know is a “?”, read out as not known, never as none');

  await page.click('[data-thing="rota"] button');
  await there(OPENED);
  const foot = await page.innerText(`${OPENED} .msg-opened-foot`);
  said((await page.textContent(OPENED)).includes('Two days a week') && foot.includes('Take Tuesday') && foot.includes('Not me'), 'the app’s own kind opens beside it, its presses at the foot');
  await page.click(`${OPENED} button:text("What grows where")`);
  said((await there(`${OPENED}[data-made="document"]`)) && (await reads(OPENED, 'Kale by the gate')), 'something is opened from what is open');

  // ---- Comments beside a document ----
  const listed = await reads(`${OPENED} .mg-commented-line`, 'The net stays on until April.');
  await page.click(`${OPENED} .mg-commented-line`);
  said(listed && (await reads(`${OPENED} .mg-thread`, 'The pigeons say May.')), 'what is commented on is listed under the document’s words, and a press opens what was said');
  await page.keyboard.press('Escape');
  said((await until(() => !document.querySelector('.mg-commented-held'))) && (await page.locator(OPENED).count()) === 1, 'Esc puts that away first, and the document stays');
  await page.click(`${OPENED} .msg-back`);
  said(await there(`${OPENED}[data-made="app:rota"]`), 'and ‹ goes back to what it was opened from');

  // ---- Answers ----
  await page.click(`${OPENED} .msg-opened-foot button:text("Not me")`);
  said((await reads(OPENED, 'ask Mina')) && (await page.locator(`${OPENED} .msg-opened-foot button:text("Take Tuesday")`).isEnabled()), 'an answer refused gives the presses back, with why');
  await page.click(`${OPENED} .msg-opened-foot button:text("Take Tuesday")`);
  said((await reads('[data-thing="rota"]', 'Sol')) && (await until(() => !document.querySelector('.msg-waits'))), 'one taken is said on the card, and nothing waits any more');
  await page.keyboard.press('Escape');
  await until((opened) => !document.querySelector(opened), OPENED);

  // ---- Sending ----
  await page.focus(FIELD);
  await page.keyboard.type('Is the gate open?');
  await page.keyboard.press('Enter');
  said((await reads('body', 'The gate is shut until spring')) && (await until(({ field, words }) => document.querySelector(field).value === words, { field: FIELD, words: 'Is the gate open?' })), 'a message refused says why, and its words are back in the box');
  await page.fill(FIELD, 'Did the storm break anything?');
  await page.keyboard.press('Enter');
  said((await reads(`${ROOM} .mg-message`, 'This may have arrived')) && (await page.inputValue(FIELD)) === '', 'one that may have arrived says so under its words, and is not given back to be said twice');

  // ---- Search, a day, a link ----
  await page.keyboard.press('Control+Shift+f');
  await holds('[role="dialog"] input');
  await page.keyboard.type('done here');
  await reads('[role="dialog"]', '1 found');
  await page.keyboard.press('Enter');
  said((await titled('#beans')) && (await marked('b1')), 'the search reads every channel, one put away too, and leads to the very message');
  await page.click(line('plots'));
  await titled('#plots');
  const day = '2026-12-10';
  await page.keyboard.press('Alt+d');
  await holds('.msg-day input');
  await page.keyboard.type(day);
  await page.keyboard.press('Enter');
  const came = await until((day) => {
    const one = document.querySelector('.msg-room:not([hidden]) .mg-message.is-marked');
    return one && one.textContent.includes('Note ') && !document.querySelector('.msg-day');
  }, day);
  const first = await page.evaluate(() => Number(/Note (\d+)/.exec(document.querySelector('.msg-room:not([hidden]) .mg-message.is-marked')?.textContent ?? '')?.[1]));
  said(came && first >= 21 && first <= 25, `Alt+D goes to a day of a long channel, its older pages fetched for it (note ${first} of 60)`);
  const message = `${ROOM} .mg-message.is-marked`;
  await page.hover(message);
  await page.click(`${message} [aria-label="Copy the link to this message"]`);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.click(line('Almanac'));
  await titled('Almanac');
  await page.evaluate((link) => (location.href = link), link);
  said((await titled('#plots')) && (await until((n) => document.querySelector('.msg-room:not([hidden]) .mg-message.is-marked')?.textContent.includes(`Note ${n} `), first)), `a message’s link is copied and leads back to it (${new URL(link).hash})`);

  // ---- The archive ----
  await page.click(`${ROOM} .msg-head [aria-haspopup="menu"]`);
  await page.click('[role="menu"] [role^="menuitem"]:has-text("Put in the archive")');
  const groups = () => page.evaluate(() => {
    let group = '';
    const found = {};
    for (const one of document.querySelectorAll('.msg-list .mg-outline-line')) {
      const name = one.querySelector('.mg-outline-name').firstChild.textContent;
      if (one.dataset.kind === 'section') group = name;
      else found[name] = group;
    }
    return found;
  });
  await until(() => [...document.querySelectorAll('.msg-list .mg-outline-line')].at(-1)?.textContent.includes('plots') || document.querySelector('.msg-list').textContent.includes('Archive'));
  const away = await groups();
  said((await titled('#plots')) && away.plots !== 'Channels', 'a finished channel is put in the archive by its menu, and is still read');
  await page.click(`${ROOM} .msg-head [aria-haspopup="menu"]`);
  await page.click('[role="menu"] [role^="menuitem"]:has-text("Take out of the archive")');
  said(await until(() => {
    let group = '';
    for (const one of document.querySelectorAll('.msg-list .mg-outline-line')) {
      const name = one.querySelector('.mg-outline-name').firstChild.textContent;
      if (one.dataset.kind === 'section') group = name;
      else if (name === 'plots') return group === 'Channels';
    }
    return false;
  }), 'and taken out of it again');

  // ---- The settings ----
  await page.keyboard.press('Alt+Shift+s');
  await there('.msg-settings');
  const sections = await page.locator('.msg-settings [role="tab"]').allTextContents();
  said(sections.join() === 'Look,Keys to the shed', `the settings’ sections are Look and the app’s own, the sample’s gone (${sections.join(', ')})`);
  await page.keyboard.press('Escape');

  // ---- Signed out ----
  await titled('#plots');
  await page.focus(FIELD);
  await page.keyboard.type('Half a sentence');
  await page.keyboard.press('Control+Shift+f');
  await holds('[role="dialog"] input');
  await page.keyboard.type('kale');
  await reads('[role="dialog"]', 'found');
  const left = await page.evaluate(
    () =>
      new Promise((done) => {
        window.moonglassDemo.signOut();
        requestAnimationFrame(() => requestAnimationFrame(() => done({ words: document.body.textContent, parts: document.querySelectorAll('.msg-list, .mg-message, [data-messaging-opened], [role="dialog"], textarea').length, hash: location.hash, commands: window.moonglassDemo.app.commands.list().filter((one) => /^messaging\.go\./.test(one.id)).length })));
      }),
  );
  said(left.parts === 0 && left.commands === 0 && !/plots|Mina|kale|Half a sentence/.test(left.words) && left.words.includes('Nobody is signed in here.'), `signed out, two frames later nothing is left of it, an open search and the palette’s names too: ${left.words.trim().slice(0, 80)}`);
  await page.click('button:text("Sign in")');
  await there('[data-messaging="app"]');
  await page.click(line('plots'));
  await titled('#plots');
  said((await page.inputValue(FIELD)) === '', 'and signed in again, the words not sent are gone');

  // ---- Opened with nobody signed in ----
  await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&out`);
  await page.waitForSelector('button:text("Sign in")');
  const outside = await page.evaluate(() => ({ words: document.querySelector('[data-messaging]').textContent, stage: document.querySelector('[data-messaging]').dataset.messaging, parts: document.querySelectorAll('.msg-list, .mg-message, textarea').length }));
  said(outside.stage === 'first' && outside.parts === 0 && outside.words.includes('Nobody is signed in here.') && !/Builder|Designer|ceramics|My space|Almanac|plots/.test(outside.words), `opened with nobody signed in it says so, with none of the app’s words or the sample’s: ${outside.words.trim().slice(0, 80)}`);
  await until(() => document.querySelector('canvas.mg-backdrop-layer')?.backdrop?.stats().drawn > 3);
  await page.evaluate(() => {
    window.rushed = false;
    setInterval(() => (window.rushed ||= document.querySelector('canvas.mg-backdrop-layer')?.backdrop.stats().sceneStats?.rushing === 1), 30);
  });
  await page.click('button:text("Sign in")');
  said((await there('[data-messaging="app"]')) && (await titled('Almanac')), 'and once signed in, home is there');
  await page.waitForTimeout(600);
  said(!(await page.evaluate(() => window.rushed)), 'signing in rushes nothing');

  // ---- With no sky behind it ----
  await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky`);
  await there('[data-messaging="app"]');
  await page.keyboard.press('Alt+Shift+s');
  await there('.msg-set');
  const bare = await page.evaluate(() => ({
    layers: document.querySelectorAll('.mg-backdrop-layer').length,
    mark: 'msgSky' in document.documentElement.dataset,
    lines: [...document.querySelectorAll('.msg-set-name')].map((one) => one.textContent).join(),
    ground: getComputedStyle(document.querySelector('.tpl .mg-group')).backgroundColor,
  }));
  said(bare.layers === 0 && !bare.mark && bare.lines === 'Light or dark,Motion' && bare.ground !== 'rgba(0, 0, 0, 0)', `with backdrop none nothing is mounted, Look has no Stars and the page keeps its grounds (${bare.lines})`);
  said(wrong.length === 0, `nothing goes wrong meanwhile${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('messagingapp'));
