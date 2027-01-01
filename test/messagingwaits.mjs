// How many things wait on the reader, not known (moonglass-460): a part of `messagingapp.mjs`, which calls it, on the same
// example page, at 1280 and at 400 under a finger. Not known at first, then found out meanwhile.

const ROOM = '.msg-room:not([hidden])';
const SAID = 'how many wait on you is not known';
const line = (name) => `.msg-list .mg-outline-line:has-text("${name}")`;

export async function waitsNotKnown({ browser, address, said, heardOf }) {
  for (const width of [1280, 400]) {
    const finger = width === 400;
    const own = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: finger, isMobile: finger });
    const app = await own.newPage();
    heardOf(app);
    const HOME = line('Almanac');
    const BACK = `${ROOM} .msg-back`;
    const toList = () => (finger ? app.tap(BACK) : Promise.resolve());
    const press = (selector) => (finger ? app.tap(selector) : app.click(selector));
    const until = (what, given) => app.waitForFunction(what, given, { timeout: 6000 }).then(() => true, () => false);
    const titled = (title) => until((title) => document.querySelector('.msg-room:not([hidden]) .msg-title')?.textContent === title, title);
    const look = () =>
      app.evaluate((said) => {
        const lines = [...document.querySelectorAll('.msg-list .mg-outline-line')];
        const of = (name) => lines.find((one) => one.querySelector('.mg-outline-name')?.textContent.startsWith(name));
        const home = of('Almanac');
        const inkOf = (one) => one && getComputedStyle(one).color;
        const back = document.querySelector('.msg-room:not([hidden]) .msg-back');
        const badge = document.querySelector('.msg-room:not([hidden]) .msg-way-waits');
        return {
          count: home.querySelector('.mg-outline-count')?.textContent ?? '',
          ink: inkOf(home.querySelector('.mg-outline-count')),
          channel: inkOf(of('plots')?.querySelector('.mg-outline-count')),
          times: home.textContent.split(said).length - 1,
          mark: document.querySelector('.msg-waits')?.textContent ?? '',
          back: back?.getAttribute('aria-label'),
          badge: badge?.textContent ?? '',
          badgeInk: inkOf(badge),
          badgeGround: badge && getComputedStyle(badge).backgroundColor,
        };
      }, SAID);
    /** Home's line in the list: its quiet count and its mark in the accent. */
    const lineSays = (count, mark) =>
      until(
        ({ count, mark }) => {
          const home = document.querySelector('.msg-list .mg-outline-line');
          return (home?.querySelector('.mg-outline-count')?.textContent ?? '') === count && (document.querySelector('.msg-waits')?.textContent ?? '') === mark;
        },
        { count, mark },
      );

    await app.goto(`${address}/examples/messaging/?now=2026-12-30%2010:00&nosky&untold`);
    await app.waitForSelector('[data-messaging="app"]');
    await titled('Almanac');
    await toList();
    await app.waitForSelector(HOME);
    const first = await look();
    said(first.count === '?' && first.mark === '' && first.ink === first.channel, `${width} px: not known, home has a “?” in the ink of a channel’s, and no mark in the accent (${first.count}, ${first.ink}, ${first.channel})`);
    said(first.times === 1, `${width} px: its words are read out once (${first.times})`);

    await press(line('plots'));
    await titled('#plots');
    const away = await look();
    if (finger) said(away.back === `Back to the list, ${SAID}` && away.badge === '?' && away.badgeInk === first.ink && away.badgeGround === 'rgba(0, 0, 0, 0)', `${width} px: in a channel the way back says so, with a faint “?” on no ground (${away.back}; ${away.badge}, ${away.badgeInk}, ${away.badgeGround})`);
    await toList();
    await press(HOME);
    said(await titled('Almanac'), `${width} px: a press on the line goes home`);
    await toList();
    await press(line('plots'));
    await titled('#plots');
    await toList();
    await app.focus('.msg-list [role="treeitem"][tabindex="0"]');
    await app.keyboard.press('Home');
    await app.keyboard.press('Enter');
    said(await titled('Almanac'), `${width} px: and so does Enter on it`);

    await toList();
    await press(line('plots'));
    await titled('#plots');
    await app.keyboard.press('Alt+u');
    said(await titled('Mina'), `${width} px: Alt+U goes to the conversation with something unread, not home`);

    // The app finds out meanwhile, read in a conversation: the way back and, out of sight on a phone, the list.
    const becomes = async (count, badge, quiet, mark) => {
      await app.evaluate((count) => window.moonglassDemo.waits(count), count);
      const way = await until((badge) => (document.querySelector('.msg-room:not([hidden]) .msg-way-waits')?.textContent ?? '') === badge, badge);
      return way && (await lineSays(quiet, mark));
    };
    const one = await becomes(1, '1', '', '1');
    const known = await look();
    said(one && known.back === 'Back to the list, 1 thing waits on you' && known.badgeGround !== 'rgba(0, 0, 0, 0)', `${width} px: then one thing waits, and the mark in the accent says it (${known.mark}, ${known.back})`);
    const none = await becomes(0, '', '', '');
    said(none && (await look()).back === 'Back to the list', `${width} px: then nothing waits, and nothing is said of it`);
    said(await becomes(null, '?', '?', ''), `${width} px: and then it is not known again`);
    await toList();
    await app.waitForSelector(HOME);
    if (process.argv.includes('--shots')) await app.screenshot({ path: `test/out/waits-list-${width}.png` });
    if (finger) {
      await press(line('plots'));
      await titled('#plots');
      if (process.argv.includes('--shots')) await app.screenshot({ path: `test/out/waits-back-${width}.png` });
    }
    await own.close();
  }
}
