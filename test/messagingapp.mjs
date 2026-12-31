// An app's own source in the messaging template (moonglass-430, decision 0232), on its example page, in a headless Chromium:
// none of the sample's words; a line of the app's own at its place in time; a card with facts, its own kind opened beside the
// conversation with its presses at the foot, something opened from it and ‹ back; comments beside a document's words; an
// answer refused in a sentence and one taken; a message refused with its words back, and one that may have arrived; what is not
// known said as that; a search over every conversation to the very message, a day in a long channel whose pages are fetched for
// it, a message's link; a channel put in the archive and taken out; signed out, nothing left of any of it at once; and the
// line under the first screen's box with none, one and several things to press (moonglass-435), at 1280 and at 400 under a finger.
// Its shots `messaging-own` and `messaging-quiet-two`.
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
  said(wrong.length === 0, `nothing goes wrong meanwhile${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('messagingapp'));
