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
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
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

  // What is half written stays from thread to thread, though no app gives a store (moonglass-438).
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
    page.on('pageerror', (error) => errors.push(error.message));
    await open(page);
    const card = (id) => `${view} [data-thread="${id}"]`;
    const box = (id) => `${card(id)} textarea`;
    const go = async (id) => {
      await page.click(`${card(id)} .mg-thread-quote`);
      await page.waitForSelector(box(id));
    };
    const holds = (id, words) => page.waitForFunction(({ selector, words }) => document.querySelector(selector)?.value === words, { selector: box(id), words }, { timeout: 4000 }).then(() => true, () => false);
    const none = (selector) => page.waitForFunction((selector) => !document.querySelector(selector), selector, { timeout: 4000 }).then(() => true, () => false);
    const begin = async () => {
      const five = await wordsAt(page, 'five stations');
      await page.mouse.move(five.left + 1, (five.top + five.bottom) / 2);
      await page.mouse.down();
      await page.mouse.move(five.right - 1, (five.top + five.bottom) / 2, { steps: 4 });
      await page.mouse.up();
      await page.click(`${view} .mg-commented-ask`);
      await page.waitForSelector(box('new'));
    };
    await go('p3');
    await page.fill(box('p3'), 'Half a reply');
    await go('p2');
    const other = await page.inputValue(box('p2'));
    await go('p3');
    said((await holds('p3', 'Half a reply')) && other === '', 'a reply half written is there again after another thread was opened');

    await begin();
    await page.fill(box('new'), 'Half a comment');
    await go('p2');
    said(await holds('new', 'Half a comment'), 'a new comment half written stays as another thread is opened');
    await page.click(`${card('new')} button:text-is("Cancel")`);
    await none(card('new'));
    await begin();
    said(await holds('new', ''), 'Cancel lets go of its words');
    await page.click(`${card('new')} button:text-is("Cancel")`);

    await go('p3');
    await page.fill(box('p3'), '');
    await go('p2');
    await go('p3');
    said(await holds('p3', ''), 'a box emptied by hand stays empty');

    // The app's answers are let go by hand from here (moonglass-455), so that each comes at the moment the line names,
    // however busy the machine.
    /** Sends `words` from the box of `id`, the answer held. */
    const sendHeld = async (id, words) => {
      await page.fill(box(id), words);
      await page.evaluate(() => window.moonglassSpecPage.hold());
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.moonglassSpecPage.held() === 1, undefined, { timeout: 4000 });
    };
    /** Lets the answer go and waits until it is drawn; whether it was held until then. */
    const letGo = () =>
      page.evaluate(async () => {
        const held = window.moonglassSpecPage.held() === 1;
        window.moonglassSpecPage.answer();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return held;
      });
    const onItsWay = (id) => page.waitForSelector(`${card(id)} .mg-sending`, { timeout: 4000 });
    await go('p2');
    await sendHeld('p2', 'Said and taken');
    await go('p3');
    await onItsWay('p2');
    const takenHeld = await letGo();
    await page.waitForFunction((selector) => document.querySelector(selector).textContent.includes('Said and taken') && !document.querySelector(`${selector} .mg-sending`), card('p2'), { timeout: 4000 });
    await go('p2');
    said(takenHeld && (await holds('p2', '')), 'words taken do not come back, though their box had gone');

    await sendHeld('p2', 'Ask @Nobody');
    await go('p3');
    await onItsWay('p2');
    const closedHeld = await letGo();
    await none(`${card('p2')} .mg-sending`);
    await go('p2');
    said(closedHeld && (await holds('p2', 'Ask @Nobody')), 'words refused after their box had gone are in it again');

    // Let go as the page hears the press that opens the box, before its next frame.
    await sendHeld('p2', 'Ask @Nobody at once');
    await go('p3');
    await page.evaluate(() => {
      window.addEventListener('click', () => {
        window.heldAtPress = window.moonglassSpecPage.held() === 1;
        window.moonglassSpecPage.answer();
      }, { once: true });
    });
    await go('p2');
    said((await page.evaluate(() => window.heldAtPress)) && (await holds('p2', 'Ask @Nobody at once')), 'refused just as their box is opened, they are in it');

    await sendHeld('p2', 'Ask @Nobody twice');
    await go('p3');
    await go('p2');
    const empty = (await page.inputValue(box('p2'))) === '';
    await page.fill(box('p2'), 'and more');
    const sinceHeld = await letGo();
    said(empty && sinceHeld && (await holds('p2', 'Ask @Nobody twice\nand more')) && (await page.locator(`${card('p2')} [role="alert"]`).count()) === 1, 'refused with the box opened again, they come before what was typed since, with why');

    await begin();
    await sendHeld('new', 'Ask @Nobody anew');
    await page.click(`${card('new')} button:text-is("Cancel")`);
    await none(card('new'));
    const cancelledHeld = await letGo();
    said(cancelledHeld && (await page.locator(card('new')).count()) === 0, 'a comment cancelled while on its way does not come back');

    // Its words gone from the page, the box still stands under the rest, over none of them, and may be sent.
    const shell = await wordsAt(page, 'painted shell');
    await page.mouse.move(shell.left + 1, (shell.top + shell.bottom) / 2);
    await page.mouse.down();
    await page.mouse.move(shell.right - 1, (shell.top + shell.bottom) / 2, { steps: 4 });
    await page.mouse.up();
    await page.click(`${view} .mg-commented-ask`);
    await page.fill(box('new'), 'Which shell');
    await page.click(`${view} .demo-specpage-bar button`);
    await page.waitForSelector(`${view} .mg-commented-gone .mg-thread`);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const stands = await page.evaluate((view) => {
      const all = [...document.querySelectorAll(`${view} .mg-commented-threads > [data-thread]`)].map((one) => ({ id: one.dataset.thread, box: one.getBoundingClientRect() }));
      const mine = all.find((one) => one.id === 'new');
      return Boolean(mine) && all.every((one) => one === mine || one.box.bottom <= mine.box.top) && document.querySelector(`${view} [data-thread="new"] .mg-thread-quote`).textContent;
    }, view);
    await page.focus(box('new'));
    await page.keyboard.press('Enter');
    const sentGone = await page.waitForFunction((view) => [...document.querySelectorAll(`${view} .mg-commented-gone .mg-thread`)].some((one) => one.textContent.includes('Which shell')), view, { timeout: 4000 }).then(() => true, () => false);
    said(stands === 'painted shell' && sentGone, `a new comment whose words are gone stands under the rest on its quote (${stands}), and may be sent`);
    await page.click(`${view} .demo-specpage-bar button`);

    // Opened by the app's own list, the new comment stays.
    await page.evaluate(() => window.moonglassDemo.app.openView('specbar'));
    const bar = '.demo-spec-bar';
    await page.waitForSelector(`${bar} [data-thread="p1"]`);
    await page.click(`${bar} [data-thread="p2"] .mg-thread-quote`);
    await page.fill(`${bar} [data-thread="p2"] textarea`, 'In the other view');
    await page.click(`${bar} [data-opens="p3"]`);
    await page.waitForSelector(`${bar} [data-thread="p3"] textarea`);
    await page.click(`${bar} [data-thread="p2"] .mg-thread-quote`);
    said((await page.inputValue(`${bar} [data-thread="p2"] textarea`)) === 'In the other view', 'and a thread opened by the app’s list takes nothing from another');

    // The plain text keeps its words the same way.
    await page.evaluate(() => window.moonglassDemo.app.openView('spec'));
    const spec = '.mg-view:not([hidden]) .mg-commented';
    await page.waitForSelector(`${spec} [data-thread="t1"]`);
    await page.click(`${spec} [data-thread="t1"] .mg-thread-quote`);
    await page.fill(`${spec} [data-thread="t1"] textarea`, 'Half of this');
    await page.click(`${spec} [data-thread="t2"] .mg-thread-quote`);
    await page.click(`${spec} [data-thread="t1"] .mg-thread-quote`);
    said((await page.inputValue(`${spec} [data-thread="t1"] textarea`)) === 'Half of this', 'comments on a plain text keep a reply too');
    await page.close();
  }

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
