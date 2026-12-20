// What was said on a card as Mythwright's card draws it (gap 167), on the demo's Reading in its grid iron look. The box to
// say something 64 px at 13 px with Public at its left and a plain Say at its right; each comment boxed 6 by 9 px in on
// the raised ground with the line's edge, a line at 11 px on 15.95 of its face (18 px), the name bold in the text's ink
// and "said · the time" faint, the words at 13 px on 18.85, its reactions under them, the box 76.8 px with a line of
// words and the + alone; a reply under it 12 px in by a 2 px rule, "replied"; Reply under each thread at 12 px in the
// dim ink, 24 px in, opening a box there by a press and by Enter, a reply sent into the thread; a mark "public" after a
// comment's time at 10 px within a line and who is here over the box (gap 233). As the classic client's picture (moonglass-210): the
// threads 30 px under the box, a face in the box's corner that opens the emoji, Say at half its strength until something is
// written, Reply underlined in the strong line. Its shot `card-comments`.
//
//   node test/cardcomments.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('cardcomments', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) .demo-reading-comments';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Reading');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-reply-body`);

  const read = await page.evaluate((part) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const inks = { faint: ink('--mg-faint'), dim: ink('--mg-dim'), text: ink('--mg-text'), raised: ink('--mg-raised-solid'), line: ink('--mg-line'), strong: ink('--mg-line-strong') };
    probe.remove();
    const root = document.querySelector(part);
    const box = root.querySelector('.mg-reply-box textarea');
    const say = root.querySelector('.mg-reply-box button[type="submit"]');
    const beside = root.querySelector('.mg-reply-box-beside');
    const first = root.querySelector('.mg-replies-tree > .mg-reply');
    const body = first.querySelector(':scope > .mg-reply-body');
    const b = getComputedStyle(body);
    const head = first.querySelector('.mg-reply-head');
    const h = getComputedStyle(head);
    const who = getComputedStyle(head.querySelector('.mg-reply-who'));
    const face = head.querySelector('.mg-avatar').getBoundingClientRect();
    const words = getComputedStyle(body.querySelector('.mg-reply-words p') ?? body.querySelector('.mg-reply-words'));
    const open = first.querySelector(':scope > .mg-reply-open');
    const o = getComputedStyle(open);
    const threads = [...root.querySelectorAll('.mg-replies-tree > .mg-reply')].map((one) => one.getBoundingClientRect());
    const second = root.querySelectorAll('.mg-replies-tree > .mg-reply')[1];
    const under = second.querySelector('.mg-replies-under');
    const u = getComputedStyle(under);
    const reply = under.querySelector('.mg-reply-body');
    return {
      inks,
      box: [box.getBoundingClientRect().height, getComputedStyle(box).fontSize],
      say: [say.textContent, say.classList.contains('primary'), say.getBoundingClientRect().right - box.getBoundingClientRect().right],
      beside: [beside?.textContent.trim(), beside ? beside.getBoundingClientRect().left - box.getBoundingClientRect().left : null],
      sayToThreads: threads[0].top - box.closest('.mg-reply-box').getBoundingClientRect().bottom,
      apart: threads[1].top - threads[0].bottom,
      body: [body.getBoundingClientRect().height, b.padding, b.backgroundColor, b.borderTopColor, b.borderTopWidth],
      head: [h.fontSize, h.lineHeight, h.color, head.textContent],
      who: [who.color, who.fontWeight],
      face: [face.width, face.height],
      words: [words.fontSize, words.lineHeight],
      open: [open.textContent, o.fontSize, o.color, open.getBoundingClientRect().left - body.getBoundingClientRect().left, open.getBoundingClientRect().top - body.getBoundingClientRect().bottom],
      under: [u.marginLeft, u.paddingLeft, u.borderLeftWidth, u.borderLeftColor, reply.querySelector('.mg-reply-head').textContent],
      reactions: [body.querySelectorAll('.mg-reaction').length, body.querySelectorAll('.mg-reaction-add').length, second.querySelector(':scope > .mg-reply-body').querySelectorAll('.mg-reaction').length],
    };
  }, part);
  const { inks } = read;
  said(near(read.box[0], 64) && read.box[1] === '13px', `the box to say something ${read.box[0]} px at ${read.box[1]}`);
  said(read.say[0] === 'Say' && !read.say[1] && near(read.say[2], 0, 1), `Say a plain button at the box's right (${read.say[0]})`);
  said(read.beside[0] === 'Public' && near(read.beside[1], 0, 1), `Public at the box's left`);
  said(near(read.sayToThreads, 30) && near(read.apart, 12), `the threads ${read.sayToThreads} px under the box and ${read.apart} apart`);
  said(near(read.body[0], 76.8, 1) && read.body[1] === '6px 9px' && read.body[2] === inks.raised && read.body[3] === inks.line && read.body[4] === '1px', `a comment boxed ${read.body[0]} px, ${read.body[1]} in, on the raised ground with the line's edge`);
  said(read.head[0] === '11px' && read.head[1] === '15.95px' && read.head[2] === inks.faint && /^\S.* said · Dec 12, 04:34$/.test(read.head[3].trim()), `its line at ${read.head[0]} on ${read.head[1]} in the faint ink: "${read.head[3].trim()}"`);
  said(read.who[0] === inks.text && read.who[1] === '600', `the sayer's name bold in the text's ink`);
  said(near(read.face[0], 18) && near(read.face[1], 18), `the face ${read.face[0]} by ${read.face[1]} px`);
  said(read.words[0] === '13px' && read.words[1] === '18.85px', `its words at ${read.words[0]} on ${read.words[1]}`);
  said(read.open[0] === 'Reply' && read.open[1] === '12px' && read.open[2] === inks.dim && near(read.open[3], 24) && near(read.open[4], 4), `Reply under the thread at ${read.open[1]} in the dim ink, ${read.open[3]} px in and ${read.open[4]} under`);
  said(read.under[0] === '12px' && read.under[1] === '10px' && read.under[2] === '2px' && read.under[3] === inks.strong && /replied ·/.test(read.under[4]), `a reply ${read.under[0]} in by a ${read.under[2]} rule, "replied"`);
  // Gap 233: a mark after a comment's time, and who is here over the box.
  const marked = await page.evaluate((part) => {
    const mark = document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-body .mg-reply-mark`);
    const time = mark?.parentElement.querySelector('.mg-reply-time');
    const m = mark ? getComputedStyle(mark) : null;
    const above = document.querySelector(`${part} .mg-replies-above`);
    const box = document.querySelector(`${part} .mg-reply-box`);
    return {
      mark: mark ? [mark.textContent, m.fontSize, m.borderTopWidth, m.color, mark.getBoundingClientRect().left - time.getBoundingClientRect().right, mark.dataset.tip ?? ''] : null,
      first: Boolean(document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(1) > .mg-reply-body .mg-reply-mark`)),
      above: above ? [above.querySelector('button > span:last-child')?.textContent, above.querySelectorAll('.mg-avatar').length, above.getBoundingClientRect().bottom <= box.getBoundingClientRect().top] : null,
    };
  }, part);
  said(marked.mark?.[0] === 'public' && marked.mark[1] === '10px' && marked.mark[2] === '1px' && marked.mark[3] === inks.dim && near(marked.mark[4], 6, 1) && marked.mark[5].startsWith('Marked public') && !marked.first, `a mark "${marked.mark?.[0]}" ${marked.mark?.[4]} px after one comment's time, at ${marked.mark?.[1]} in the dim ink within a line, what it means in its tip`);
  said(marked.above?.[0] === '3 members are here' && marked.above[1] === 3 && marked.above[2], `who is here over the box: ${marked.above?.[1]} faces and "${marked.above?.[0]}"`);
  said(read.reactions.join(' ') === '0 1 1', `a comment's reactions in its box: + alone where there are none, a chip where there is one`);

  // moonglass-210: the face in the box's corner, and Say until there is something to say.
  const post = `${part} > .mg-replies > .mg-reply-box`;
  const quiet = await page.evaluate((post) => {
    const area = document.querySelector(`${post} textarea`);
    const face = document.querySelector(`${post} .mg-reply-face`);
    const [a, f] = [area.getBoundingClientRect(), face.getBoundingClientRect()];
    const open = document.querySelector('.demo-reading-comments .mg-reply-open');
    return { right: a.right - (f.left + f.width / 2), bottom: a.bottom - (f.top + f.height / 2), room: getComputedStyle(area).paddingRight, say: getComputedStyle(document.querySelector(`${post} button[type="submit"]`)).opacity, corner: document.elementFromPoint(a.right - 4, a.bottom - 4) === area, line: getComputedStyle(open).textDecorationLine };
  }, post);
  said(near(quiet.right, 14, 1) && near(quiet.bottom, 14, 1) && quiet.room === '30px' && quiet.corner, `a face ${quiet.right} px from the box's right and ${quiet.bottom} from its foot, the words ${quiet.room} clear of it and the corner still the box's`);
  said(quiet.say === '0.5' && quiet.line === 'underline', `Say at ${quiet.say} of its strength with nothing written; Reply ${quiet.line}d`);

  const box = await page.locator(part).boundingBox();
  await page.mouse.move(10, 990);
  // The view's first button is given the keyboard as it opens; the shot is of the comments at rest.
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'card-comments', { clip: { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 } });

  // The face opens the emoji, one goes into the words, and Say is whole; by the keys the words are sent.
  await page.click(`${post} .mg-reply-face`);
  await page.waitForSelector('.mg-emoji-pop .mg-emoji-picker');
  await page.keyboard.type('rocket');
  await page.waitForFunction(() => document.querySelector('.mg-emoji-pop .mg-emoji-find')?.value === 'rocket');
  await page.keyboard.press('Enter');
  await page.waitForFunction((post) => document.querySelector(`${post} textarea`).value.includes('🚀'), post, { timeout: 3000 }).catch(() => {});
  // Its strength eases to whole, so it is read once it is there.
  await page.waitForFunction((post) => getComputedStyle(document.querySelector(`${post} button[type="submit"]`)).opacity === '1', post, { timeout: 3000 }).catch(() => {});
  const written = await page.evaluate((post) => [document.querySelector(`${post} textarea`).value, getComputedStyle(document.querySelector(`${post} button[type="submit"]`)).opacity], post);
  said(written[0].includes('🚀') && written[1] === '1', `the face puts an emoji in (${written[0].trim()}), and Say is whole (${written[1]})`);
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction((post) => document.querySelector(`${post} textarea`).value === '', post, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-replies-tree > .mg-reply`).last().textContent()).includes('🚀'), 'Ctrl+Enter says it');

  // Reply by a press: a box under the thread, written and sent into it.
  await page.click(`${part} .mg-replies-tree > .mg-reply:first-child > .mg-reply-open`);
  await page.waitForFunction((part) => document.activeElement === document.querySelector(`${part} .mg-replies-tree > .mg-reply:first-child > .mg-reply-box textarea`), part, { timeout: 3000 }).catch(() => {});
  const boxed = await page.evaluate((part) => {
    const at = document.querySelector(`${part} .mg-replies-tree > .mg-reply:first-child > .mg-reply-box`);
    const body = document.querySelector(`${part} .mg-replies-tree > .mg-reply:first-child > .mg-reply-body`);
    return at && { left: at.getBoundingClientRect().left - body.getBoundingClientRect().left, focused: document.activeElement === at.querySelector('textarea') };
  }, part);
  said(boxed && near(boxed.left, 24) && boxed.focused, `Reply opens a box under the thread, 24 px in, with the keyboard`);
  await page.keyboard.type('Measured at the lip.');
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction((part) => [...document.querySelectorAll(`${part} .mg-replies-tree > .mg-reply:first-child .mg-replies-under .mg-reply-words`)].some((one) => one.textContent.includes('Measured at the lip.')), part, { timeout: 3000 }).catch(() => {});
  const sent = await page.evaluate((part) => [...document.querySelectorAll(`${part} .mg-replies-tree > .mg-reply:first-child .mg-replies-under .mg-reply-words`)].some((one) => one.textContent.includes('Measured at the lip.')) && Boolean(document.querySelector(`${part} .mg-replies-tree > .mg-reply:first-child > .mg-reply-open`)), part);
  said(sent, 'a reply sent lands in the thread, Reply under it again');

  // By the keys: on a reply, Enter opens its thread's box; Esc gives the keyboard back to the comment.
  await page.focus(`${part} .mg-replies-tree > .mg-reply:nth-child(2) .mg-replies-under .mg-reply-body`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-box textarea`, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-box`).count()) === 1, 'Enter on a reply opens a box under its thread');
  await page.waitForFunction((part) => document.activeElement === document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-box textarea`), part, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForFunction((part) => document.activeElement === document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-body`), part, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((part) => !document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-box`) && document.activeElement === document.querySelector(`${part} .mg-replies-tree > .mg-reply:nth-child(2) > .mg-reply-body`), part), 'Esc puts the box away, the keyboard on the comment');

  // Said on the card itself, from the box at the head.
  const threads = await page.locator(`${part} .mg-replies-tree > .mg-reply`).count();
  await page.fill(`${part} > .mg-replies > .mg-reply-box textarea`, 'A word on the arch.');
  await page.click(`${part} > .mg-replies > .mg-reply-box button[type="submit"]`);
  await page.waitForFunction(([part, threads]) => document.querySelectorAll(`${part} .mg-replies-tree > .mg-reply`).length === threads + 1, [part, threads], { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-replies-tree > .mg-reply`).count()) === threads + 1 && (await page.locator(`${part} .mg-replies-tree > .mg-reply`).last().textContent()).includes('A word on the arch.'), 'Say puts a comment of its own on the card');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('cardcomments'));
