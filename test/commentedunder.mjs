// Comments under the words they are about (decision 0234), on the demo's Spec, under in grid iron, 400 px wide: a folded
// line per thread under its block or list item, what it says seen and heard, opened and folded by the pointer, the keys and
// a finger with nothing above moving, a new one under its words, one arriving further up, the page written again with an
// answer half written, one on words since changed and a resolved one; a page with no comments as `Prose` alone draws it;
// the shot `commented-under`.
//
//   node test/commentedunder.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('commentedunder', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-spec-under';
const lineOf = (id) => `${view} [data-under="${id}"] > .mg-commented-folded`;
const reply = (id) => `${view} [data-under="${id}"] textarea`;

async function open(options) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark', ...options });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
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
  await palette('Open view: Spec, under');
  await viewOpened(page);
  await page.waitForSelector(lineOf('u9'));
  await page.evaluate(() => document.activeElement?.blur());
  return page;
}

const till = (page, what, given) => page.waitForFunction(what, given, { timeout: 5000 }).then(() => true, () => false);
const topOf = (page, selector) => page.$eval(selector, (one) => one.getBoundingClientRect().top);
const settled = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
const focused = (page, selector) => till(page, (selector) => document.activeElement === document.querySelector(selector), selector);

try {
  const page = await open({ reducedMotion: 'reduce' });

  // ---- Where each stands ----
  const stand = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const under = (id) => root.querySelector(`[data-under="${id}"]`);
    const place = (id) => under(id)?.closest('.mg-prose-place');
    const before = (id) => place(id)?.previousElementSibling;
    return {
      paragraph: before('u1')?.tagName === 'P' && place('u1') === place('u2') && under('u1').nextElementSibling === under('u2'),
      item: place('u3')?.parentElement.tagName === 'LI' && place('u3').parentElement.querySelector('ul') !== null,
      nested: place('u4')?.parentElement.parentElement.parentElement.tagName === 'LI' && place('u4') === place('u5'),
      table: before('u6')?.classList.contains('mg-prose-table'),
      code: before('u7')?.classList.contains('mg-prose-code'),
      quote: before('u8')?.tagName === 'BLOCKQUOTE',
      note: Boolean(place('u9')?.closest('.mg-prose-footnotes li')),
      gone: Boolean(under('g1')?.closest('.mg-commented-gone')),
      resolved: !under('r1'),
      empty: [...root.querySelectorAll('.mg-prose-place:empty')].every((one) => one.getBoundingClientRect().height === 0),
    };
  }, view);
  said(Object.values(stand).every(Boolean), `each thread stands under its block or item, two on one in the words’ order, the lost one at the end (${Object.entries(stand).filter(([, is]) => !is).map(([name]) => name).join(', ') || 'all'})`);

  // ---- What a folded line says ----
  const lines = await page.$$eval(`${view} .mg-commented-folded`, (all) => all.map((line) => {
    const count = line.querySelector('.mg-commented-count');
    const quote = line.querySelector('q');
    return { id: line.parentElement.dataset.under, heard: line.getAttribute('aria-label'), seen: count.innerText.trim(), tall: line.getBoundingClientRect().height, whole: count.getBoundingClientRect().right <= line.getBoundingClientRect().right + 0.5, room: quote.clientWidth, needs: quote.scrollWidth, size: getComputedStyle(line).fontSize, copied: getComputedStyle(line).userSelect, shape: `${line.tagName} ${line.getAttribute('aria-expanded')}` };
  }));
  const by = Object.fromEntries(lines.map((one) => [one.id, one]));
  said(by.u1.seen === '2 comments, the last by Lin' &&by.u2.seen === '1 comment by Sam' && by.u3.seen === '1 comment by you', `seen: "${by.u1.seen}", "${by.u2.seen}", "${by.u3.seen}"`);
  said(by.u1.heard === '“a bare shell”: 2 comments, the last by Lin' &&by.u4.heard === '“goes back to the queue”: 1 comment by Konstantina Papadimitriou-Vasquez', `heard whole: ${by.u1.heard} / ${by.u4.heard}`);
  said(by.u4.seen === '1 comment' && by.u5.heard.startsWith('“back to the queue”'), `in a list in a list a long name goes and the count stays ("${by.u4.seen}")`);
  said(lines.every((one) => one.whole && one.tall >= 28 && one.tall < 32 && one.size === '13px' && one.copied === 'none' && one.shape === 'BUTTON false' && (one.room >= one.needs || one.room >= 70)), `every count is whole, every quote has room, each a button 28 px tall at 13 px that is not copied (${lines.map((one) => Math.round(one.room)).join(' ')})`);

  await page.mouse.move(1390, 890);
  await page.click(lineOf('u1'));
  await page.waitForSelector(reply('u1'));
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1390, 890);
  const b = await page.locator(view).boundingBox();
  await pictures.look(page, 'commented-under', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.width), height: Math.min(640,Math.ceil(b.height)) } });
  said((await page.$eval(`${view} [data-under="u1"] .mg-thread-quote`, (one) => one.offsetHeight)) === 0, 'opened, the line is its head and no quote stands under it');

  // ---- Opening moves nothing above; one open at a time; the pressed line stays ----
  const heading = await topOf(page, `${view} h1`);
  await page.click(lineOf('u2'));
  await settled(page);
  said((await page.locator(`${view} .mg-thread`).count()) === 1 && (await page.$(reply('u2'))) !== null && (await topOf(page, `${view} h1`)) === heading, 'another pressed opens in its place, and the first folds with the heading where it was');
  // Scrolled further than the open thread is tall: at the very top there is nothing to scroll back.
  await page.evaluate((view) => (document.querySelector(`${view} .mg-commented`).scrollTop = 220), view);
  await settled(page);
  const was = await topOf(page, lineOf('u3'));
  await page.click(lineOf('u3'));
  await settled(page);
  const stayed = await topOf(page, lineOf('u3'));
  said(Math.abs(stayed - was) < 1, `the line pressed stays where it was while one further up folds (${was.toFixed(0)} to ${stayed.toFixed(0)})`);

  // ---- The keys ----
  await page.focus(reply('u3'));
  await page.keyboard.type('Half');
  await page.keyboard.press('Escape');
  await settled(page);
  said((await page.$(reply('u3'))) !== null, 'Esc with words in the box leaves the thread open');
  await page.fill(reply('u3'), '');
  await page.focus(reply('u3'));
  await page.keyboard.press('Escape');
  said((await till(page, (selector) => !document.querySelector(selector), reply('u3'))) && (await focused(page, lineOf('u3'))), 'Esc in an empty one folds it, the keyboard on its line');
  await page.keyboard.press('Enter');
  await page.waitForSelector(reply('u3'));
  await page.keyboard.press('Space');
  said(await till(page, (selector) => !document.querySelector(selector), reply('u3')), 'Enter opens and Space folds');

  // ---- The page written again with an answer half written ----
  await page.click(lineOf('u3'));
  await page.fill(reply('u3'), 'Not before May');
  await page.focus(reply('u3'));
  await page.$eval(reply('u3'), (box) => box.setSelectionRange(3, 3));
  await page.keyboard.press('ArrowRight');
  for (const [what, words] of [['written again above it', 'Both ovens are gas.'], ['put back', null]]) {
    await page.click(`${view} .demo-under-edit`);
    await till(page, ({ view, words }) => [...document.querySelectorAll(`${view} .mg-prose p`)].some((one) => one.textContent === 'Both ovens are gas.') === Boolean(words), { view, words });
    await settled(page);
    const kept = await page.evaluate((selector) => {
      const box = document.querySelector(selector);
      return { words: box?.value, has: document.activeElement === box, caret: box?.selectionStart, under: box?.closest('.mg-prose-place')?.parentElement.tagName };
    }, reply('u3'));
    said(kept.words === 'Not before May' && kept.has && kept.caret === 4 && kept.under === 'LI', `${what}: its words, the keyboard and the caret are with it under its item (${JSON.stringify(kept)})`);
  }

  // ---- One arriving further up leaves what is read where it is ----
  await page.fill(reply('u3'), '');
  await page.click(lineOf('u3'));
  // A short window, the table at the top of what is in sight: where the line arrives is above it.
  await page.setViewportSize({ width: 1400, height: 420 });
  await page.evaluate((view) => {
    const scroller = document.querySelector(`${view} .mg-commented`);
    scroller.scrollTop += scroller.querySelector('.mg-prose-table').getBoundingClientRect().top - scroller.getBoundingClientRect().top - 10;
  }, view);
  await settled(page);
  const read =await topOf(page, `${view} .mg-prose-table`);
  // Ticked by script, since a press would scroll to the box at the end.
  await page.$eval(`${view} .mg-commented-resolved input`, (box) => box.click());
  await settled(page);
  const after = await topOf(page, `${view} .mg-prose-table`);
  const resolved = await page.getAttribute(lineOf('r1'), 'aria-label');
  said(resolved === 'Resolved: “only dries”: 1 comment by Lin' && Math.abs(after - read) < 1, `a line arriving further up leaves what is read still (${read.toFixed(0)} to ${after.toFixed(0)}); "${resolved}"`);

  await page.setViewportSize({ width: 1400, height: 900 });

  // ---- A new comment, by the keys; words in a comment offer none ----
  const choose = (selector, words) => page.evaluate(({ selector, words }) => {
    const at = document.querySelector(selector);
    const walker = document.createTreeWalker(at, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const from = node.data.indexOf(words);
      if (from < 0) continue;
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, from + words.length);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      return true;
    }
    return false;
  }, { selector, words });
  await page.click(lineOf('u1'));
  await page.waitForSelector(reply('u1'));
  await choose(`${view} [data-under="u1"] .mg-thread`, 'Said by Lin');
  await page.focus(`${view} .mg-commented-page`);
  await page.keyboard.press('Control+Alt+m');
  await settled(page);
  said((await page.$(reply('new'))) === null, 'words chosen in a comment begin none');
  await choose(`${view} .mg-prose`, 'every night');
  await page.focus(`${view} .mg-commented-page`);
  await page.keyboard.press('Control+Alt+m');
  await page.waitForSelector(reply('new'));
  const fresh = await page.$eval(`${view} [data-under="new"]`, (one) => ({ after: one.closest('.mg-prose-place').previousElementSibling.textContent.startsWith('The booth'), quote: one.querySelector('.mg-thread-quote').innerText }));
  said(fresh.after && fresh.quote === 'every night', 'a new one opens under its paragraph with its quote');
  await page.fill(reply('new'), 'Twice on Fridays');
  await page.focus(reply('new'));
  await page.keyboard.press('Enter');
  said(await till(page, (view) => [...document.querySelectorAll(`${view} .mg-commented-folded`)].some((one) => one.getAttribute('aria-label') === '“every night”: 1 comment by you'), view), 'sent, it is a folded line there');

  // ---- With motion, a thread comes and goes; a page with no comments ----
  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  const same = await page.evaluate(async (view) => {
    const at = document.querySelector(`${view} .mg-prose`);
    const measure = () => [...at.querySelectorAll('h1, h2, p, li, table, pre, blockquote, section')].map((one) => {
      const box = one.getBoundingClientRect();
      return [one.tagName, Math.round((box.top - at.getBoundingClientRect().top) * 10), Math.round(box.height * 10)].join();
    }).join(';');
    // Every place emptied by hand, then taken out: as the page stands without the layout.
    for (const one of at.querySelectorAll('.mg-prose-place')) one.replaceChildren();
    const empty = measure();
    for (const one of at.querySelectorAll('.mg-prose-place')) one.remove();
    return { same: empty === measure(), some: empty.length > 100 };
  }, view);
  said(same.same && same.some, 'empty places take no room: the page is to the pixel as without them');
  said(page.errors.length === 0, `no page errors (${page.errors.join('; ') || 'none'})`);
  await page.context().close();

  // ---- By a finger ----
  const touch = await open({ viewport: { width: 1000, height: 900 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  const tall = await touch.$eval(lineOf('u1'), (one) => one.getBoundingClientRect().height);
  await touch.tap(lineOf('u1'));
  await touch.waitForSelector(reply('u1'));
  await touch.tap(lineOf('u1'));
  said(tall >= 44 && (await till(touch, (selector) => !document.querySelector(selector), reply('u1'))), `a finger opens and folds a line ${Math.round(tall)} px tall`);
  said(touch.errors.length === 0, `no page errors by a finger (${touch.errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('commentedunder'));
