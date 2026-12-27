// Replies drawn as a tree (gap 106), on the demo's Discussion (from the palette): measured against Mythwright's page
// discussion (a step in of 27 px with a line at its left, replies 10 px apart, the head at 13 px, the time at 12, the
// words at 14 on a line of 21, Reply 24 px tall, the labels at 11.5 px), what answered the page over the replies and
// marked where it stands, a chain of seven folded past its third reply saying how many are under the fold, ↑ ↓ → ← Home
// End along the replies with → opening a fold, Enter opening a box under a reply, a reply refused in a sentence with its
// words kept, one said landing under the one it answers and the keys back on it, Esc out of a box, no reply deeper than
// eight, another marked as the answer, and one said on the page itself. Its shots `reply-tree` and `reply-box` are held to baselines.
//
//   node test/discussion.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('discussion', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-discussion';
const tree = `${view} .mg-replies`;
const reply = (seq) => `${tree} [data-reply="${seq}"]`;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: discussion');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${reply(1)}`);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const focused = () => page.evaluate(() => document.activeElement?.closest('[data-reply]')?.dataset.reply ?? null);
  const drawn = () => page.evaluate((tree) => [...document.querySelectorAll(`${tree} [data-reply]`)].map((one) => one.dataset.reply), tree);

  // Laid out as Mythwright's.
  const laid = await page.evaluate((tree) => {
    const body = (seq) => document.querySelector(`${tree} [data-reply="${seq}"] > .mg-reply-body`);
    const style = (element) => getComputedStyle(element);
    const under = document.querySelector(`${tree} [data-reply="1"] > .mg-replies-under`);
    const one = body(1);
    return {
      step: Math.round(body(2).getBoundingClientRect().left - one.getBoundingClientRect().left),
      line: `${style(under).borderLeftWidth} ${style(under).borderLeftStyle}`,
      apart: style(document.querySelector(`${tree} [data-reply="9"]`)).marginTop,
      head: style(one.querySelector('.mg-reply-head')).fontSize,
      time: style(one.querySelector('.mg-reply-time')).fontSize,
      words: `${style(one.querySelector('.mg-reply-words')).fontSize}/${style(one.querySelector('.mg-reply-words')).lineHeight}`,
      act: Math.round(one.querySelector('.mg-reply-act').getBoundingClientRect().height),
      acts: [...one.querySelectorAll('.mg-reply-act')].map((act) => act.textContent).join(','),
      label: style(document.querySelector(`${tree} .mg-replies-count`)).fontSize,
      count: document.querySelector(`${tree} .mg-replies-count`).textContent,
      gone: document.querySelector(`${tree} [data-reply="11"] .mg-reply-gone`)?.textContent,
    };
  }, tree);
  said(laid.step === 27 && laid.line === '1px solid' && laid.apart === '10px' && laid.head === '13px' && laid.time === '12px' && laid.words === '14px/21px' && laid.act === 24 && laid.acts === 'Reply,Mark as the answer' && laid.label === '11.5px' && laid.count === '10 replies' && laid.gone === 'Deleted.', `laid out as Mythwright's: a step in of ${laid.step} px with a ${laid.line} line, ${laid.apart} apart, the head ${laid.head}, the time ${laid.time}, the words ${laid.words}, ${laid.acts} ${laid.act} px tall, ${laid.count} at ${laid.label}, one taken away said so`);

  // moonglass-210: a face first on the line of what may be done, an emoji put on by it, and whose clock a time is on.
  const faced = await page.evaluate((at) => {
    const acts = document.querySelector(`${at} > .mg-reply-body > .mg-reply-acts`);
    const face = acts.querySelector('.mg-reaction-add').getBoundingClientRect();
    const act = acts.querySelector('[data-act="reply"]').getBoundingClientRect();
    return { left: face.left + face.width / 2 - acts.getBoundingClientRect().left, level: face.top + face.height / 2 - (act.top + act.height / 2), words: act.left + 8 - acts.getBoundingClientRect().left, time: document.querySelector(`${at} .mg-reply-time`).textContent };
  }, reply(1));
  said(Math.abs(faced.left - 13) <= 1 && Math.abs(faced.level) <= 1 && Math.abs(faced.words - 36) <= 1, `a face first beside Reply, its middle ${faced.left} px in, Reply's words ${faced.words}`);
  said(/^\d+:\d\d [AP]M UTC$/.test(faced.time), `a reply's time says whose clock it is on (${faced.time})`);

  // What answered the page, over the replies and where it stands.
  const answer = await page.evaluate((tree) => ({
    head: document.querySelector(`${tree} .mg-replies-answer .mg-replies-label`)?.textContent,
    first: document.querySelector(`${tree} > *`)?.classList.contains('mg-replies-answer'),
    marked: [...document.querySelectorAll(`${tree} [data-answer]`)].map((one) => one.dataset.reply).join(),
    said: document.querySelector(`${tree} [data-reply="9"] .mg-reply-answered`)?.textContent,
    act: document.querySelector(`${tree} [data-reply="9"] [data-act="mark"]`)?.textContent,
  }), tree);
  said(answer.head === 'Answered by Planner' && answer.first && answer.marked === '9' && answer.said === 'answered it' && answer.act === 'Not the answer', `what answered the page drawn first (${answer.head}), the reply marked "${answer.said}" where it stands, its button ${answer.act}`);

  // A chain of seven, folded past its third reply.
  const fold = await page.evaluate((tree) => ({ more: document.querySelector(`${tree} [data-reply="3"] > .mg-reply-more`)?.textContent, folded: document.querySelector(`${tree} [data-reply="3"]`).dataset.folded }), tree);
  const before = await drawn();
  said(fold.more === '4 more replies' && fold.folded === 'true' && before.join() === '1,2,3,8,9,10,11', `a chain of seven folded past its third reply ("${fold.more}"), the rest drawn (${before.join(', ')})`);

  // The tree in sight, from its first reply, and nothing has the keys or is pointed at as it is taken.
  await page.evaluate((view) => {
    const room = document.querySelector(view);
    const first = room.querySelector('.mg-replies-tree');
    room.scrollTop += first.getBoundingClientRect().top - room.getBoundingClientRect().top - 12;
  }, view);
  // The view opened gives its first stop the keyboard a frame later: let go of after that.
  await frame();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1300, 850);
  await page.waitForFunction(() => !document.querySelector('.mg-tip'), null, { timeout: 3000 }).catch(() => {});
  await frame();
  await pictures.look(page, 'reply-tree', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The keys along the replies; → opens a fold.
  await page.focus(`${reply(1)} > .mg-reply-body`);
  const walk = [];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'ArrowUp']) {
    await page.keyboard.press(key);
    await frame();
    walk.push(await focused());
  }
  const unfolded = await drawn();
  said(walk.join() === '2,3,4,3,11,1,1' && unfolded.join() === '1,2,3,4,5,6,7,8,9,10,11', `↓ ↓ → ← End Home ↑ along the replies (${walk.join(', ')}), → opening the fold (${unfolded.join(', ')})`);

  // Enter opens a box under a reply; a refusal keeps the words; one said lands under it and the keys come back.
  await page.focus(`${reply(3)} > .mg-reply-body`);
  await page.keyboard.press('Enter');
  const box = `${reply(3)} > .mg-reply-body .mg-reply-box textarea`;
  const inBox = await page.waitForFunction((box) => document.activeElement === document.querySelector(box), box, { timeout: 3000 }).then(() => true, () => false);
  const names = async (selector) => {
    await page.fill(selector, '@a');
    const linked = await page.locator(selector).evaluate((area) => {
      const list = document.getElementById(area.getAttribute('aria-controls'));
      const active = document.getElementById(area.getAttribute('aria-activedescendant'));
      return list?.contains(active) && active?.textContent === 'Ana';
    });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    said(linked && (await page.inputValue(selector)) === '@Andre ', 'the box names its list and active offer, Down and Tab take the next name');
    await page.fill(selector, '');
  };
  await names(box);
  await page.fill(box, '@a');
  await page.keyboard.press('Escape');
  said(await page.locator(box).isVisible() && !(await page.getAttribute(box, 'aria-controls')), 'one Escape closes the offers and leaves the reply open');
  await page.fill(box, '');
  await page.keyboard.type('See https://example.test');
  await page.keyboard.press('Control+Enter');
  const refused = await page.waitForSelector(`${reply(3)} .mg-reply-refused`, { timeout: 3000 }).then((one) => one.textContent(), () => null);
  const kept = await page.inputValue(box);
  const ink = await page.evaluate((tree) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    document.body.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(document.querySelector(`${tree} .mg-reply-refused`)).color === error;
  }, tree);
  await page.fill(box, 'Every four days, then.');
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${reply(3)} > .mg-replies-under > [data-reply="12"]`, { timeout: 3000 });
  const landed = await page.evaluate((tree) => ({ depth: document.querySelector(`${tree} [data-reply="12"]`).dataset.depth, box: !!document.querySelector(`${tree} .mg-reply-body .mg-reply-box`) }), tree);
  await page.waitForFunction(() => document.activeElement?.closest('[data-reply]')?.dataset.reply === '3', null, { timeout: 3000 }).catch(() => {});
  const back = await focused();
  said(inBox && refused?.startsWith('Addresses are held for review') && kept === 'See https://example.test' && ink && landed.depth === '4' && !landed.box && back === '3', `Enter opens a box with the keys in it; refused in a sentence in the error ink with the words kept (${refused}); one said lands under it at depth ${landed.depth}, the box gone and the keys back on it (${back})`);

  // Esc out of a box opened by its button.
  await page.click(`${reply(2)} > .mg-reply-body [data-act="reply"]`);
  await page.waitForSelector(`${reply(2)} > .mg-reply-body .mg-reply-box textarea`);
  await page.waitForFunction((box) => document.activeElement === document.querySelector(box), `${reply(2)} > .mg-reply-body .mg-reply-box textarea`, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await frame();
  const escaped = { box: await page.$(`${reply(2)} > .mg-reply-body .mg-reply-box`), at: await focused() };
  said(!escaped.box && escaped.at === '2', `Esc lets a box be and gives the keys back to its reply (${escaped.at})`);

  // No deeper than eight: an answer to the seventh is the eighth, and one to that stands beside it.
  const sayUnder = async (seq, words) => {
    await page.focus(`${reply(seq)} > .mg-reply-body`);
    await page.keyboard.press('r');
    const at = `${reply(seq)} > .mg-reply-body .mg-reply-box textarea`;
    await page.waitForSelector(at);
    await page.fill(at, words);
    await page.keyboard.press('Control+Enter');
    await page.waitForFunction((at) => !document.querySelector(at), at, { timeout: 3000 });
  };
  await sayUnder(7, 'The eighth.');
  await sayUnder(13, 'Beside the eighth.');
  const deep = await page.evaluate((tree) => ({ eighth: document.querySelector(`${tree} [data-reply="13"]`)?.dataset.depth, beside: document.querySelector(`${tree} [data-reply="14"]`)?.dataset.depth, parent: document.querySelector(`${tree} [data-reply="14"]`)?.parentElement.closest('[data-reply]')?.dataset.reply }), tree);
  said(deep.eighth === '8' && deep.beside === '8' && deep.parent === '7', `no reply deeper than eight: the eighth at ${deep.eighth}, one answering it beside it at ${deep.beside}, under ${deep.parent}`);

  // Another marked as the answer; one said on the page itself.
  await page.click(`${reply(8)} > .mg-reply-body [data-act="mark"]`);
  await page.waitForSelector(`${reply(8)}[data-answer]`);
  const marked = await page.evaluate((tree) => ({ head: document.querySelector(`${tree} .mg-replies-answer .mg-replies-label`)?.textContent, nine: document.querySelector(`${tree} [data-reply="9"] [data-act="mark"]`)?.textContent }), tree);
  await page.fill(`${tree} > .mg-reply-box textarea`, 'Thank you all.');
  await page.click(`${tree} > .mg-reply-box button[type="submit"]`);
  await page.waitForSelector(`${tree} > .mg-replies-tree > [data-reply="15"]`, { timeout: 3000 });
  const count = await page.textContent(`${tree} .mg-replies-count`);
  said(marked.head === 'Answered by Mo' && marked.nine === 'Mark as the answer' && count === '14 replies', `another marked as the answer (${marked.head}, the last one's button back to "${marked.nine}"); one said on the page itself, at the top (${count})`);

  // Emoji and a file in the box on the page (moonglass-198): `:` and a name offered, Enter taking one; the picker by its
  // button, a name and Enter; a file chosen written in as the app says; one too big refused in a sentence, the words kept.
  const postBox = `${tree} > .mg-reply-box`;
  const postArea = `${postBox} textarea`;
  await names(postArea);
  await page.fill(postArea, '');
  await page.focus(postArea);
  await page.keyboard.type('Looks good :thumbs');
  const offered = await page.waitForSelector(`${postBox} [role="listbox"][aria-label="Emoji"] [role="option"]`, { timeout: 3000 }).then(() => page.evaluate((postBox) => [...document.querySelectorAll(`${postBox} [role="option"]`)].map((one) => one.textContent).slice(0, 2), postBox), () => []);
  const pointedAt = await page.getAttribute(postArea, 'aria-activedescendant');
  await page.keyboard.press('Enter');
  const taken = await page.inputValue(postArea);
  said(offered.some((one) => one.includes(':thumbs_up:')) && pointedAt && taken === 'Looks good 👍 ' && (await page.locator(`${postBox} [role="listbox"]`).count()) === 0, `: and a name offer emoji (${offered.join(' ')}), Enter puts the first in its place (${taken})`);
  await page.click(`${postBox} [data-tool="emoji"]`);
  await page.waitForSelector('.mg-emoji-pop .mg-emoji-picker', { timeout: 3000 });
  await page.keyboard.type('rocket');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-emoji-pop .mg-emoji-picker', { state: 'detached', timeout: 3000 }).catch(() => {});
  const picked = await page.inputValue(postArea);
  said(picked === 'Looks good 👍 🚀 ', `the emoji button opens the picker, and one found by name goes where the caret was (${picked})`);
  await page.setInputFiles(`${postBox} input[type="file"]`, { name: 'weld.png', mimeType: 'image/png', buffer: Buffer.from('a picture') });
  await page.waitForFunction((postArea) => document.querySelector(postArea).value.includes('attachment:'), postArea, { timeout: 3000 }).catch(() => {});
  const written = await page.inputValue(postArea);
  await page.setInputFiles(`${postBox} input[type="file"]`, { name: 'booth.mov', mimeType: 'video/quicktime', buffer: Buffer.alloc(6 * 1024 * 1024) });
  const refusal = await page.waitForSelector(`${postBox} .mg-reply-refused`, { timeout: 3000 }).then((one) => one.textContent(), () => null);
  said(written === 'Looks good 👍 🚀 attachment:1 ' && refusal === 'booth.mov is over 5 MB, which this page does not keep: share a link to it.' && (await page.inputValue(postArea)) === written, `a file chosen is written in as the app says (${written}); one too big refused in its sentence, the words kept`);

  const tools = await page.locator(postBox).boundingBox();
  await page.mouse.move(2, 2);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'reply-box', { clip: { x: Math.floor(tools.x) - 8, y: Math.floor(tools.y) - 8, width: Math.ceil(tools.width) + 16, height: Math.ceil(tools.height) + 16 } });

  // In the middle of what is written, and letters typed the moment the picker is asked for: they are the picker's.
  await page.fill(postArea, 'Looks right');
  await page.focus(postArea);
  await page.keyboard.press('End');
  for (let k = 0; k < 5; k += 1) await page.keyboard.press('ArrowLeft');
  await page.click(`${postBox} [data-tool="emoji"]`);
  await page.keyboard.type('rocket');
  await page.waitForFunction(() => document.querySelector('.mg-emoji-pop .mg-emoji-find')?.value === 'rocket', null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-emoji-pop .mg-emoji-picker', { state: 'detached', timeout: 3000 }).catch(() => {});
  await page.keyboard.type('so ');
  const within = await page.inputValue(postArea);
  said(within === 'Looks 🚀 so right', `an emoji chosen goes where the caret was in the middle of the words, none of its name typed into them, and the next words go after it (${within})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('discussion'));
