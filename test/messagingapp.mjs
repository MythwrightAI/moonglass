// An app's own source in the messaging template (moonglass-430, decision 0232), on its example page, in a headless Chromium:
// none of the sample's words; a line of the app's own at its place in time; a card with facts, its own kind opened beside the
// conversation with its presses at the foot, something opened from it and ‹ back; comments beside a document's words; an
// answer refused in a sentence and one taken; a message refused with its words back, and one that may have arrived; what is not
// known said as that; a search over every conversation to the very message, a day in a long channel whose pages are fetched for
// it, a message's link; a channel put in the archive and taken out; signed out, nothing left of any of it at once; and the
// line under the first screen's box with none, one and several things to press (moonglass-435), at 1280 and at 400 under a finger;
// and what a conversation is for, read whole where its line is cut short: by a tap, the keys and the pointer, and as it was
// where it fits (moonglass-437); and what was opened, closed at 400, 900 and 1280 by each way out, with the keyboard back on
// what it was opened from, drawn anew since or not, and in the box where nothing opened it (moonglass-440); and how many
// things wait on the reader not known, then found out (moonglass-460). Its shots `messaging-own`, `messaging-quiet-two` and `messaging-about`.
//
//   node test/messagingapp.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';
import { waitsNotKnown } from './messagingwaits.mjs';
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
const heardOf = (page) => {
  page.on('pageerror', (error) => wrong.push(error.message));
  // What the browser says of its own graphics on a machine with none is not the app's.
  page.on('console', (one) => ['error', 'warning'].includes(one.type()) && !/No available adapters|GL Driver Message/.test(one.text()) && wrong.push(one.text()));
};
heardOf(page);
const holdsOn = (page, selector) => page.waitForFunction((selector) => document.activeElement?.matches(selector), selector, { timeout: 6000 }).then(() => true, () => false);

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
  const under = (await page.locator(`${OPENED} .mg-prose-place .mg-commented-line`).count()) > 0;
  said(listed && under && (await reads(`${OPENED} .mg-prose-place .mg-thread`, 'The pigeons say May.')), 'what is commented on has a line under its words, and a press opens what was said there');
  await page.keyboard.press('Escape');
  said((await until(() => !document.querySelector('.mg-commented-opened'))) && (await page.locator(OPENED).count()) === 1, 'Esc folds that first, and the document stays');
  await page.click(`${OPENED} .msg-back`);
  said(await there(`${OPENED}[data-made="app:rota"]`), 'and ‹ goes back to what it was opened from');

  // What is read stands still as a second comment is begun and sent, in a window short enough to scroll (moonglass-444).
  {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 400, height: 260 });
    await page.click(`${OPENED} button:text("What grows where")`);
    await there(`${OPENED}[data-made="document"]`);
    const comment = async (words) => {
      await page.evaluate(({ opened, words }) => {
        const node = [...document.querySelectorAll(`${opened} .mg-prose p`)].find((one) => one.textContent.startsWith('Kale by')).firstChild;
        const range = document.createRange();
        range.setStart(node, node.data.indexOf(words));
        range.setEnd(node, node.data.indexOf(words) + words.length);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        document.querySelector(`${opened} .mg-commented-page`).focus({ preventScroll: true });
      }, { opened: OPENED, words });
      await page.keyboard.press('Control+Alt+m');
      await there(`${OPENED} [data-under="new"] textarea`);
    };
    const send = async (words) => {
      await page.fill(`${OPENED} [data-under="new"] textarea`, words);
      await page.focus(`${OPENED} [data-under="new"] textarea`);
      await page.keyboard.press('Enter');
      await until(() => !document.querySelector('[data-under="new"]'));
    };
    await comment('beans');
    await send('Which beans?');
    const line = `${OPENED} .mg-commented-folded[aria-label*="beans"]`;
    // The document is to be taller than its room, or there would be nothing to move: the reader is a little way down it.
    const scrolled = await page.$eval(line, (one) => {
      let box = one;
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box) box.scrollTop = 30;
      return box?.scrollTop ?? 0;
    });
    await page.click(line);
    await there(`${OPENED} .mg-commented-opened`);
    await page.keyboard.press('Escape');
    await until(() => !document.querySelector('.mg-commented-opened'));
    const top = () => page.evaluate((opened) => new Promise((done) => setTimeout(() => done(document.querySelector(`${opened} .mg-prose h1`).getBoundingClientRect().top), 300)), OPENED);
    const tops = [await top()];
    await comment('Kale');
    tops.push(await top());
    await send('Netted?');
    tops.push(await top());
    said(scrolled > 0 && tops.every((one) => Math.abs(one - tops[0]) <= 1),`400 px: in a document, what is read stands still as a second comment is begun and sent (${tops.map((one) => one.toFixed(0)).join(' ')})`);
    await page.setViewportSize(size);
    await page.click(`${OPENED} .msg-back`);
    await there(`${OPENED}[data-made="app:rota"]`);
  }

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

  // ---- A line of its own taller than the room, come while read at the foot (moonglass-457) ----
  await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00`);
  await there('[data-thing="beds"]');
  await page.evaluate(() => window.moonglassDemo.own(`Before you say yes. ${'What it costs, who has to water, and what stops if nobody does. '.repeat(60)}`));
  const seenFromTop = await until(() => {
    const list = document.querySelector('.msg-room:not([hidden]) .mg-messages-list');
    const line = list?.querySelector('[data-key="own:card"]');
    if (!line) return false;
    const room = list.getBoundingClientRect();
    const words = line.querySelector('.msg-line-says').getBoundingClientRect();
    const press = line.querySelector('[data-thing="rota"] button').getBoundingClientRect();
    return line.getBoundingClientRect().height > room.height && Math.abs(line.getBoundingClientRect().top - room.top) <= 1 && words.top >= room.top - 1 && words.top < room.top + 40 && press.top >= words.bottom;
  });
  said(seenFromTop, 'a line of the app’s own taller than the room, come at home while read at the foot, is seen from its first words, its press under them');

  await waitsNotKnown({ browser, address, said, heardOf });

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

  // ---- The line under the first screen's box: none, one or several things to press (moonglass-435) ----
  for (const width of [1280, 400]) {
    const finger = width === 400;
    const tall = finger ? 44 : 28;
    const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: finger, isMobile: finger });
    const first = await own.newPage();
    heardOf(first);
    const open = async (what, more = '') => {
      await first.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&quiet=${what}${more}`);
      await first.waitForSelector('[data-messaging="first"] .msg-who');
    };
    const became = (what, count) =>
      first.evaluate((what) => window.moonglassDemo.quiet(what), what).then(() => first.waitForFunction((count) => document.querySelectorAll('.msg-who button').length === count, count, { timeout: 5000 })).then(() => true, () => false);
    const look = () =>
      first.evaluate(() => {
        const at = (one) => one && (({ left, top, width, height, right, bottom }) => ({ left, top, width, height, right, bottom }))(one.getBoundingClientRect());
        const presses = [...document.querySelectorAll('.msg-who button')];
        return { box: at(document.querySelector('.msg-foot .mg-composer')), line: at(document.querySelector('.msg-who')), then: at(document.querySelector('.msg-who .msg-who-then')), words: document.querySelector('.msg-who').firstChild.textContent, labels: presses.map((one) => one.textContent), presses: presses.map(at), across: document.documentElement.scrollWidth };
      });
    const near = (a, b) => Math.abs(a - b) < 0.5;
    const over = (a, b) => a.left < b.right - 0.1 && b.left < a.right - 0.1 && a.top < b.bottom - 0.1 && b.top < a.bottom - 0.1;

    const drawn = {};
    for (const what of ['none', 'empty', 'one', 'listed', 'two', 'long']) {
      await open(what, '&nosky');
      drawn[what] = await look();
    }
    const { none, empty, one, listed, two, long } = drawn;
    said(none.labels.length === 0 && none.words === 'Almanac cannot answer now.' && JSON.stringify(empty) === JSON.stringify(none), `${width} px: with nothing to press the line is its words alone, and an empty list is the same`);
    // Where it was drawn before there could be several, at 22f3fcfc.
    const was = finger ? { box: 306.5, left: 235.42, top: 378.5, width: 125.39, then: 422.5 } : { box: 327.75, left: 675.42, top: 390.25, width: 125.39, then: 418.25 };
    const [press] = one.presses;
    said(one.labels.join() === 'Ask somebody else' && near(one.box.top, was.box) && near(press.left, was.left) && near(press.top, was.top) && near(press.width, was.width) && near(press.height, tall) && near(one.then.top, was.then), `${width} px: one press is where it was and as large (${press.left.toFixed(1)}, ${press.top} px, ${press.width.toFixed(1)} by ${press.height})`);
    said(JSON.stringify(listed) === JSON.stringify(one), `${width} px: a list of one is drawn as one`);
    said(two.labels.join() === 'Ask somebody else,See why' && long.labels.length === 3 && long.labels[2] === 'See why', `${width} px: several are drawn in the app’s order (${two.labels.join(', ')})`);
    const [a, b] = two.presses;
    said(finger ? b.top >= a.bottom - 0.1 : near(a.top, b.top) && b.left - a.right >= 13.5, finger ? 'on a phone the second goes on to a next line' : `they stand ${(b.left - a.right).toFixed(1)} px apart`);
    for (const [name, all] of Object.entries({ two, long })) {
      const clear = all.presses.every((one, k) => all.presses.slice(k + 1).every((other) => !over(one, other)) && one.bottom <= all.then.top + 0.1);
      const middle = all.presses.filter((one) => all.presses.every((other) => other === one || other.top >= one.bottom - 0.1 || other.bottom <= one.top + 0.1) && one.top > all.presses[0].top + 1).every((one) => Math.abs(one.left + one.width / 2 - width / 2) < 1);
      said(clear && middle && all.presses.every((one) => one.height >= tall - 0.1 && one.left >= 0 && one.right <= width) && all.across === width, `${width} px, ${name}: each is ${tall} px tall or more, none over another or the second sentence, a line of its own in the middle, and nothing goes sideways (${all.presses.map((one) => `${Math.round(one.width)} by ${Math.round(one.height)}`).join(', ')})`);
    }
    said(Object.values(drawn).every((all) => near(all.box.top, one.box.top) && near(all.box.height, one.box.height)), `${width} px: the box stands at the same place with none, one and several (${Object.values(drawn).map((all) => all.box.top).join(', ')})`);

    // Each does its own, once.
    const does = (label, times) => first.waitForFunction((words) => document.querySelector('.msg-who .msg-who-then').textContent === words, `${label}: pressed, ${times} in all.`, { timeout: 5000 }).then(() => true, () => false);
    for (const [what, labels] of [['one', one.labels], ['two', two.labels]]) {
      await open(what, '&nosky');
      let times = 0;
      const wrongly = [];
      for (const label of labels) {
        const button = first.locator(`.msg-who button:text-is("${label}")`);
        for (const [how, act] of [['a press', () => (finger ? button.tap() : button.click())], ['Enter', () => button.focus().then(() => first.keyboard.press('Enter'))], ['Space', () => button.focus().then(() => first.keyboard.press('Space'))]]) {
          await act();
          times += 1;
          if (!(await does(label, times))) wrongly.push(`${label} by ${how}`);
        }
      }
      said(wrongly.length === 0, `${width} px, ${what}: each does its own, once, by a press, Enter and Space${wrongly.length ? `, but not ${wrongly.join(', ')}` : ''}`);
    }
    await first.focus(FIELD);
    const round = [];
    for (let k = 0; k < 6 && round.length < 2; k += 1) {
      await first.keyboard.press('Tab');
      const label = await first.evaluate(() => (document.activeElement.closest('.msg-who') ? document.activeElement.textContent : null));
      if (label || round.length) round.push(label);
    }
    said(round.join() === 'Ask somebody else,See why', `${width} px: Tab goes from the box to each in their order (${round.join(', ')})`);

    // From one to two under the keyboard, and back; the sky keeps clear of a line that grew.
    await open('one');
    await first.evaluate(() => (window.stood = document.querySelector('.msg-who button')).focus());
    const grew = await became('long', 3);
    const kept = await first.evaluate(() => document.activeElement === window.stood && window.stood === document.querySelector('.msg-who button'));
    const after = await look();
    const veiled = await first.waitForFunction(
      () => {
        const line = document.querySelector('.msg-who').getBoundingClientRect();
        return document.querySelector('canvas.mg-backdrop-layer')?.backdrop?.probe()?.clear.some((one) => Math.abs(one.y - line.top) < 1 && Math.abs(one.height - line.height) < 1);
      },
      null,
      { timeout: 10000 },
    ).then(() => true, () => false);
    said(grew && kept && near(after.box.top, one.box.top), `${width} px: as others come beside the one the keyboard is on, it stays with the keyboard on it, and the box where it is`);
    said(veiled && after.line.height > one.line.height + 20, `${width} px: the sky leaves the whole of the line clear once it has grown (${Math.round(after.line.height)} px)`);
    said((await became('one', 1)) && (await first.evaluate(() => document.activeElement === window.stood)), `${width} px: and it is there still once they have gone`);
    await open('two');
    await holdsOn(first, FIELD);
    await pictures.look(first, `messaging-quiet-two${finger ? '-400' : ''}`);
    await own.close();
  }

  // ---- What it is for, read whole where its line is cut short (moonglass-437) ----
  {
    const TOLD = 'Nobody in this channel answers what is written here. Your cofounder is written to at home.';
    const LINE = `${ROOM} .msg-about`;
    const PANE = `${ROOM} .msg-about-whole`;
    const LONG = 'a-long-name-'.repeat(5);
    const opening = async ({ width = 400, finger = false, more = '&about', hash = '#/in/plots', motion = 'reduce' } = {}) => {
      const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: motion, hasTouch: finger, isMobile: finger });
      await own.grantPermissions(['clipboard-read', 'clipboard-write']);
      const page = await own.newPage();
      heardOf(page);
      await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky${more}${hash}`);
      await page.waitForSelector(`${ROOM} .msg-head`);
      const till = (what, given) => page.waitForFunction(what, given, { timeout: 5000 }).then(() => true, () => false);
      return {
        page,
        till,
        close: () => own.close(),
        /** Whether the line is drawn as one that opens, and settled so. */
        cut: (is) => till(({ selector, is }) => document.querySelector(selector)?.tagName === (is ? 'BUTTON' : 'P'), { selector: LINE, is }),
        open: (is) => till(({ selector, is }) => Boolean(document.querySelector(`${selector}:not([data-presence="leaving"])`)) === is, { selector: PANE, is }),
        holds: (selector) => till((selector) => document.activeElement?.matches(selector), selector),
        tip: (words) => till((words) => document.querySelector('.mg-tip:not([data-presence="leaving"])')?.textContent === words, words),
        look: () =>
          page.evaluate(
            ({ room, pane }) => {
              const at = (one) => one && (({ left, top, width, height, right, bottom }) => ({ left, top, width, height, right, bottom }))(one.getBoundingClientRect());
              const head = document.querySelector(`${room} .msg-head`);
              const line = head.querySelector('.msg-about');
              const words = line.querySelector('.msg-about-words') ?? line;
              const title = head.querySelector('.msg-title');
              return {
                head: at(head),
                line: at(line),
                tag: line.tagName,
                says: line.textContent,
                named: line.getAttribute('aria-label'),
                opens: line.getAttribute('aria-haspopup'),
                expanded: line.getAttribute('aria-expanded'),
                tip: line.dataset.tip ?? null,
                stop: line.tabIndex,
                cut: words.scrollWidth > words.clientWidth,
                ink: getComputedStyle(line).color,
                text: getComputedStyle(head).color,
                title: at(title),
                titleCut: title.scrollWidth > title.clientWidth,
                presses: [...head.querySelectorAll('button')].filter((one) => one.getClientRects().length && !one.closest('.mg-popup')).map(at),
                pane: at(document.querySelector(pane)),
                reads: document.querySelector(`${pane} .msg-about-said`)?.textContent ?? null,
                names: document.querySelector(`${pane} .msg-about-name`)?.textContent ?? null,
                size: document.querySelector(pane) && getComputedStyle(document.querySelector(pane)).fontSize,
                paneInk: document.querySelector(pane) && getComputedStyle(document.querySelector(pane)).color,
              };
            },
            { room: ROOM, pane: PANE },
          ),
      };
    };
    const near = (a, b) => Math.abs(a - b) < 0.5;
    const inside = (all, width) => all.pane && all.pane.left >= 0 && all.pane.right <= width && all.pane.top >= all.line.top && all.pane.bottom <= 800;

    // On a phone, by a finger.
    {
      const { page, cut, open, look, close, till } = await opening({ finger: true });
      const isCut = await cut(true);
      const rest = await look();
      said(isCut && rest.cut && rest.opens === 'dialog' && rest.expanded === 'false' && (await page.getByRole('button', { name: TOLD, exact: true }).count()) === 1, `400 px: the line is cut, and is a button named by all of its words that says it opens something (${rest.tag}, ${rest.opens})`);
      said(near(rest.line.height, 44) && near(rest.head.height, 52) && rest.presses.every((one, k) => rest.presses.slice(k + 1).every((other) => one.right <= other.left + 0.1)), `400 px: it is ${rest.line.height} px tall in a head of ${rest.head.height}, and lies over no other press`);
      const edges = await page.evaluate((selector) => {
        const line = document.querySelector(selector);
        const { left, right, top, height } = line.getBoundingClientRect();
        return [left + 1, (left + right) / 2, right - 1].every((x) => line.contains(document.elementFromPoint(x, top + height / 2))) && !line.contains(document.elementFromPoint(right + 5, top + height / 2));
      }, LINE);
      said(edges, '400 px: a press from its one end to the other is its own, and none past it');
      await page.tap(LINE);
      const opened = await open(true);
      const shown = await look();
      said(opened && shown.reads === TOLD && inside(shown, 400) && shown.expanded === 'true' && shown.size === '14px' && shown.paneInk === shown.text, `400 px: a tap opens the whole sentence inside the window, in the ink of words (${Math.round(shown.pane?.left)} to ${Math.round(shown.pane?.right)} px, ${shown.size})`);
      said(shown.names === null && JSON.stringify(shown.head) === JSON.stringify(rest.head) && JSON.stringify(shown.presses) === JSON.stringify(rest.presses) && JSON.stringify(shown.title) === JSON.stringify(rest.title), '400 px: nothing in the head moves, and a name that is whole is not said again');
      await page.waitForTimeout(500);
      said((await page.locator('.mg-tip').count()) === 0, '400 px: no tip stands beside it');
      await pictures.look(page, 'messaging-about');
      await page.tap(LINE);
      said((await open(false)) && (await look()).expanded === 'false', '400 px: a second tap closes it');
      await page.tap(LINE);
      await open(true);
      await page.tap(`${ROOM} .msg-said`, { position: { x: 200, y: 300 } });
      said(await open(false), '400 px: and so does a tap elsewhere');
      // To another conversation and back, with it open.
      await page.tap(LINE);
      await open(true);
      await page.evaluate(() => (location.hash = '#/'));
      await till((room) => document.querySelector(`${room} .msg-title`)?.textContent === 'Almanac', ROOM);
      const gone = await open(false);
      const home = (await cut(true)) && (await look());
      await page.evaluate(() => (location.hash = '#/in/plots'));
      await till((room) => document.querySelector(`${room} .msg-title`)?.textContent === '#plots', ROOM);
      await page.waitForTimeout(100);
      said(gone && (await look()).reads === null && (await cut(true)), '400 px: going to another conversation closes it, and it is closed on coming back, the line cut as before');
      said(home?.cut && home.says.startsWith('Knows what to do when'), 'home’s line opens too');
      await page.evaluate(() => (location.hash = '#/board/digging'));
      await till((room) => document.querySelector(`${room} .msg-title`)?.textContent === 'Digging', ROOM);
      const board = await cut(true);
      await page.tap(LINE);
      said(board && (await open(true)) && (await look()).reads.startsWith('What is still to be dug'), 'and a board’s');
      await close();
    }

    // On a phone's width, by the keys and the pointer.
    {
      const { page, cut, open, look, close, holds, tip } = await opening();
      await cut(true);
      const rest = await look();
      await page.focus(`${ROOM} .msg-back`);
      await page.keyboard.press('Tab');
      said((await holds(LINE)) && (await tip(TOLD)), '400 px: Tab reaches it, and its tip has all of it');
      await page.keyboard.press('Enter');
      said((await open(true)) && (await tip(undefined)) && (await holds(LINE)), 'Enter opens it, the tip goes and the keyboard stays on the line');
      await page.waitForTimeout(500);
      said((await page.locator('.mg-tip').count()) === 0, 'and no tip comes while it is open');
      await page.keyboard.press('Escape');
      said((await open(false)) && (await holds(LINE)), 'Esc closes it, the keyboard on the line');
      await page.keyboard.press('Space');
      const spaced = await open(true);
      await page.keyboard.press('Space');
      said(spaced && (await open(false)), 'Space opens it, and closes it again');
      await page.focus(FIELD);
      await page.mouse.move(200, 400);
      await tip(undefined);
      await page.hover(LINE);
      const over = await look();
      said((await tip(TOLD)) && over.ink === over.text && rest.ink !== rest.text, `pointed at, its tip has all of it and its ink is the words’ own (${rest.ink}, then ${over.ink})`);
      await page.click(LINE);
      await open(true);
      said(await tip(undefined), 'pressed, the tip is gone');
      await page.click(`${PANE} .msg-about-said`, { clickCount: 3 });
      await page.keyboard.press('Control+c');
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      const undragged = await page.evaluate((pane) => Boolean(document.querySelector(`${pane} .msg-about-said`).closest('[data-no-drag]')) && getComputedStyle(document.querySelector(`${pane} .msg-about-said`)).userSelect === 'text', PANE);
      said(copied.trim() === TOLD && undragged && (await open(true)), `its words are marked and copied while it stays open, and a drag over them moves no window (“${copied.trim().slice(0, 30)}…”)`);
      await page.keyboard.press('Escape');
      said((await open(false)) && (await holds(LINE)), 'and Esc from its words gives the keyboard to the line');

      // From cut to whole under the keyboard.
      await page.setViewportSize({ width: 1280, height: 800 });
      said((await cut(false)) && (await holds(`${ROOM} [aria-label="More for #plots"]`)), 'a window made wider, the line is whole and the keyboard goes to the ⋯ beside it');
      await page.setViewportSize({ width: 400, height: 800 });
      await cut(true);
      await page.focus(LINE);
      await page.keyboard.press('Enter');
      await open(true);
      await page.setViewportSize({ width: 1280, height: 800 });
      said((await cut(false)) && (await open(false)) && (await holds(`${ROOM} [aria-label="More for #plots"]`)), 'with the pane open, it closes too');
      await page.setViewportSize({ width: 400, height: 800 });
      await cut(true);
      await page.focus(LINE);
      await page.evaluate(() => window.moonglassDemo.about(''));
      said((await cut(false)) && (await holds(`${ROOM} [aria-label="More for #plots"]`)), 'and so it does where the app takes the words away');
      await page.evaluate(() => window.moonglassDemo.about('Kale'));
      const short = await cut(false);
      await page.evaluate((words) => window.moonglassDemo.about(words), TOLD);
      said(short && (await cut(true)), 'other words are measured anew');
      await page.evaluate(() => window.moonglassDemo.about('What grows by the gate'));
      const fits = await cut(false);
      await page.evaluate(() => document.documentElement.style.setProperty('--mg-size', '2'));
      said(fits && (await cut(true)), 'and so is a larger size of text');
      await close();
    }

    // Wide: the element it was, where it was at 243855f4.
    {
      const { page, cut, open, look, close, holds, tip, till } = await opening({ width: 1280, more: '' });
      await cut(false);
      const all = await look();
      said(all.tag === 'P' && all.tip === null && all.opens === null && all.stop === -1 && all.says === 'What grows, and what does not', '1280 px: a line that fits is words alone, with no tip and no stop for Tab');
      said(near(all.line.left, 348.86) && near(all.line.top, 18.5) && near(all.line.width, 881.14) && near(all.line.height, 15) && near(all.presses[0].left, 1240) && all.presses.length === 1, `1280 px: it stands where it stood (${all.line.left.toFixed(1)}, ${all.line.top} px, ${all.line.width.toFixed(1)} by ${all.line.height})`);
      await page.focus(`${ROOM} [aria-label="More for #plots"]`);
      await page.keyboard.press('Shift+Tab');
      const before = await page.evaluate((room) => document.activeElement.closest(`${room} .msg-head`) === null, ROOM);
      await page.hover(LINE);
      await page.waitForTimeout(600);
      said(before && (await page.locator('.mg-tip').count()) === 0, 'and pointed at it says nothing more, and Tab passes it by');
      // Less than a pixel short: the browser ends it in three dots, though in whole pixels it fits.
      const lacks = async (less) => {
        await page.evaluate(({ selector, less }) => {
          const line = document.querySelector(selector);
          const words = document.createRange();
          words.selectNodeContents(line);
          window.wide ??= words.getBoundingClientRect().width;
          document.getElementById('lacks')?.remove();
          document.head.append(Object.assign(document.createElement('style'), { id: 'lacks', textContent: `.msg-room .msg-about { flex: none !important; width: ${window.wide - less}px !important; }` }));
        }, { selector: LINE, less });
      };
      await lacks(0);
      const exact = await cut(false);
      await lacks(0.3);
      const fraction = await cut(true);
      await lacks(0);
      said(exact && fraction && (await cut(false)), 'a line cut for want of a third of a pixel opens too, and one that just fits does not');
      await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky&about`);
      await page.waitForSelector(`${ROOM} [data-thing="beds"]`);
      const whole = await cut(false);
      await page.click('[data-thing="beds"] button');
      await page.waitForSelector(`${OPENED}[data-made="document"]`);
      said(whole && (await cut(true)), '1280 px: with a document opened beside it, the line is cut there too');
      await page.focus(LINE);
      await page.keyboard.press('Enter');
      const opened = await open(true);
      await page.keyboard.press('Escape');
      const shut = await open(false);
      said(opened && shut && (await holds(LINE)) && (await page.locator(OPENED).count()) === 1, 'Esc closes what the line opened, and the document stays');
      await page.keyboard.press('Enter');
      await open(true);
      await page.focus(FIELD);
      await page.keyboard.press('Escape');
      said((await open(false)) && (await page.locator(OPENED).count()) === 1 && (await holds(LINE)), 'from the box under it too');
      await page.keyboard.press('Escape');
      await till((opened) => !document.querySelector(opened), OPENED);
      said((await cut(false)) && (await tip(undefined)), 'the next Esc closes the document, and the line is whole again');
      await close();
    }

    // A name of 60 letters: the line keeps a finger's width beside it.
    for (const finger of [true, false]) {
      const { page, cut, open, look, close, till } = await opening({ finger, more: '&about&named' });
      const isCut = await cut(true);
      const long = await look();
      said(isCut && long.titleCut && long.line.width >= 43.9 && long.head.height === 52 && long.presses.every((one) => one.right <= 400) && long.presses.every((one, k) => long.presses.slice(k + 1).every((other) => one.right <= other.left + 0.1)), `a name of 60 letters gives way, and the line keeps ${long.line.width.toFixed(1)} px${finger ? ' under a finger' : ''}`);
      await (finger ? page.tap(LINE) : page.click(LINE));
      await open(true);
      const both = await look();
      said(both.names === `#${LONG}` && both.reads === TOLD && inside(both, 400), 'and the pane says the name whole over the words');
      await page.evaluate(() => window.moonglassDemo.about(''));
      await cut(false);
      const bare = await look();
      said((await open(false)) && bare.line.width === 0 && bare.title.right > long.title.right + 40, `with no words the name has the room (${long.title.right.toFixed(0)} px, then ${bare.title.right.toFixed(0)})`);
      await page.evaluate(() => (location.hash = '#/in/with-mina'));
      await till(({ room, name }) => document.querySelector(`${room} .msg-title`)?.textContent === name, { room: ROOM, name: LONG });
      const person = await cut(true);
      await (finger ? page.tap(LINE) : page.click(LINE));
      await open(true);
      const mina = await look();
      said(person && mina.reads === 'not here' && mina.names === LONG && inside(mina, 400), 'a talk with one person has its line opened the same');
      await close();
    }
  }
  // ---- A comment half written, after what it was in was closed (moonglass-438) ----
  for (const width of [1280, 400]) {
    const finger = width === 400;
    const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: finger, isMobile: finger });
    const page = await own.newPage();
    heardOf(page);
    const till = (what, given) => page.waitForFunction(what, given, { timeout: 5000 }).then(() => true, () => false);
    const press = (selector) => (finger ? page.tap(selector) : page.click(selector));
    const REPLY = `${OPENED} .mg-thread-reply textarea`;
    const NEW = `${OPENED} [data-thread="new"] textarea`;
    const reads = (selector, words) => till(({ selector, words }) => document.querySelector(selector)?.value === words, { selector, words });
    const open = async () => {
      await press('[data-thing="beds"] button');
      await page.waitForSelector(`${OPENED}[data-made="document"] .mg-commented-line`);
      // It is given the keyboard a frame later: an Esc pressed before that would find it on neither the box nor the document.
      await till((opened) => document.activeElement?.closest(opened), OPENED);
    };
    const gone = () => till(() => !document.querySelector('[data-messaging-opened]'));
    // A phone has no × over what is opened: its way out is ‹.
    const way = `${OPENED} ${finger ? '.msg-back' : '.msg-shut'}`;
    const shut = async () => {
      await press(way);
      await gone();
    };
    const begin = async () => {
      await page.evaluate((opened) => {
        const words = [...document.querySelectorAll(`${opened} .mg-commented-page p`)][0].firstChild;
        const range = document.createRange();
        range.setStart(words, 0);
        range.setEnd(words, 'Kale by the gate'.length);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      }, OPENED);
      await page.focus(`${OPENED} .mg-commented-page`);
      await page.keyboard.press('Control+Alt+m');
      await page.waitForSelector(NEW);
    };
    const send = async (box) => {
      await page.focus(box);
      await page.keyboard.press('Enter');
    };
    const hold = () => page.evaluate(() => window.moonglassDemo.comments.hold());
    const answer = (why) => page.evaluate(async (why) => {
      window.moonglassDemo.comments.answer(why ?? undefined);
      await new Promise((done) => setTimeout(done, 50));
    }, why ?? null);

    await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky`);
    await open();
    await press(`${OPENED} .mg-commented-line`);
    await page.fill(REPLY, 'Not before May');
    if (!finger) await page.screenshot({ path: 'test/out/comment-half-written.png' });
    await shut();
    await open();
    said(await reads(REPLY, 'Not before May'), `${width} px: a reply half written is there after the document was closed by ${finger ? '‹' : '×'}`);
    if (!finger) await page.screenshot({ path: 'test/out/comment-opened-again.png' });
    said(await page.evaluate(() => !(document.activeElement instanceof HTMLTextAreaElement && document.activeElement.closest('[data-messaging-opened]'))), `${width} px: and the keyboard is not put in it`);
    await page.focus(REPLY);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const escaped = await gone();
    await open();
    said(escaped && (await reads(REPLY, 'Not before May')), `${width} px: and after Esc twice`);
    await page.goBack();
    const back = await gone();
    await open();
    said(back && (await reads(REPLY, 'Not before May')), `${width} px: and after Back`);

    await begin();
    await page.fill(NEW, 'Which kale');
    await shut();
    await page.evaluate(() => (location.hash = '#/in/plots'));
    await till(() => document.querySelector('.msg-room:not([hidden]) .msg-title')?.textContent === '#plots');
    await page.evaluate(() => (location.hash = '#/'));
    await till(() => document.querySelector('.msg-room:not([hidden]) .msg-title')?.textContent === 'Almanac');
    await open();
    const quote = await page.textContent(`${OPENED} [data-thread="new"] .mg-thread-quote`);
    // Beginning it closed the thread that was open, as ever: its words are there as it is pressed again.
    await press(`${OPENED} .mg-commented-line`);
    said((await reads(NEW, 'Which kale')) && quote === 'Kale by the gate' && (await reads(REPLY, 'Not before May')), `${width} px: with another channel read in between, a new comment stands open on its words, and the reply’s are in its box (${quote})`);
    if (finger) await page.screenshot({ path: 'test/out/comment-opened-again-400.png' });

    // Refused after the document was closed.
    await hold();
    await send(REPLY);
    await send(NEW);
    await shut();
    await answer('The shed is shut.');
    await open();
    said((await reads(REPLY, 'Not before May')) && (await reads(NEW, 'Which kale')), `${width} px: refused with the document closed, the words of both are back in their boxes`);

    // Refused with it opened again before the answer: before what was typed since.
    await hold();
    await send(REPLY);
    await shut();
    await open();
    await press(`${OPENED} .mg-commented-line`);
    await page.fill(REPLY, 'or June');
    await answer('The shed is shut.');
    said(await reads(REPLY, 'Not before May\nor June'), `${width} px: refused once it was opened again, they come before what was typed since`);

    // Taken after the document was closed.
    await hold();
    await send(REPLY);
    await send(NEW);
    await shut();
    await answer();
    await open();
    const taken = await till(({ opened }) => !document.querySelector(`${opened} [data-thread="new"]`), { opened: OPENED });
    await press(`${OPENED} .mg-commented-line`);
    said(taken && (await reads(REPLY, '')), `${width} px: taken with the document closed, nothing comes back`);

    // Cancel.
    await begin();
    await page.fill(NEW, 'Never mind');
    await press(`${OPENED} [data-thread="new"] button:text-is("Cancel")`);
    await shut();
    await open();
    said((await page.locator(NEW).count()) === 0, `${width} px: a comment cancelled is gone`);

    // Signed out, with words in one box and another on its way.
    await press(`${OPENED} .mg-commented-line`);
    await page.fill(REPLY, 'On its way');
    await hold();
    await send(REPLY);
    await begin();
    await page.fill(NEW, 'Only half');
    if (!finger) await page.emulateMedia({ reducedMotion: 'no-preference' });
    await press(way);
    await page.evaluate(() => window.moonglassDemo.signOut());
    await page.waitForSelector('button:text("Sign in")');
    await press('button:text("Sign in")');
    await page.waitForSelector('[data-thing="beds"]');
    await answer('The shed is shut.');
    await open();
    const clean = (await page.locator(NEW).count()) === 0;
    await press(`${OPENED} .mg-commented-line`);
    said(clean && (await reads(REPLY, '')), `${width} px: signed out and in again, nothing half written or on its way is there`);
    await own.close();
  }
  // ---- Closed, the keyboard is where it was opened from (moonglass-440) ----
  for (const { width, finger } of [{ width: 400 }, { width: 900 }, { width: 1280 }, { width: 400, finger: true }, { width: 900, finger: true }]) {
    const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: Boolean(finger), isMobile: Boolean(finger) });
    const page = await own.newPage();
    heardOf(page);
    const till = (what, given) => page.waitForFunction(what, given, { timeout: 5000 }).then(() => true, () => false);
    const name = `${width} px${finger ? ', by a finger' : ''}`;
    const press = (selector) => (finger ? page.tap(selector) : page.click(selector));
    const enter = (selector) => page.focus(selector).then(() => page.keyboard.press('Enter'));
    const opened = (kind) => page.waitForSelector(`${OPENED}${kind}`);
    const gone = () => till(() => !document.querySelector('[data-messaging-opened]'));
    const DOCUMENT = '[data-made="document"]';
    const DAYS = '[data-made="app:rota"]';
    const THREAD = '[data-messaging-opened="thread"]';
    const WORK = '[data-messaging-opened="work"]';
    const begin = async (hash = '') => {
      // Another page between, so that an address that differs by its # alone is opened anew.
      await page.goto('about:blank');
      await page.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky&long${hash}`);
      await page.waitForSelector(hash ? OPENED : `${ROOM} .mg-message`);
    };
    /** Where the keyboard is, in a word, once nothing has moved it for some frames. */
    const keyboard = () =>
      page.evaluate(async () => {
        const word = () => {
          const at = document.activeElement;
          if (!at || at === document.body) return 'nowhere';
          const line = at.closest('.msg-room:not([hidden]) .mg-message')?.dataset.key;
          const thing = at.closest('.msg-room:not([hidden]) [data-thing]')?.dataset.thing;
          if (at.matches('.mg-composer-field')) return at.closest('[data-messaging-opened]') ? 'the box of what is opened' : 'the box';
          if (thing) return `the card ${thing} in ${line}`;
          if (at.matches('a') && line) return `the link in ${line}`;
          return at.matches('.mg-message') ? `the message ${line}` : at.className || at.tagName;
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
    const top = (selector) => page.evaluate((selector) => document.querySelector(selector)?.getBoundingClientRect().top ?? null, selector);
    /** Along a long conversation, until `selector` is in sight in its list. */
    const into = async (selector) => {
      for (let tries = 0; tries < 80; tries += 1) {
        const there = await page.evaluate(async (selector) => {
          const list = document.querySelector('.msg-room:not([hidden]) .mg-messages-list');
          const box = list.getBoundingClientRect();
          const one = document.querySelector(selector)?.getBoundingClientRect();
          if (one && one.top >= box.top && one.bottom <= box.bottom) return true;
          // The cards of today are at its foot; what is far up is above.
          list.scrollTop += one ? one.top - box.top - 200 : /"h\d"/.test(selector) ? 300 : -300;
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          return false;
        }, selector);
        if (there) break;
      }
      await keyboard();
    };

    // The ways out there are at this width: ‹ over one thing alone is a phone's, × a wider window's.
    const ways = {
      ...(width === 400 ? { '‹': () => press(`${OPENED} .msg-back`) } : { '×': () => press(`${OPENED} .msg-shut`) }),
      ...(finger ? {} : { Esc: () => page.keyboard.press('Escape') }),
      Back: () => page.goBack(),
    };
    const all = Object.keys(ways).join(', ');
    const shut = async (close = Object.values(ways)[0]) => {
      await keyboard();
      await close();
      await gone();
      return keyboard();
    };
    const CARD = `${ROOM} [data-key="h3"] [data-thing="beds"] button`;
    const FAR = `${ROOM} [data-key="k6"] [data-thing="seeds"] button`;
    const LINK = `${ROOM} [data-key="k9"] a`;
    const MESSAGE = `${ROOM} .mg-message[data-key="h2"]`;
    const ROTA = `${ROOM} [data-key="h2"] [data-thing="rota"] button`;
    const openings = [
      { what: 'a card', at: CARD, open: () => press(CARD), kind: DOCUMENT, is: 'the card beds in h3' },
      { what: 'a card far up', at: FAR, open: () => press(FAR), kind: DOCUMENT, is: 'the card seeds in k6' },
      { what: 'a link in a message', at: LINK, open: () => press(LINK), kind: DOCUMENT, is: 'the link in k9' },
      ...(finger
        ? []
        : [
            { what: 'a card, by Enter', at: CARD, open: () => enter(CARD), kind: DOCUMENT, is: 'the card beds in h3' },
            { what: 'a message’s thread, by Enter', at: MESSAGE, open: () => enter(MESSAGE), kind: THREAD, is: 'the message h2' },
          ]),
      { what: 'who is at work', at: '.msg-at-work', open: () => press('.msg-at-work'), kind: WORK, is: 'msg-at-work' },
    ];
    await begin();
    for (const { what, at, open, kind, is } of openings) {
      const other = [];
      for (const [way, close] of Object.entries(ways)) {
        if (at !== '.msg-at-work') await into(at);
        const before = await top(at);
        await open();
        await opened(kind);
        const now = await shut(close);
        const moved = Math.abs((await top(at)) - before);
        if (now !== is || !(moved < 1.5)) other.push(`${way}: ${now}, ${moved} px from where it stood`);
      }
      said(other.length === 0, `${name}: ${what} opened and closed by ${all}, the keyboard is on it, and it is where it stood${other.length ? `; but ${other.join('; ')}` : ''}`);
    }

    // Drawn anew while something was opened from it.
    const anew = async (id, at, open, kind) => {
      await into(at);
      await open(at);
      await opened(kind);
      await keyboard();
      await page.evaluate((id) => {
        window.stood = document.querySelector(`.msg-room .mg-message[data-key="${id}"]`);
        return window.moonglassDemo.anew(id);
      }, id);
      const now = await shut();
      return `${now}${await page.evaluate(() => (window.stood.isConnected ? ', the very one it was' : ''))}`;
    };
    const card = await anew('h3', CARD, press, DOCUMENT);
    said(card === 'the card beds in h3', `${name}: its message drawn anew meanwhile, the keyboard is on the card there is now (${card})`);
    const link = await anew('k9', LINK, press, DOCUMENT);
    said(link === 'the message k9', `${name}: a link drawn anew gives it to its message (${link})`);
    if (!finger) {
      const thread = await anew('h2', MESSAGE, enter, THREAD);
      said(thread === 'the message h2', `${name}: and a thread to its message drawn anew (${thread})`);
      await into(MESSAGE);
      await page.hover(MESSAGE);
      await page.click(`${MESSAGE} [aria-label="Reply in a thread"]`);
      await opened(THREAD);
      await page.mouse.move(2, 790);
      const reply = await shut(ways.Esc);
      said(reply === 'the message h2', `${name}: its Reply, out of sight once nothing points at it, gives it to the message (${reply})`);
    }

    // One opened from the other.
    const chain = [];
    const steps = {
      ...(ways['×'] ? { '×': ways['×'] } : {}),
      ...(ways.Esc ? { Esc: ways.Esc } : {}),
      '‹ twice, or ‹ and Back': () => press(`${OPENED} .msg-back`).then(() => opened(DAYS)).then(keyboard).then(ways['‹'] ?? ways.Back),
      'Back twice': () => page.goBack().then(() => opened(DAYS)).then(keyboard).then(ways.Back),
    };
    for (const [way, close] of Object.entries(steps)) {
      await into(ROTA);
      await press(ROTA);
      await opened(DAYS);
      await press(`${OPENED} button:text("What grows where")`);
      await opened(DOCUMENT);
      const now = await shut(close);
      if (now !== 'the card rota in h2') chain.push(`${way}: ${now}`);
    }
    said(chain.length === 0, `${name}: one thing opened from another and closed by ${Object.keys(steps).join(', ')}, the keyboard is on the first one’s card${chain.length ? `; but ${chain.join('; ')}` : ''}`);
    if (width === 1280) {
      await into(ROTA);
      await press(ROTA);
      await opened(DAYS);
      await into(CARD);
      await press(CARD);
      await opened(DOCUMENT);
      await press(`${OPENED} .msg-back`);
      await opened(DAYS);
      const first = await shut(ways.Back);
      said(first === 'the card rota in h2', `${name}: two cards pressed one after the other, then a step back and closed, the keyboard is on the card of what was closed (${first})`);
    }

    // From who is at work to a channel, and back.
    await press('.msg-at-work');
    await opened(WORK);
    await press(`${OPENED} .msg-work button:text("#plots")`);
    await till((room) => document.querySelector(`${room} .msg-title`)?.textContent === '#plots', ROOM);
    const came = await keyboard();
    await page.goBack();
    await opened(WORK);
    const work = await shut();
    const none = finger ? 'nowhere' : 'the box';
    said(came === none && work === 'msg-at-work', `${name}: gone to a channel from who is at work, the keyboard is ${finger ? 'nowhere' : 'in its box'} (${came}); Back there and closed, on what opened it (${work})`);

    // From nothing: an address, a document's and a thread's. Back needs somewhere to go back to, so it is gone to from home.
    for (const [what, hash] of [['a document', '#/thing/beds'], ['a thread', '#/thread/h3']]) {
      const other = [];
      for (const [way, close] of Object.entries(ways)) {
        await begin(way === 'Back' ? '' : hash);
        if (way === 'Back') {
          await keyboard();
          await page.evaluate((hash) => (location.hash = hash), hash);
          await opened('');
        }
        const now = await shut(close);
        if (now !== none) other.push(`${way}: ${now}`);
      }
      said(other.length === 0, `${name}: ${what} opened by its address and closed by ${all}, the keyboard is ${finger ? 'nowhere' : 'in the box'}${other.length ? `; but ${other.join('; ')}` : ''}`);
    }
    // One a card opened before, and its address since.
    await begin();
    await into(CARD);
    await press(CARD);
    await opened(DOCUMENT);
    await shut();
    await page.evaluate(() => (document.activeElement.blur(), (location.hash = '#/thing/beds')));
    await opened(DOCUMENT);
    const later = await shut();
    said(later === none, `${name}: opened by its card once and by its address later, it is as opened by the address (${later})`);
    await own.close();
  }
  said(wrong.length === 0, `nothing goes wrong meanwhile${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('messagingapp'));
