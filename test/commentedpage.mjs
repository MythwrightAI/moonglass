// Comments in the margin of a page drawn by Prose (gap 101), on the demo's Spec page (from the palette): its threads'
// words found by their quote and marked by the browser's highlights, a passage over two items among them; each thread
// beside its words; words chosen by the pointer offering Comment, a comment begun on them kept with the words either side
// and the headings over them; a press on marked words opening their thread; the page written again with a section moved,
// a thread following its words and one whose words are gone standing under the rest, back again as the page is put
// back; boxes under the words where a browser has no highlights. Its shot `commented-page` is held to a baseline.
//
//   node test/commentedpage.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('commentedpage', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-specpage';

/** Opens the Spec page from the palette. */
async function open(page) {
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: spec page');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-commented-threads [data-thread]`);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

/** Where the words `quote` are drawn in the page, as boxes of the window. */
const wordsAt = (page, quote) =>
  page.evaluate(
    ({ view, quote }) => {
      const root = document.querySelector(`${view} .mg-commented-page`);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.data.indexOf(quote);
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + quote.length);
        const box = range.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      }
      return null;
    },
    { view, quote },
  );

/** Each thread in the margin by its id, and where its card's top stands in the window. */
const cards = (page) => page.evaluate((view) => Object.fromEntries([...document.querySelectorAll(`${view} .mg-commented-threads [data-thread]`)].map((one) => [one.dataset.thread, one.getBoundingClientRect().top])), view);

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // Found by their quote and marked; each beside its words.
  const marked = await page.evaluate(() => ({ all: CSS.highlights.get('mg-commented')?.size ?? 0, texts: [...(CSS.highlights.get('mg-commented') ?? [])].map((range) => range.toString()) }));
  const placed = await cards(page);
  const shell = await wordsAt(page, 'painted shell');
  said(marked.all === 4 && marked.texts.includes('one car every seven minutes') && marked.texts.some((one) => one.startsWith('Each station holds') && one.endsWith('A car waits at the end')), `four threads' words found by their quote and marked, a passage over two items among them (${marked.texts.join(' | ').replace(/\n/g, '⏎')})`);
  said(Math.abs(placed.p2 - shell.top) < 2 && Object.keys(placed).length === 4, `each thread beside its words: the first at its words' line (${Math.round(placed.p2)} by ${Math.round(shell.top)})`);
  await pictures.look(page, 'commented-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Words chosen by the pointer offer Comment; a comment begun on them keeps its words and is sent.
  const five = await wordsAt(page, 'five stations');
  await page.mouse.move(five.left + 1, (five.top + five.bottom) / 2);
  await page.mouse.down();
  await page.mouse.move(five.right - 1, (five.top + five.bottom) / 2, { steps: 4 });
  await page.mouse.up();
  await page.waitForSelector(`${view} .mg-commented-ask`);
  await page.click(`${view} .mg-commented-ask`);
  await page.waitForSelector(`${view} [data-thread="new"] textarea`);
  const draft = await page.evaluate((view) => {
    const card = document.querySelector(`${view} [data-thread="new"]`);
    return { quote: card.querySelector('.mg-thread-quote').textContent, open: [...(CSS.highlights.get('mg-commented-open') ?? [])].map((range) => range.toString()) };
  }, view);
  await page.locator(`${view} [data-thread="new"] textarea`).fill('Five, or six with the second light?');
  await page.keyboard.press('Enter');
  const kept = await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-commented-threads [data-thread]:not([data-thread="new"])`).length === 5, view, { timeout: 4000 }).then(() => true, () => false);
  const five2 = await page.evaluate(() => [...(CSS.highlights.get('mg-commented') ?? [])].some((range) => range.toString() === 'five stations'));
  said(draft.quote === 'five stations' && draft.open.includes('five stations') && kept && five2, `words chosen by the pointer offer Comment; begun, its card stands with the words lit (${draft.quote}), and sent it is a thread of its own, its words marked`);

  // A press on marked words opens their thread.
  const back = await wordsAt(page, 'sends a car back');
  await page.mouse.click(back.left + 4, (back.top + back.bottom) / 2);
  const opened = await page.waitForSelector(`${view} [data-thread="p3"].mg-thread-chosen`, { timeout: 3000 }).then(() => true, () => false);
  const lit = await page.evaluate(() => [...(CSS.highlights.get('mg-commented-open') ?? [])].map((range) => range.toString()));
  said(opened && lit.join() === 'sends a car back to the paint line', `a press on marked words opens their thread, its words lit (${lit.join()})`);
  await page.keyboard.press('Escape');

  // Written again by another program: a section moved, words changed.
  const before = (await cards(page)).p1;
  await page.click(`${view} .demo-specpage-bar button`);
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-commented-gone .mg-thread`).length === 1, view, { timeout: 4000 });
  await frame();
  const after = await cards(page);
  const pace = await wordsAt(page, 'one car every seven minutes');
  const goneQuote = await page.textContent(`${view} .mg-commented-gone .mg-thread-quote`);
  said(after.p1 > before + 100 && Math.abs(after.p1 - pace.top) < 60 && !('p2' in after) && goneQuote === 'painted shell', `the page written again: a thread follows its moved words (${Math.round(before)} → ${Math.round(after.p1)}, its words at ${Math.round(pace.top)}), and one whose words are gone stands under the rest (${goneQuote})`);
  await page.click(`${view} .demo-specpage-bar button`);
  const again = await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-commented-gone .mg-thread`).length === 0 && document.querySelector(`${view} [data-thread="p2"]`), view, { timeout: 4000 }).then(() => true, () => false);
  said(again, 'put back, the thread whose words came back stands beside them again');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);

  // Where a browser has no highlights: boxes under the words.
  const plain = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  await plain.addInitScript(() => {
    delete CSS.highlights;
  });
  await open(plain);
  const boxes = await plain.evaluate((view) => ({ highlights: 'highlights' in CSS, boxes: document.querySelectorAll(`${view} .mg-commented-box`).length }), view);
  said(!boxes.highlights && boxes.boxes >= 5, `where a browser has no highlights, boxes under the words (${boxes.boxes}, one a line)`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('commentedpage'));
