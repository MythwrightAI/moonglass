// A message list (decision 0082), on the demo's Channel (Alt+Shift+M): opened at the first unread message with only the lines in sight
// drawn; messages carried on by their author drawn without a name, a line for each day and one before what is new;
// older messages fetched as the list nears its top, what was being read staying where it was; ↑ ↓ Home End from message
// to message; Enter opening a thread beside the list and Esc closing it; an action answered and one refused in a
// sentence; a message sent drawn faint until it is, one refused said under it, the list following at its foot; the app's
// initials and its part under a message's words, measured as it grows; a message revealed though older than what is
// had; a link in a message drawn as the app says, `@[words](address)` a card with the site's icon and the headline the app
// has for it. Its shots `message-list` and `message-unread` are held to baselines.
//
//   node test/messages.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { sentChecks } from './sent.mjs';
import { tallComeChecks } from './tallcome.mjs';
import { unreadChecks } from './unread.mjs';
import { olderMessageChecks } from './older.mjs';
import { pictureChecks } from './pictures.mjs';
import { followingChecks } from './following.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('messages', said);
const browser = await launch();

try {
  await unreadChecks(browser, address, said);
  await sentChecks(browser, address, said);
  await tallComeChecks(browser, address, said);
  await olderMessageChecks(browser, address, said);
  await followingChecks(browser, address, said);
  await pictureChecks(browser, address, said);
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+M');
  const list = '.mg-view:not([hidden]) .demo-channel > .mg-messages > .mg-messages-list';
  await page.waitForSelector(`${list} .mg-message`);
  await viewOpened(page);
  const jump = page.locator(`${list} .mg-messages-below button`);
  const opening = await page.locator(list).evaluate((box) => {
    const line = box.querySelector('.mg-messages-new');
    const next = line?.nextElementSibling;
    const button = box.querySelector('.mg-messages-below button');
    const foot = box.getBoundingClientRect().bottom;
    return line && button && next && {
      words: line.textContent, height: line.offsetHeight, size: getComputedStyle(line).fontSize,
      gap: foot - button.getBoundingClientRect().bottom, count: button.textContent,
      offset: next.getBoundingClientRect().top - box.getBoundingClientRect().top - Math.min(140, box.clientHeight / 4),
    };
  });
  said(opening?.words === '3 new messages' && opening.count === '2 unread further down' && opening.height === 34 &&
    opening.size === '12px' && Math.abs(opening.gap - 6) <= 1 && Math.abs(opening.offset) <= 1, `the first unread message opens under the count, with a floating way down ${JSON.stringify(opening)}`);
  if (opening) {
    await pictures.look(page, 'message-unread', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
    const channel = page.locator('.mg-view:not([hidden]) .demo-channel').first();
    const position = () => page.locator(list).evaluate((box) => box.scrollTop);
    const start = await position();
    await page.waitForSelector('.demo-channel[data-read="m1155"]', { timeout: 4500 });
    said(await position() === start && await page.locator(`${list} .mg-messages-new`).textContent() === opening.words, 'reading the first leaves its count and position unchanged');
    await jump.press('Enter');
    await page.waitForFunction(() => document.activeElement?.dataset.key === 'm1176');
    said(await jump.textContent() === '1 unread further down', 'Enter brings the next unread message and leaves one below');
    await jump.press('Enter');
    await page.waitForFunction(() => document.activeElement?.dataset.key === 'm1196');
    await jump.waitFor({ state: 'hidden' });
    await page.waitForSelector('.demo-channel[data-read~="m1196"]', { timeout: 4500 });
    said(await channel.getAttribute('data-read') === 'm1155 m1196', 'a short visit skips the middle message and the last is read once');
    await page.keyboard.press('End');
  }
  const atFoot = () => page.evaluate((list) => { const el = document.querySelector(list); return el.scrollTop + el.clientHeight >= el.scrollHeight - 2; }, list);
  await page.waitForFunction((list) => { const el = document.querySelector(list); return el.scrollTop + el.clientHeight >= el.scrollHeight - 2 && el.scrollHeight > el.clientHeight; }, list, { timeout: 5000 }).catch(() => {});

  // At the foot, the lines in sight drawn; carried on, days and the new line.
  const first = await page.evaluate((list) => {
    const el = document.querySelector(list);
    const lines = [...el.querySelectorAll('.mg-messages-line')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
    const gaps = lines.slice(1).map((one, at) => Math.round(parseFloat(one.style.top) - (parseFloat(lines[at].style.top) + lines[at].getBoundingClientRect().height)));
    const messages = lines.filter((one) => one.classList.contains('mg-message'));
    return {
      drawn: lines.length,
      gaps: [...new Set(gaps)],
      carried: messages.filter((one) => one.classList.contains('is-carried')).length,
      headed: messages.filter((one) => one.querySelector('.mg-message-name')).length,
      carriedHasName: messages.some((one) => one.classList.contains('is-carried') && one.querySelector('.mg-message-name')),
    };
  }, list);
  said((await atFoot()) && first.drawn < 40 && first.gaps.join() === '0' && first.carried > 0 && first.headed > 0 && !first.carriedHasName, `at its foot with ${first.drawn} lines drawn of 80 messages, one under another as tall as each measured; ${first.carried} carried on without a name, ${first.headed} with one`);
  // Its box shorter, as a composer growing under it makes it, then taller, then out of sight and back (moonglass-216): at the
  // foot it stays there, the last message whole in sight; read above, the line at the top stays.
  const sized = async (px) => {
    await page.evaluate(({ list, px }) => (document.querySelector(list).closest('.demo-channel').style.cssText = px === null ? '' : `box-sizing:border-box;height:${px}px;flex:none`), { list, px });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
    return page.evaluate((list) => {
      const el = document.querySelector(list);
      const box = el.getBoundingClientRect();
      const lines = [...el.querySelectorAll('.mg-message')].map((one) => ({ id: one.dataset.key, at: one.getBoundingClientRect() })).sort((a, b) => a.at.top - b.at.top);
      const top = lines.find((one) => one.at.top >= box.top - 0.5);
      return { tall: el.clientHeight, off: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop), last: lines.at(-1).id, whole: lines.at(-1).at.bottom <= box.bottom + 0.5, top: top && [top.id, Math.round(top.at.top - box.top)].join(' ') };
    }, list);
  };
  const full = await sized(null);
  const roomy = await page.evaluate((list) => document.querySelector(list).closest('.demo-channel').clientHeight, list);
  const shorter = await sized(roomy - 170);
  const shortest = await sized(roomy - 230);
  const taller = await sized(roomy - 40);
  said(full.tall - shorter.tall > 150 && [shorter, shortest, taller].every((one) => one.off <= 1 && one.whole && one.last === full.last), `at its foot, its box ${full.tall} px, then ${shorter.tall}, ${shortest.tall} and ${taller.tall}: the last message whole in sight each time (${[shorter, shortest, taller].map((one) => one.off).join(', ')} px off the foot)`);
  await sized(null);
  // A box under it written in, and measured as such a box is, by one line first and then as tall as its words: the kit's composer
  // as a letter is taken away, and an app's own box at each letter.
  const composer = page.locator('.mg-view:not([hidden]) .demo-channel-composer textarea').first();
  const stands = () => page.evaluate((list) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.querySelector(list); done(Math.round(el.scrollHeight - el.clientHeight - el.scrollTop)); })))), list);
  await composer.click();
  for (const line of ['One', 'two', 'three', 'four', 'five']) (await page.keyboard.type(line), await page.keyboard.press('Shift+Enter'));
  await page.keyboard.type('six');
  const offs = [await stands()];
  await page.keyboard.press('Backspace');
  offs.push(await stands());
  await page.evaluate((list) => {
    const own = Object.assign(document.createElement('textarea'), { id: 'own-box', rows: 1 });
    own.style.cssText = 'flex:none;resize:none;overflow:hidden;font:14px/20px sans-serif';
    own.addEventListener('input', () => ((own.style.height = 'auto'), (own.style.height = `${own.scrollHeight}px`)));
    document.querySelector(list).closest('.demo-channel').append(own);
  }, list);
  await page.locator('#own-box').click();
  for (const line of ['One', 'two', 'three', 'four', 'five']) (await page.keyboard.type(line), offs.push(await stands()), await page.keyboard.press('Enter'), offs.push(await stands()));
  await page.evaluate(() => document.querySelector('#own-box').remove());
  said(offs.every((one) => one <= 1), `at its foot as the box under it is written in, a letter taken away, and an app's own box (${offs.join(', ')} px off)`);
  await composer.fill('');
  await stands();
  await page.evaluate((list) => (document.querySelector(list).scrollTop -= 500), list);
  const above = await sized(null);
  const aboveShort = await sized(roomy - 170);
  await page.evaluate((list) => (document.querySelector(list).closest('.mg-view').style.display = 'none'), list);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate((list) => (document.querySelector(list).closest('.mg-view').style.display = ''), list);
  const aboveBack = await sized(roomy - 170);
  said(above.off > 300 && aboveShort.top === above.top && aboveBack.top === above.top, `read above, what is at the top stays there as the box is shorter and once it has been out of sight (${above.top}; ${aboveShort.top}; ${aboveBack.top})`);
  await sized(null);
  // Back to the foot for the new line.
  await page.evaluate((list) => { const el = document.querySelector(list); el.scrollTop = el.scrollHeight; }, list);
  // Older messages fetched near the top, what was being read staying where it was.
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const before = await page.evaluate((list) => document.querySelectorAll(`${list} .mg-message`).length, list);
  await page.evaluate((list) => (document.querySelector(list).scrollTop = 40), list);
  await frames();
  const read = await page.evaluate((list) => {
    const el = document.querySelector(list);
    const box = el.getBoundingClientRect();
    const one = [...el.querySelectorAll('.mg-message')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).find((each) => each.getBoundingClientRect().top >= box.top);
    return { id: one.dataset.key, y: one.getBoundingClientRect().top };
  }, list);
  await page.waitForFunction((list) => document.querySelector(list).scrollTop > 1000 && !document.querySelector(`${list} .mg-messages-older`), list, { timeout: 5000 }).catch(() => {});
  await frames();
  const kept = await page.evaluate(({ list, id }) => {
    const el = document.querySelector(list);
    const one = el.querySelector(`.mg-message[data-key="${id}"]`);
    return { y: one?.getBoundingClientRect().top ?? null, top: el.scrollTop };
  }, { list, id: read.id });
  said(kept.y !== null && Math.abs(kept.y - read.y) < 2 && kept.top > 1000, `older messages fetched near the top come above, what was being read (${read.id}) staying where it was (${kept.y === null ? 'gone' : (kept.y - read.y).toFixed(1)} px), ${before} drawn before`);

  // Further up, a line for each day: the top asked for five times, an older page coming each time with what is read
  // held, so that yesterday's first messages are had with older ones over them; then the list gone down through from
  // below where it asks for more.
  for (let round = 0; round < 5; round += 1) {
    await page.evaluate((list) => (document.querySelector(list).scrollTop = 0), list);
    await page.waitForFunction((list) => document.querySelector(list).scrollTop > 1000 && !document.querySelector(`${list} .mg-messages-older`), list, { timeout: 5000 }).catch(() => {});
    await frames();
  }
  const days = new Set();
  for (let at = 400, more = true; more; at += 300) {
    more = await page.evaluate(({ list, at }) => { const el = document.querySelector(list); el.scrollTop = at; return at < el.scrollHeight - el.clientHeight; }, { list, at });
    await frames();
    for (const one of await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-messages-day`)].map((each) => each.textContent), list)) days.add(one);
  }
  const lines = [...days];
  said(lines.includes('Yesterday') && lines.every((one) => /^(Today|Yesterday|[A-Z][a-z]+day \d+ [A-Z][a-z]+)$/.test(one)), `a line for each day (${lines.join(', ')})`);

  // The keys from message to message.
  await page.evaluate((list) => { const el = document.querySelector(list); el.scrollTop = el.scrollHeight; }, list);
  await page.waitForFunction(() => true);
  await page.locator(`${list} .mg-message[tabindex="0"]`).focus();
  const newest = await page.evaluate(() => document.activeElement?.dataset.key);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction((newest) => document.activeElement?.dataset.key && document.activeElement.dataset.key !== newest, newest, { timeout: 3000 }).catch(() => {});
  const up = await page.evaluate(() => document.activeElement?.dataset.key);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-message') && document.activeElement.dataset.key === [...document.querySelectorAll('.mg-view:not([hidden]) .demo-channel > .mg-messages .mg-message')].map((one) => one.dataset.key).sort()[0], null, { timeout: 3000 }).catch(() => {});
  const home = await page.evaluate((list) => {
    const el = document.querySelector(list);
    const one = document.activeElement;
    const box = one.getBoundingClientRect();
    const room = el.getBoundingClientRect();
    return { key: one.dataset.key, whole: box.top >= room.top - 1 && box.top < room.bottom };
  }, list);
  // Older ones come above it meanwhile: the keyboard is on it still.
  await page.waitForFunction((list) => !document.querySelector(`${list} .mg-messages-older`), list, { timeout: 5000 }).catch(() => {});
  await frames();
  const held = await page.evaluate(() => document.activeElement?.dataset.key);
  said(held === home.key, `older messages come above it, it keeps the keyboard (${held})`);
  await page.keyboard.press('End');
  await page.waitForFunction((newest) => document.activeElement?.dataset.key === newest, newest, { timeout: 3000 }).catch(() => {});
  const back = await page.evaluate(() => document.activeElement?.dataset.key);
  said(up && up < newest && home.key.startsWith('m') && home.key < up && home.whole && back === newest, `↑ ↑ from the newest (${newest} → ${up}), Home to the first had (${home.key}, in sight), End back to the newest`);

  // Enter opens a message's thread beside the list; Esc in it closes it.
  const withReplies = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-message`)].reverse().find((one) => one.querySelector('.mg-message-replies'))?.dataset.key, list);
  await page.locator(`${list} .mg-message[data-key="${withReplies}"]`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-messages-thread .mg-message', { timeout: 3000 }).catch(() => {});
  const thread = await page.evaluate((list) => ({
    shown: document.querySelectorAll('.mg-view:not([hidden]) .mg-messages-thread .mg-message').length,
    marked: document.querySelector(`${list} .mg-message.is-threaded`)?.dataset.key,
    // The thread writes its times as the app gives them, the list as the kit does (gap 83).
    theirs: document.querySelector('.mg-view:not([hidden]) .mg-messages-thread .mg-message-head .mg-message-quiet:last-child')?.textContent ?? '',
    read: document.querySelector('.mg-view:not([hidden]) .mg-messages-thread .mg-message')?.getAttribute('aria-label') ?? '',
    kits: document.querySelector(`${list} .mg-message:not(.is-carried) .mg-message-head .mg-message-quiet:last-child`)?.textContent ?? '',
    // How many replies follow the message, said across the list under it with a rule after the words (gap 191).
    after: (() => {
      const one = document.querySelector('.mg-view:not([hidden]) .mg-messages-thread .mg-message .mg-message-after');
      if (!one) return null;
      const s = getComputedStyle(one);
      const item = one.closest('.mg-message').getBoundingClientRect();
      const rule = getComputedStyle(one, '::after');
      return { text: one.textContent, size: s.fontSize, line: s.lineHeight, across: Math.abs(one.getBoundingClientRect().left - item.left - parseFloat(getComputedStyle(one.closest('.mg-message')).paddingLeft)) < 1, rule: rule.height };
    })(),
  }), list);
  await page.locator('.mg-view:not([hidden]) .mg-messages-thread .mg-message').first().focus();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mg-view:not([hidden]) .mg-messages-thread'), null, { timeout: 3000 }).catch(() => {});
  const closed = await page.evaluate(() => !document.querySelector('.mg-view:not([hidden]) .mg-messages-thread'));
  said(Boolean(withReplies) && thread.shown >= 2 && thread.marked === withReplies && closed, `Enter opens ${withReplies}'s thread beside the list (${thread.shown} messages, the message marked), Esc closes it`);
  const after = thread.after;
  said(after && /^\d+ repl(y|ies)$/.test(after.text) && after.size === '12px' && after.line === '17.4px' && after.across && after.rule === '1px', `under the message the thread is about, "${after?.text}" at ${after?.size} on ${after?.line} across the list with a rule after it`);
  const twelve = /^\d{1,2}:\d{2}\s(AM|PM) UTC$/;
  said(twelve.test(thread.theirs) && thread.read.endsWith(thread.theirs) && /^\d{2}:\d{2}$/.test(thread.kits), `a message's time in the app's words where it gives them (${thread.theirs}, read out too), the kit's where not (${thread.kits})`);

  // An action answered, and one refused in a sentence under the message.
  const other = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-message`)].reverse().find((one) => !one.querySelector('.mg-message-name')?.textContent.includes('You') && one.querySelector('.mg-message-name'))?.dataset.key, list);
  const target = page.locator(`${list} .mg-message[data-key="${other}"]`);
  await target.hover();
  await target.locator('.mg-message-actions button[aria-label="Remove"]').click();
  await page.waitForSelector(`${list} .mg-message[data-key="${other}"] .mg-message-refused`, { timeout: 3000 }).catch(() => {});
  const refusal = await page.evaluate(({ list, other }) => { const one = document.querySelector(`${list} .mg-message[data-key="${other}"] .mg-message-refused`); return one && { text: one.textContent, ink: getComputedStyle(one).color }; }, { list, other });
  const errorInk = await page.evaluate(() => { const probe = document.createElement('span'); probe.style.color = 'var(--mg-error)'; document.body.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; });
  await target.hover();
  await target.locator('.mg-message-actions button[aria-label="Pin"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(({ list, other }) => document.querySelector(`${list} .mg-message[data-key="${other}"] .mg-message-words`)?.textContent.startsWith('Pinned.'), { list, other }, { timeout: 3000 }).catch(() => {});
  const pinned = await page.evaluate(({ list, other }) => document.querySelector(`${list} .mg-message[data-key="${other}"] .mg-message-words`)?.textContent.startsWith('Pinned.'), { list, other });
  said(/Only whoever wrote/.test(refusal?.text ?? '') && refusal.ink === errorInk && pinned, `an action refused in a sentence under the message in the error ink (${refusal?.text}), another answered by the keys (pinned)`);

  // A message sent: faint until it is, the list following at its foot; one refused, said under it.
  await page.locator('.mg-view:not([hidden]) .demo-channel-composer [contenteditable], .mg-view:not([hidden]) .demo-channel-composer textarea').first().click();
  await page.keyboard.type('Booth 2 is back.');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} .mg-message.is-sending`, { timeout: 3000 }).catch(() => {});
  const sending = await page.evaluate((list) => { const one = document.querySelector(`${list} .mg-message.is-sending`); return one && { said: one.querySelector('.mg-message-quiet:last-child')?.textContent ?? one.textContent, faint: Number(getComputedStyle(one).opacity) < 1 }; }, list);
  await page.waitForFunction((list) => !document.querySelector(`${list} .mg-message.is-sending`), list, { timeout: 3000 }).catch(() => {});
  const followed = await atFoot();
  await page.keyboard.type('Please refuse this one.');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${list} .mg-message .mg-message-refused`, { timeout: 3000 }).catch(() => {});
  const refusedSent = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-message-refused`)].map((one) => one.textContent).find((one) => one.includes('refuse')), list);
  said(sending?.faint && /Sending/.test(sending.said) && followed && /refused this message/.test(refusedSent ?? ''), `a message sent is drawn faint saying Sending… until it is, the list following at its foot; one refused is said under it`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'message-list', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Read further up, a message written and sent by Enter is seen (moonglass-406).
  await page.locator('.mg-view:not([hidden]) .demo-channel-composer textarea').first().click();
  await page.evaluate((list) => (document.querySelector(list).scrollTop -= 600), list);
  await frames();
  const followedStill = await atFoot();
  await page.keyboard.type('Booth 2 is down again.');
  await page.keyboard.press('Enter');
  const mine = page.locator(`${list} .mg-message`).filter({ hasText: 'Booth 2 is down again.' });
  await page.waitForFunction((list) => !document.querySelector(`${list} .mg-message.is-sending`), list, { timeout: 3000 }).catch(() => {});
  await frames();
  said(!followedStill && (await atFoot()) && (await mine.count()) === 1, 'scrolled up 600 px, a message written and sent by Enter is seen at the foot');

  // The app's initials, and its part under a message's words measured with the line as it grows.
  await page.evaluate((list) => { const el = document.querySelector(list); el.scrollTop = el.scrollHeight; }, list);
  await frames();
  const letters = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-message .mg-avatar`)].map((one) => `${one.getAttribute('aria-label')}=${one.textContent}`), list);
  const asked = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-message`)].reverse().find((one) => one.querySelector('.demo-asked button') && one.getBoundingClientRect().top > document.querySelector(list).getBoundingClientRect().top)?.dataset.key, list);
  const grown = async () => page.evaluate(({ list, asked }) => {
    const one = document.querySelector(`${list} .mg-messages-line[data-key="${asked}"]`);
    const next = [...document.querySelectorAll(`${list} .mg-messages-line`)].filter((each) => parseFloat(each.style.top) > parseFloat(one.style.top)).sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[0];
    return { tall: one.getBoundingClientRect().height, gap: next ? Math.round(next.getBoundingClientRect().top - one.getBoundingClientRect().bottom) : 0 };
  }, { list, asked });
  const was = asked ? await grown() : null;
  if (asked) await page.locator(`${list} .mg-message[data-key="${asked}"] .demo-asked button`, { hasText: 'Approve' }).click();
  await page.waitForFunction(({ list, asked }) => document.querySelector(`${list} .mg-message[data-key="${asked}"] .demo-asked-said`), { list, asked }, { timeout: 3000 }).catch(() => {});
  await frames();
  await frames();
  const now = asked ? await grown() : null;
  const initialled = letters.length > 0 && letters.every((one) => { const [name, said] = one.split('='); const words = name.split('-'); return said === (words.length > 1 ? `${words[0][0]}${words[1][0]}` : name.slice(0, 2)).toUpperCase(); });
  said(initialled && asked && now.tall > was.tall + 2 && was.gap === 0 && now.gap === 0, `the app's initials on the avatars (${letters.slice(0, 2).join(', ')}); its part answered in place under ${asked}'s words grows the line ${was && Math.round(now.tall - was.tall)} px, the next line under it with no gap or overlap (${now?.gap} px)`);

  // A message revealed, fetched for though it is older than what is had: in sight with the keyboard.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type("Go to the channel's first message");
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === "Go to the channel's first message", null, { timeout: 5000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.dataset?.key === 'm0000', null, { timeout: 15000 }).catch(() => {});
  await frames();
  const reached = await page.evaluate((list) => {
    const el = document.querySelector(list);
    const one = document.activeElement;
    const box = one.getBoundingClientRect();
    const room = el.getBoundingClientRect();
    return { key: one.dataset?.key, inSight: box.top >= room.top - 1 && box.bottom <= room.bottom + 1, had: el.querySelectorAll('.mg-message').length };
  }, list);
  said(reached.key === 'm0000' && reached.inSight, `a message older than what was had revealed: older pages fetched until it came, then brought into sight with the keyboard (${reached.key ?? 'not reached'})`);

  // A link to the app's own address in a message is told to the app, which opens it in place: no reload (gap 94).
  await page.evaluate(() => (window.notReloaded = true));
  await page.evaluate((list) => { const el = document.querySelector(list); el.scrollTop = el.scrollHeight; }, list);
  await frames();
  await page.locator('.mg-view:not([hidden]) .demo-channel-composer [contenteditable], .mg-view:not([hidden]) .demo-channel-composer textarea').first().click();
  await page.keyboard.type('See [order 42](/orders/42) first.');
  await page.keyboard.press('Enter');
  const link = page.locator(`${list} .mg-message-words a[href="/orders/42"]`).last();
  await link.waitFor({ timeout: 3000 }).catch(() => {});
  await page.waitForFunction((list) => !document.querySelector(`${list} .mg-message.is-sending`), list, { timeout: 3000 }).catch(() => {});
  await link.click().catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('/orders/42')), null, { timeout: 3000 }).catch(() => {});
  const inPlace = await page.evaluate(() => ({ kept: window.notReloaded === true, path: location.pathname, toast: [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).find((one) => one.includes('/orders/42')) }));
  said(inPlace.kept && inPlace.path === '/' && Boolean(inPlace.toast), `a link to the app's own address in a message told to the app and opened in place, the page not reloaded (${inPlace.toast ?? 'not told'})`);

  // A link the app draws (gap 310): `@[words](address)` a card with the site's icon and the headline the app has, no `@` left;
  // a link it does not know drawn as Prose's own.
  await page.locator('.mg-view:not([hidden]) .demo-channel-composer [contenteditable], .mg-view:not([hidden]) .demo-channel-composer textarea').first().click();
  await page.keyboard.type("Read @[the report](https://example.com/line/week-50) and [the rota](https://example.com/rota).");
  await page.keyboard.press('Enter');
  const carded = page.locator(`${list} .mg-message`).filter({ hasText: 'Read' }).last();
  await carded.locator('.mg-mention-chip').waitFor({ timeout: 3000 }).catch(() => {});
  const card = await carded.evaluate((one) => ({
    words: one.querySelector('.mg-message-words')?.textContent,
    title: one.querySelector('.mg-mention-chip .mg-mention-title')?.textContent,
    icon: Boolean(one.querySelector('.mg-mention-chip .mg-mention-icon .demo-site-icon')),
    plain: one.querySelector('.mg-message-words a[href="https://example.com/rota"]')?.textContent,
  }));
  await carded.locator('.mg-mention-chip').click().catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('example.com/line/week-50')), null, { timeout: 3000 }).catch(() => {});
  const opened = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('example.com/line/week-50')));
  said(card.title === 'Line report, week 50' && card.icon && !card.words?.includes('@') && card.plain === 'the rota' && opened, `a link in a message drawn as the app says: a card with the site's icon and its headline (${card.title ?? 'none'}), no @ left, opened by a press; one it does not know Prose's own (${card.plain ?? 'none'})`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('messages'));
