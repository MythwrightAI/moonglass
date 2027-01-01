// Comments under the words they are about (decision 0234), on the demo's Spec, under in grid iron, 400 px wide: a folded
// line per thread under its block or list item, what it says seen and heard, opened and folded by the pointer, the keys and
// a finger with nothing above moving, a new one under its words, one arriving further up, the page written again with an
// answer half written, one on words since changed and a resolved one; a page with no comments as `Prose` alone draws it;
// the shot `commented-under`.
//
//   node test/commentedunder.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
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

/** The page of its own: the kit's sheets and a `CommentedProse` over whatever text and threads a step asks for. */
async function ownBundle() {
  const contents = `
import './src/styles/moonglass.css';
import { h, render } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CommentedProse, Prose } from './src/preact/index.ts';

// Where the first of the words stand on the screen, found by the text and never by an element; \`block\` for the top of
// what holds them, as one block takes the place of another of a different size of letter.
window.topOf = (words, block) => {
  const walker = document.createTreeWalker(document.getElementById('stage'), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const from = node.data.indexOf(words);
    if (from < 0 || node.parentElement.closest('textarea, q, .mg-thread-quote')) continue;
    const range = document.createRange();
    range.setStart(node, from);
    range.setEnd(node, from + words.length);
    return (block ? node.parentElement.closest('p, li, h1, h2, table') : range).getBoundingClientRect().top;
  }
  return NaN;
};
// Where the words stand in every frame from a new version on, read as the frame is about to be painted: in a
// ResizeObserver made after all others, of a box whose height changes each frame.
window.watch = (words, versions, block) => new Promise((done) => {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:1px';
  const tops = [];
  let frames = 0;
  let changed = false;
  const seen = new ResizeObserver(() => changed && tops.push(window.topOf(words, block)));
  seen.observe(probe);
  const tick = () => {
    probe.style.height = (frames % 2) + 1 + 'px';
    const next = versions[frames - 2];
    if (next !== undefined) { changed = true; window.again({ text: next }); }
    if (++frames < 16) return requestAnimationFrame(tick);
    seen.disconnect();
    probe.remove();
    done(tops);
  };
  requestAnimationFrame(tick);
});

/** A page of an app's own that puts the words read back by itself, as it draws a new version. */
function PutsBack({ source, words }) {
  const drawn = useRef(false);
  const before = drawn.current ? window.topOf(words) : 0;
  useLayoutEffect(() => {
    if (drawn.current) document.querySelector('.mg-commented').scrollTop += window.topOf(words) - before;
    drawn.current = true;
  });
  return h(Prose, { source });
}

let threads = [];
const heard = new Set();
const tell = () => heard.forEach((one) => one());
const source = {
  takesFiles: true,
  threads: () => threads,
  listen: (one) => (heard.add(one), () => heard.delete(one)),
  start: (anchor, said) => { threads = [...threads, { id: 'sent' + threads.length, anchor, resolved: false, said: [{ id: 'said' + threads.length, who: 'Sol', text: said, at: '11:00' }] }]; tell(); },
  reply: () => {},
  resolve: () => {},
};
const file = { name: 'beds.txt', type: 'text/plain', size: 3 };
let now;
window.thread = (id, quote, count = 1, more = {}) => ({ id, anchor: { start: 0, end: quote.length, quote }, resolved: false, said: Array.from({ length: count }, (_, n) => ({ id: id + '-' + n, who: 'Ada', text: 'Comment ' + n + ' on the beds, long enough to stand on a line or two of a phone.', at: '09:00', ...(n === 0 && more.file ? { files: [file] } : {}) })), ...(more.resolved ? { resolved: true } : {}) });
window.arrive = (id) => { threads = threads.map((one) => (one.id === id ? { ...one, said: [...one.said, { id: id + '-late', who: 'Lin', text: 'One more from somebody else.', at: '10:00' }] } : one)); tell(); };
window.add = (id, quote) => { threads = [...threads, window.thread(id, quote)]; tell(); };
window.settle = (id) => { threads = threads.map((one) => (one.id === id ? { ...one, resolved: true } : one)); tell(); };
const stage = () => document.getElementById('stage');
window.show = (ask) => {
  now = ask;
  threads = ask.threads ?? threads;
  const page = ask.plain ? h('div', null, ask.plain.map((words) => h('p', null, words))) : ask.putsBack ? h(PutsBack, { source: ask.text, words: ask.putsBack }) : h(Prose, { source: ask.text, look: ask.look });
  render(h(CommentedProse, { layout: ask.layout ?? 'under', source, label: 'Beds', people: ['Ada', 'Lin'], offers: () => [{ label: 'Ada', insert: '@Ada ' }, { label: 'Lin', insert: '@Lin ' }], me: 'Sol', onOpens: (open) => (window.openThread = open) }, page), stage());
  tell();
};
window.again = (more) => window.show({ ...now, threads: undefined, ...more });
window.gone = () => render(null, stage());
window.alone = (text) => {
  const beside = document.getElementById('beside');
  beside.style.width = document.querySelector('#stage .mg-prose').getBoundingClientRect().width + 'px';
  render(h(Prose, { source: text }), beside);
};
`;
  const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'js', contents }, bundle: true, write: false, outdir: 'out', jsx: 'automatic', jsxImportSource: 'preact' });
  const file = (ending) => bundle.outputFiles.find((one) => one.path.endsWith(ending)).text;
  return async (options, { bare = false, highlights = true } = {}) => {
    const context = await browser.newContext({ viewport: { width: 400, height: 700 }, colorScheme: 'dark', reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.errors = [];
    page.on('pageerror', (error) => page.errors.push(error.message));
    // As a phone's page, or one that grows with what is in it, where the window is what scrolls.
    await page.setContent(`<!doctype html><html data-tier="full"><head><meta name="viewport" content="width=device-width"></head><body style="background:var(--mg-bg);color:var(--mg-text);${bare ? 'overflow:auto' : ''}"><div id="box"><div id="stage" style="${bare ? '' : 'height:100vh'}"></div></div><div id="beside"></div></body></html>`);
    if (!highlights) await page.evaluate(() => delete CSS.highlights);
    await page.addStyleTag({ content: file('.css') });
    await page.addScriptTag({ content: file('.js') });
    return page;
  };
}

const PAGE = 'The kale by the gate is netted.\n\nThe beans along the fence are watered at dusk.\n\n- The first bed is for the kale.\n\n| Bed | Days |\n| --- | --- |\n| Kale | two |\n\nAfter the table.\n\n```\nwater(beds)\n```\n\nAfter the code.';

/** Each thing told apart from the last by a sentence of its own, so that one failing does not leave the rest unsaid. */
async function step(name, run) {
  try {
    await run();
  } catch (error) {
    said(false, `${name}: ${error.message.split('\n').slice(0, 2).join(' ')}`);
  }
}

async function onItsOwn() {
  const own = await ownBundle();
  const settle = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  const under = (id) => `[data-under="${id}"]`;
  const press = (page, id) => page.$eval(`${under(id)} > .mg-commented-folded`, (line) => line.click());

  await step('a thread looks the same in a place', async () => {
    const parts = async (layout, quote, look) => {
      const page = await own({ viewport: { width: 1200, height: 900 } });
      await page.evaluate(({ layout, quote, look, text }) => window.show({ layout, look, text, threads: [window.thread('t', quote, 1, { file: true })] }), { layout, quote, look, text: PAGE });
      await settle(page);
      if (layout === 'under') await press(page, 't');
      else await page.click('[data-thread-id="t"]');
      await page.waitForSelector('.mg-thread-reply textarea');
      await page.setInputFiles('.mg-thread-reply input[type="file"]', { name: 'kale.txt', mimeType: 'text/plain', buffer: Buffer.from('kale') });
      await page.click('.mg-thread-reply textarea');
      await page.keyboard.type('@');
      await settle(page);
      const all = await page.$$eval('.mg-thread[data-thread-id="t"] *', (all) => all.filter((one) => !one.closest('.mg-thread-quote') && one.getClientRects().length).map((one) => {
        const style = getComputedStyle(one);
        return `${one.tagName.toLowerCase()}.${String(one.getAttribute('class')).split(' ')[0]} ${style.padding} | ${style.margin} | ${style.fontSize}/${style.lineHeight}`;
      }));
      await page.context().close();
      return all;
    };
    for (const [where, quote, look] of [['under a paragraph', 'netted'], ['in a list item', 'first bed'], ['in an article', 'netted', 'article']]) {
      const [margin, place] = [await parts('margin', quote, look), await parts('under', quote, look)];
      const differ = margin.length === place.length ? margin.flatMap((one, at) => (one === place[at] ? [] : [`${one} → ${place[at]}`])) : [`${margin.length} parts, ${place.length} in a place`];
      said(differ.length === 0 && margin.some((one) => one.startsWith('ul.')), `${where} every part of an open thread has its own room and type${differ.length ? `: ${differ.slice(0, 3).join(' ; ')} (${differ.length})` : ` (${margin.length} parts)`}`);
    }
  });

  await step('the line belongs to the words over it', async () => {
    for (const finger of [false, true]) {
      const page = await own({ hasTouch: finger, isMobile: finger });
      await page.evaluate((text) => window.show({ text, threads: [window.thread('p', 'netted'), window.thread('b', 'Kale'), window.thread('c', 'water')] }), PAGE);
      await settle(page);
      const rooms = await page.evaluate(() => {
        const letters = (node) => {
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          const rects = [];
          for (let text = walker.nextNode(); text; text = walker.nextNode()) {
            if (!text.data.trim() || text.parentElement.closest('.mg-prose-code-head')) continue;
            const range = document.createRange();
            range.setStart(text, 0);
            range.setEnd(text, text.data.trimEnd().length);
            rects.push(...range.getClientRects());
          }
          return { top: Math.min(...rects.map((one) => one.top)), bottom: Math.max(...rects.map((one) => one.bottom)) };
        };
        return ['p', 'b', 'c'].map((id) => {
          const line = document.querySelector(`[data-under="${id}"] > .mg-commented-folded`);
          const place = line.closest('.mg-prose-place');
          const words = letters(line.querySelector('q'));
          return { id, tall: line.getBoundingClientRect().height, above: words.top - letters(place.previousElementSibling).bottom, below: letters(place.nextElementSibling).top - words.bottom, empty: [...document.querySelectorAll('.mg-prose-place:empty')].every((one) => one.offsetHeight === 0) };
        });
      });
      said(rooms.every((one) => one.above >= 0 && one.above * 2 <= one.below && one.tall >= (finger ? 44 : 28) && one.empty), `${finger ? 'under a finger' : 'by a pointer'}, under words, a table and code, half as far from them as from what follows (${rooms.map((one) => `${one.above.toFixed(0)}/${one.below.toFixed(0)}`).join(' ')})`);
      await page.context().close();
    }
  });

  const LONG = `The kale by the gate is netted.\n\n${Array.from({ length: 30 }, (_, n) => `Paragraph ${n} of the page about the beds.`).join('\n\n')}`;

  await step('what is read in a thread stays, and Esc leaves its line in sight', async () => {
    const page = await own();
    await page.evaluate((text) => window.show({ text, threads: [window.thread('t', 'netted', 20)] }), LONG);
    await settle(page);
    await press(page, 't');
    await page.waitForSelector(`${under('t')} textarea`);
    await page.click(`${under('t')} .mg-thread-fold`);
    await settle(page);
    const scrollBox = () => page.$eval(`${under('t')} textarea`, (box) => {
      const scroller = box.closest('.mg-commented');
      scroller.scrollTop += box.getBoundingClientRect().top - 420;
    });
    await scrollBox();
    await settle(page);
    const first = () => page.evaluate(() => {
      const one = [...document.querySelectorAll('.mg-commented-opened .mg-said')].find((each) => each.getBoundingClientRect().top >= 0);
      return { words: one.textContent, top: Math.round(one.getBoundingClientRect().top) };
    });
    const read = await first();
    await page.evaluate(() => window.arrive('t'));
    await settle(page);
    const arrived = await first();
    said(arrived.words === read.words && Math.abs(arrived.top - read.top) <= 1, `a comment arriving at the end of a long thread leaves the one at the top still (${read.top} to ${arrived.top})`);
    await page.$eval(`${under('t')} textarea`, (box) => box.focus({ preventScroll: true }));
    for (const line of ['one', 'two', 'three', 'four']) {
      await page.keyboard.type(line);
      await page.keyboard.press('Shift+Enter');
    }
    await settle(page);
    const typed = await first();
    const caret = await page.$eval(`${under('t')} textarea`, (box) => box.getBoundingClientRect().bottom);
    said(typed.words === read.words && Math.abs(typed.top - read.top) <= 1 && caret <= 700, `four lines typed leave it still too, the caret in sight (${read.top} to ${typed.top}, the box ending at ${caret.toFixed(0)})`);
    await page.fill(`${under('t')} textarea`, '');
    await scrollBox();
    await settle(page);
    const lineTop = () => page.$eval(`${under('t')} > .mg-commented-folded`, (line) => ({ top: line.getBoundingClientRect().top, has: document.activeElement === line, open: line.getAttribute('aria-expanded') }));
    await page.$eval(`${under('t')} textarea`, (box) => box.focus({ preventScroll: true }));
    await page.keyboard.press('Escape');
    await settle(page);
    const escaped = await lineTop();
    said(escaped.has && escaped.open === 'false' && escaped.top >= -0.5, `Esc far down a long thread folds it and leaves its line in sight (at ${escaped.top.toFixed(0)})`);
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${under('t')} textarea`);
    await page.$eval(`${under('t')} textarea`, (box) => (box.closest('.mg-commented').scrollTop += 500));
    await page.keyboard.press('Enter');
    await settle(page);
    const entered = await lineTop();
    said(entered.has && entered.open === 'false' && entered.top >= -0.5, `and so does Enter on its line out of sight (at ${entered.top.toFixed(0)})`);
    await page.context().close();
  });

  await step('words pressed stay where they are as a thread over them folds', async () => {
    const page = await own();
    await page.evaluate((text) => window.show({ text, threads: [window.thread('t', 'Paragraph 10 ', 3), window.thread('o', 'Paragraph 12 ')] }), LONG);
    await settle(page);
    await press(page, 't');
    await page.waitForSelector(`${under('t')} textarea`);
    // The end of the open thread at the top of what is in sight, its line out of it.
    const over = () => page.$eval(`${under('t')} textarea`, (box) => (box.closest('.mg-commented').scrollTop += box.getBoundingClientRect().bottom - 100));
    await over();
    await settle(page);
    const words = () => page.evaluate(() => {
      const node = [...document.querySelectorAll('.mg-prose > p')].find((one) => one.textContent.startsWith('Paragraph 12 ')).firstChild;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, 9);
      const box = range.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    const before = await words();
    await page.mouse.click(before.x, before.y);
    const opened = await page.waitForSelector(`${under('o')} textarea`).then(() => true, () => false);
    await settle(page);
    const after = await words();
    said(opened && (await page.$(`${under('t')} textarea`)) === null && Math.abs(after.y - before.y) < 1.5, `marked words pressed under a long open thread open theirs and stay where they are (${before.y.toFixed(0)} to ${after.y.toFixed(0)})`);
    // Esc with the keyboard on the page folds the open one, and its line is in sight.
    await page.$eval('.mg-commented', (one) => (one.scrollTop += 300));
    await settle(page);
    await page.$eval('.mg-commented-page', (one) => one.focus({ preventScroll: true }));
    await page.keyboard.press('Escape');
    await settle(page);
    const line = await page.$eval(`${under('o')} > .mg-commented-folded`, (one) => ({ top: one.getBoundingClientRect().top, open: one.getAttribute('aria-expanded') }));
    said(line.open === 'false' && line.top >= -0.5 && line.top < 700, `Esc on the page folds the open thread with its line in sight (at ${line.top.toFixed(0)})`);
    await page.context().close();
  });

  await heldStill(own);
  await newVersions(own);

  await step('the layout changed and changed back', async () => {
    const page = await own({ viewport: { width: 1280, height: 700 } });
    const text = Array.from({ length: 70 }, (_, n) => `Paragraph ${n} of the page about the beds.`).join('\n\n');
    await page.evaluate((text) => window.show({ text, threads: [window.thread('t', 'Paragraph 3 of')] }), text);
    await settle(page);
    await page.evaluate(() => window.again({ layout: 'margin' }));
    await settle(page);
    const scrolled = await page.$eval('.mg-commented', (one) => ((one.scrollTop = 500), one.scrollTop));
    await settle(page);
    await page.evaluate(() => window.again({ layout: 'under' }));
    await settle(page);
    const now = await page.$eval('.mg-commented', (one) => one.scrollTop);
    said(scrolled === 500 && Math.abs(now - scrolled) < 60 && page.errors.length === 0, `from under to the margin, scrolled, and under again, the page is not thrown elsewhere (${scrolled} to ${now.toFixed(0)})`);
    await page.context().close();
  });

  await step('the browser’s anchoring is given back', async () => {
    const page = await own({}, { bare: true });
    await page.evaluate(() => window.show({ text: 'The kale by the gate is netted.', threads: [window.thread('t', 'netted')] }));
    await settle(page);
    // Short at first, where the window is what would scroll; then held to a box that scrolls.
    await page.evaluate((text) => {
      document.getElementById('box').style.cssText = 'height:300px;overflow:auto';
      window.again({ text });
    }, LONG);
    await settle(page);
    const grown = await page.evaluate(() => ({ window: document.scrollingElement.style.overflowAnchor, box: document.getElementById('box').style.overflowAnchor }));
    await page.evaluate(() => window.gone());
    await settle(page);
    const gone = await page.evaluate(() => ({ window: document.scrollingElement.style.overflowAnchor, box: document.getElementById('box').style.overflowAnchor }));
    said(grown.window === '' && grown.box === 'none' && gone.window === '' && gone.box === '', `anchoring is off on what scrolls round the page alone, and on again as the part goes (${JSON.stringify([grown, gone])})`);
    await page.context().close();
  });

  await step('a folded thread’s keyboard is let go of', async () => {
    const page = await own({ hasTouch: true, isMobile: true });
    await page.evaluate((text) => window.show({ text, threads: [window.thread('t', 'netted'), window.thread('o', 'Paragraph 1 ')] }), LONG);
    await settle(page);
    await press(page, 't');
    await page.click(`${under('t')} textarea`);
    // Pressed by script, as a phone's press on a line that takes no keyboard.
    await press(page, 'o');
    await settle(page);
    await press(page, 't');
    await settle(page);
    said(await page.evaluate(() => document.activeElement === document.body), 'a thread folded and opened again does not take the keyboard unasked');
    await page.context().close();
  });

  await step('boxes under words leave the threads out', async () => {
    const page = await own({}, { highlights: false });
    await page.evaluate((text) => window.show({ text, threads: [window.thread('a', 'netted'), window.thread('two', 'by the gate is netted.\nThe beans')] }), PAGE);
    await settle(page);
    await press(page, 'a');
    await settle(page);
    const boxes = await page.evaluate(() => {
      const places = [...document.querySelectorAll('.mg-prose-place:not(:empty)')].map((one) => one.getBoundingClientRect());
      const all = [...document.querySelectorAll('.mg-commented-box[data-threads="two"]')].map((one) => one.getBoundingClientRect());
      return { some: all.length, over: all.filter((box) => places.some((place) => box.top < place.bottom - 1 && box.bottom > place.top + 1)).length };
    });
    said(boxes.some >= 2 && boxes.over === 0, `without highlights a thread over two blocks has no box over the thread between (${JSON.stringify(boxes)})`);
    await page.context().close();
  });

  await step('marked words, the app’s own list and long quotes', async () => {
    const quote = 'a very long sentence about the kale '.repeat(9).slice(0, 300);
    const text = `The kale by the gate is netted.\n\n${quote}.\n\n${LONG.slice(LONG.indexOf('\n\n') + 2)}`;
    const page = await own({ reducedMotion: 'no-preference' });
    await page.evaluate(({ text, quote }) => window.show({ text, threads: [window.thread('t', 'netted'), window.thread('long', quote), window.thread('far', 'Paragraph 25 '), window.thread('done', 'Paragraph 28 ', 2, { resolved: true })] }), { text, quote });
    await settle(page);
    const long = await page.$eval(`${under('long')} > .mg-commented-folded`, (line) => ({ heard: line.getAttribute('aria-label'), cut: line.querySelector('q').scrollWidth > line.querySelector('q').clientWidth, whole: line.querySelector('.mg-commented-count').getBoundingClientRect().right <= line.getBoundingClientRect().right + 0.5 }));
    said(long.cut && long.whole && long.heard.includes('…”: 1 comment') && long.heard.length < 130, `a quote of 300 letters is cut, seen and heard, and the count is whole (${long.heard.length})`);
    const at = await page.evaluate(() => {
      const words = document.querySelector('.mg-prose p').firstChild;
      const range = document.createRange();
      range.setStart(words, words.data.indexOf('netted'));
      range.setEnd(words, words.data.indexOf('netted') + 6);
      const box = range.getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    });
    await page.mouse.click(...at);
    said(await till(page, () => document.querySelector('[data-under="t"] > .mg-commented-folded').getAttribute('aria-expanded') === 'true'), 'a press on marked words opens their thread');
    for (const [id, what] of [['far', 'one far down'], ['done', 'a resolved one']]) {
      await page.evaluate((id) => window.openThread(id, { focus: true }), id);
      await page.waitForTimeout(1500);
      const seen = await page.evaluate((id) => {
        const box = document.querySelector(`[data-under="${id}"] textarea`);
        const rect = box?.getBoundingClientRect();
        return { has: box !== null && document.activeElement === box, top: rect?.top, bottom: rect?.bottom };
      }, id);
      said(seen.has && seen.top >= 0 && seen.bottom <= 700, `opened by its id, ${what} is in sight with the keyboard in its answer (${JSON.stringify(seen)})`);
    }
    await page.evaluate(() => {
      document.querySelector('.mg-commented').scrollTop = 0;
      const [one, two] = document.querySelectorAll('.mg-prose > p');
      const range = document.createRange();
      range.setStart(one.firstChild, one.textContent.indexOf('the gate'));
      range.setEnd(two.firstChild, 'a very long'.length);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await page.$eval('.mg-commented-page', (one) => one.focus({ preventScroll: true }));
    await page.keyboard.press('Control+Alt+m');
    await page.waitForSelector(`${under('new')} textarea`);
    const chosen = await page.$eval(`${under('new')} .mg-thread`, (one) => one.getAttribute('aria-label'));
    said(chosen.replace(/\s+/g, ' ') === 'A new comment on “the gate is netted. a very long”', `words chosen over a place hold nothing of the thread in it (${JSON.stringify(chosen)})`);
    said(page.errors.length === 0, `no page errors on its own (${page.errors.join('; ') || 'none'})`);
    await page.context().close();
  });

  await step('a page drawn without Prose, and one with no comments', async () => {
    const page = await own();
    await page.evaluate(() => window.show({ plain: ['The kale by the gate is netted.', 'The beans are watered.'], threads: [window.thread('t', 'netted')] }));
    await settle(page);
    said(await page.evaluate(() => {
      const line = document.querySelector('.mg-commented-end [data-under="t"] > .mg-commented-folded');
      return line?.getAttribute('aria-expanded') === 'false' && line.getBoundingClientRect().top > document.querySelector('.mg-commented-page').getBoundingClientRect().bottom;
    }), 'on a page the app draws without Prose a thread stands folded after it');
    await page.evaluate((text) => {
      window.show({ text, threads: [] });
      window.alone(text);
    }, PAGE);
    await settle(page);
    const [with_, alone] = await page.evaluate(() => [...document.querySelectorAll('.mg-prose')].map((at) => {
      const box = at.getBoundingClientRect();
      return `${Math.round(box.width)}x${Math.round(box.height)};` + [...at.querySelectorAll('h1, h2, p, li, table, pre')].map((one) => {
        const rect = one.getBoundingClientRect();
        return [one.tagName, Math.round(rect.left - box.left), Math.round(rect.top - box.top), Math.round(rect.width), Math.round(rect.height)].join();
      }).join(';');
    }));
    said(with_ === alone && alone.length > 100, `with no comments the page stands as Prose alone draws it beside it, at the same width (${alone.split(';')[0]})`);
    await page.context().close();
  });
}

/**
 * What is read stands still as a second comment is begun, written, sent or cancelled (moonglass-444): a line pressed
 * earlier, or marked words, are held only for the change they were pressed for.
 */
async function heldStill(own) {
  const filler = (from) => Array.from({ length: 10 }, (_, n) => `Paragraph ${from + n} of the page about the beds.`).join('\n\n');
  const TEXT = `${filler(0)}\n\nFar over the beds hangs a net.\n\n${filler(10)}\n\nBefore the beds, the gate is latched.\n\nThe kale by the gate is netted and the beans are watered at dusk.\n\nA line on the fence.\n\nThe hose is coiled and put away.\n\nBetween the lists.\n\n- The first bed is for the kale and the chard.\n- The second bed is for beans.\n    - The poles stand by the shed all winter.\n\n${filler(20)}\n\n${filler(30)}\n\n${filler(40)}`;
  const BEFORE = 'Before the beds';
  const WORDS = 'The kale by';
  const under = (id) => `[data-under="${id}"]`;
  const lineOf = (id) => `${under(id)} > .mg-commented-folded`;
  const settle = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
  /** The top of the block that begins so, of a thread's line, or of the box being written in. */
  const topOf = (page, what) => page.evaluate((what) => {
    const one = what.startsWith('[') ? document.querySelector(what) : [...document.querySelectorAll('.mg-prose :is(p, li)')].find((each) => !each.closest('.mg-prose-place') && each.textContent.startsWith(what));
    return one.getBoundingClientRect().top;
  }, what);
  /** Scrolls, as a reader does, so that the block that begins so stands `at` px from the top. */
  const readAt = async (page, what, at) => {
    const top = await topOf(page, what);
    await page.$eval('.mg-commented', (box, by) => (box.scrollTop += by), top - at);
    await settle(page);
  };
  const choose = (page, words) => page.evaluate((words) => {
    const walker = document.createTreeWalker(document.querySelector('.mg-prose'), NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const from = node.data.indexOf(words);
      if (from < 0 || node.parentElement.closest('.mg-prose-place')) continue;
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, from + words.length);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      return;
    }
    throw new Error(`no words "${words}"`);
  }, words);
  /** A line pressed: by the pointer, or by Enter with the keyboard on it. */
  const press = async (page, keys, id) => {
    if (!keys) await page.click(lineOf(id));
    else {
      await page.$eval(lineOf(id), (line) => line.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
    }
    await settle(page);
  };
  const escape = async (page) => {
    await page.keyboard.press('Escape');
    await settle(page);
  };
  const begin = async (page, keys, words) => {
    await choose(page, words);
    if (keys) {
      await page.$eval('.mg-commented-page', (one) => one.focus({ preventScroll: true }));
      await page.keyboard.press('Control+Alt+m');
    } else {
      await page.$eval('.mg-commented-page', (one) => one.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })));
      await page.click('.mg-commented-ask');
    }
    await page.waitForSelector(`${under('new')} textarea`);
    await settle(page);
  };
  /** Four lines written in the new box, then sent, or cancelled. Answers the top of `what` after each. */
  const write = async (page, keys, what, end) => {
    const box = `${under('new')} textarea`;
    if (keys) await page.$eval(box, (one) => one.focus({ preventScroll: true }));
    else await page.click(box);
    for (const [at, line] of ['one', 'two', 'three', 'four'].entries()) {
      if (at) await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(line);
    }
    await settle(page);
    const typed = await topOf(page, what);
    if (end === 'sent') {
      if (keys) await page.keyboard.press('Enter');
      else await page.click(`${under('new')} .mg-composer-send`);
    } else if (keys) {
      await page.$eval(`${under('new')} button.mg-thread-quiet`, (one) => one.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
    } else await page.click(`${under('new')} button.mg-thread-quiet`);
    await page.waitForSelector(`${under('new')}`, { state: 'detached' });
    await settle(page);
    return [typed, await topOf(page, what)];
  };
  const still = (name, what, tops) => said(tops.every((top) => Math.abs(top - tops[0]) <= 1), `${name}: “${what}” stands still (${tops.map((top) => top.toFixed(0)).join(' ')})`);

  for (const width of [1280, 400]) {
    for (const keys of [false, true]) {
      const how = `${width} px by ${keys ? 'the keys' : 'the pointer'}`;
      const start = async (threads, what = BEFORE, at = 120) => {
        const page = await own({ viewport: { width, height: width > 500 ? 800 : 700 } });
        await page.evaluate(({ text, threads }) => window.show({ text, threads: threads.map((one) => window.thread(...one)) }), { text: TEXT, threads });
        await settle(page);
        await readAt(page, what, at);
        return page;
      };
      /** One case: what is done first, then a comment begun on `words`, read at `what` all the while. */
      const one = (name, { threads, first, words, what = BEFORE, read, at, end = 'sent', meanwhile }) =>
        step(`${how}, ${name}`, async () => {
          const page = await start(threads, read ?? what, at);
          await first(page);
          const before = await topOf(page, what);
          await begin(page, keys, words);
          const tops = [before, await topOf(page, what)];
          if (meanwhile) {
            await meanwhile(page);
            await settle(page);
            tops.push(await topOf(page, what));
          }
          tops.push(...(await write(page, keys, what, end)));
          still(`${how}, ${name}, ${end}`, what, tops);
          said(page.errors.length === 0, `${how}, ${name}: no page errors (${page.errors.join('; ') || 'none'})`);
          await page.context().close();
        });
      const pressedAndShut = async (page) => {
        await press(page, keys, 't');
        await escape(page);
      };

      for (const end of ['sent', 'cancelled']) {
        await one('a line pressed and folded by Esc, then a comment on earlier words', { threads: [['t', 'watered']], first: pressedAndShut, words: 'netted', end });
      }
      await one('the same on later words', { threads: [['t', 'netted']], first: pressedAndShut, words: 'watered' });
      await one('a line folded by a press', {
        threads: [['t', 'watered']],
        first: async (page) => {
          await press(page, keys, 't');
          await press(page, keys, 't');
        },
        words: 'netted',
      });
      await one('a line pressed further down, then a comment further up', { threads: [['t', 'hose']], first: pressedAndShut, words: 'netted' });
      // The words stay, whatever folds over them.
      await one('another thread standing open over the words', { threads: [['o', 'latched', 2]], first: (page) => press(page, keys, 'o'), words: 'netted', what: WORDS, read: BEFORE });
      await one('in a list item', { threads: [['t', 'chard']], first: pressedAndShut, words: 'first bed', what: 'Between the lists' });
      await one('in a list in a list', { threads: [['t', 'winter']], first: pressedAndShut, words: 'poles', what: 'Between the lists' });
      await one('a comment arriving in the same place', { threads: [['t', 'watered']], first: pressedAndShut, words: 'netted', meanwhile: (page) => page.evaluate(() => window.add('late', 'The kale')) });
      await one('a comment arriving further up', { threads: [['t', 'watered']], first: pressedAndShut, words: 'netted', meanwhile: (page) => page.evaluate(() => window.add('late', 'hangs a net')) });
      await one('marked words pressed, then a comment over them', {
        threads: [['t', 'watered']],
        first: async (page) => {
          await choose(page, 'watered');
          const at = await page.evaluate(() => {
            const box = getSelection().getRangeAt(0).getBoundingClientRect();
            getSelection().removeAllRanges();
            return [box.x + box.width / 2, box.y + box.height / 2];
          });
          await page.mouse.click(...at);
          await page.waitForSelector(`${under('t')} textarea`);
          await settle(page);
        },
        words: 'netted and the beans are watered',
        what: WORDS,
        read: BEFORE,
      });
      await one('the reader scrolling between the two', {
        threads: [['t', 'watered']],
        first: async (page) => {
          await pressedAndShut(page);
          await page.$eval('.mg-commented', (box) => (box.scrollTop += 60));
          await settle(page);
        },
        words: 'netted',
      });

      // A list item with the new box in it is not held by its top: what arrives in it over the box moves nothing read.
      await step(`${how}, a new box in a list item first in sight`, async () => {
        const page = await start([], 'Between the lists', 120);
        await begin(page, keys, 'chard');
        await readAt(page, 'The first bed', 4);
        const was = await topOf(page, `${under('new')} textarea`);
        await page.evaluate(() => window.add('late', 'first bed'));
        await settle(page);
        still(`${how}, a line arriving in the item over the new box first in sight`, 'the box', [was, await topOf(page, `${under('new')} textarea`)]);
        await page.context().close();
      });

      // Holding the words undoes nothing of the box being brought into sight, and it is moved no further than needed.
      await step(`${how}, a new box with no room for it`, async () => {
        const page = await start([], 'The kale by', width > 500 ? 740 : 640);
        await begin(page, keys, 'netted');
        const gap = await page.$eval(under('new'), (one) => innerHeight - one.getBoundingClientRect().bottom);
        said(Math.abs(gap) <= 1.5, `${how}, a new box with no room for it is brought to the foot and no further (${gap.toFixed(1)} px from it)`);
        await page.context().close();
      });

      // What stood first in sight goes with the change: what is under it stays.
      await step(`${how}, the first in sight resolved`, async () => {
        const page = await start([['t', 'watered']], BEFORE, 120);
        await readAt(page, lineOf('t'), 0);
        const was = await topOf(page, 'A line on the fence');
        await page.evaluate(() => window.settle('t'));
        await page.waitForSelector(lineOf('t'), { state: 'detached' });
        await settle(page);
        still(`${how}, a resolved line that stood first in sight`, 'A line on the fence', [was, await topOf(page, 'A line on the fence')]);
        await page.context().close();
      });
    }
  }
}

/**
 * What is read stands still as a new version of the page comes in (moonglass-452): the block read is found again by its
 * words, since `Prose` keeps its elements by their place and gives each the words of another.
 */
async function newVersions(own) {
  const filler = (from, many) => Array.from({ length: many }, (_, n) => `Paragraph ${from + n} of the page about the beds.`);
  const BLOCKS = [
    ...filler(0, 8),
    '## The poles by the shed',
    'The kale by the gate is netted.',
    'The beans along the fence are watered at dusk.',
    '- The first bed is for the chard.\n- The second bed is for leeks.',
    '| Bed | Days |\n| --- | --- |\n| Sorrel | two |\n| Rocket | five |',
    'A line on the gatepost.',
    'The hose is coiled and put away.',
    ...filler(20, 25),
  ];
  const NEW = 'Frost is expected on Thursday night, so the young plants are to be covered with fleece before dark and uncovered once the sun is on them again in the morning.';
  const text = (blocks) => blocks.join('\n\n');
  const put = (...changed) => text(BLOCKS.flatMap((block) => changed.reduce((now, [from, to]) => (now === from ? to : now), block) ?? []));
  const added = (block = NEW, blocks = BLOCKS) => text([...blocks.slice(0, 2), block, ...blocks.slice(2)]);
  /** What is read, the words it is found by, what it is in a new version, and what comes after it. */
  const KINDS = [
    { kind: 'a paragraph', words: 'along the fence', block: BLOCKS[10], changed: 'Most of the beans along the fence are watered at dusk, and once more at dawn where the ground is dry.', without: null, after: 'The first bed' },
    { kind: 'a heading', words: 'The poles by', block: BLOCKS[8], changed: '## The poles by the shed and by the barn', without: null, after: 'The kale by the gate' },
    { kind: 'a list item', words: 'The first bed', block: BLOCKS[11], changed: '- The first bed is for the chard and the spinach.\n- The second bed is for leeks.', without: '- The second bed is for leeks.', after: 'The second bed' },
    { kind: 'a table', words: 'Sorrel', block: BLOCKS[12], changed: '| Bed | Days |\n| --- | --- |\n| Sorrel | three |\n| Rocket | five |', without: null, after: 'A line on the gatepost' },
    { kind: 'a comment in an open thread', words: 'Comment 4 on', block: 'A line on the gatepost.', changed: 'A line on the gatepost, mended since.', long: true },
  ];
  const versions = (one) => [
    ['a paragraph added further up', [added()]],
    ['one taken away further up', [text(BLOCKS.filter((_, at) => at !== 2))]],
    ['the very one read changed', [put([one.block, one.changed])]],
    ...(one.long ? [] : [['the one read taken away', [put([one.block, one.without])], one.after]]),
    ['something changed further down', [put(['Paragraph 30 of the page about the beds.', NEW])]],
    ['two versions one right after the other', [added(), added('And a second one.', [...BLOCKS.slice(0, 2), NEW, ...BLOCKS.slice(2)])]],
  ];
  const box = '[data-under="o"] textarea';
  const start = async (one, { width, bare, putsBack }) => {
    const page = await own({ viewport: { width, height: width > 500 ? 800 : 700 } }, { bare });
    const threads = one.long ? [['o', 'on the gatepost', 12]] : [['o', 'put away']];
    await page.evaluate(({ text, threads, putsBack }) => window.show({ text, putsBack, threads: threads.map((each) => window.thread(...each)) }), { text: text(BLOCKS), threads, putsBack: putsBack ? one.words : undefined });
    await page.waitForTimeout(200);
    await page.$eval('[data-under="o"] > .mg-commented-folded', (line) => line.click());
    await page.waitForSelector(box);
    if (one.long) await page.click('[data-under="o"] .mg-thread-fold');
    await page.fill(box, 'Half an answer');
    await page.$eval(box, (each) => (each.focus({ preventScroll: true }), each.setSelectionRange(4, 4)));
    await page.waitForTimeout(200);
    await page.evaluate(({ words, bare }) => {
      const scroller = bare ? document.scrollingElement : document.querySelector('.mg-commented');
      scroller.scrollTop += window.topOf(words) - 12;
    }, { words: one.words, bare });
    await page.waitForTimeout(200);
    return page;
  };
  const play = (name, one, how, next, watched = one.words) =>
    step(name, async () => {
      const page = await start(one, how);
      // Where another comes in the place of what is read, their blocks are compared.
      const block = watched !== one.words;
      // What began above the view gives its place at the view's top, not out of sight above it.
      const was = await page.evaluate(({ words, block }) => window.topOf(words, block), { words: one.words, block });
      const read = block ? Math.max(was, 0) : was;
      const tops = await page.evaluate(({ words, next, block }) => window.watch(words, next, block), { words: watched, next, block });
      const moved = tops.map((top) => top - read).reduce((most, each) => (Math.abs(each) > Math.abs(most) || Number.isNaN(each) ? each : most), 0);
      const kept = await page.$eval(box, (each) => [each.value, document.activeElement === each, each.selectionStart]);
      said(tops.length > 8 && Math.abs(moved) <= 1 && JSON.stringify(kept) === '["Half an answer",true,4]' && page.errors.length === 0, `${name}: what is read stands still, ${tops.length} frames, at most ${moved.toFixed(0)} px off${page.errors.join('; ')}${JSON.stringify(kept) === '["Half an answer",true,4]' ? '' : ` (the answer: ${JSON.stringify(kept)})`}`);
      await page.context().close();
    });

  for (const width of [1280, 400]) {
    for (const bare of [false, true]) {
      const how = `${width} px, ${bare ? 'the page scrolling' : 'in a box'}`;
      for (const one of KINDS) {
        for (const [what, next, watched] of versions(one)) await play(`${how}, ${one.kind}, ${what}`, one, { width, bare }, next, watched);
      }
    }
    // A reader's own scroll and a press of theirs, in the very moment a version comes in.
    const one = KINDS[0];
    await step(`${width} px, a scroll as a version comes in`, async () => {
      const page = await start(one, { width });
      const read = await page.evaluate((words) => window.topOf(words), one.words);
      const now = await page.evaluate(({ words, next }) => new Promise((done) => {
        requestAnimationFrame(() => {
          document.querySelector('.mg-commented').scrollTop += 40;
          window.again({ text: next });
          setTimeout(() => done(window.topOf(words)), 200);
        });
      }), { words: one.words, next: added() });
      said(Math.abs(now - (read - 40)) <= 1, `${width} px, a reader’s scroll of 40 px as a version comes in is left as it is (${read.toFixed(0)} to ${now.toFixed(0)})`);
      await page.context().close();
    });
    await step(`${width} px, a press as a version comes in`, async () => {
      const page = await start(one, { width });
      const line = '[data-under="o"] > .mg-commented-folded';
      await page.$eval(line, (each) => each.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(200);
      const was = await page.$eval(line, (each) => each.getBoundingClientRect().top);
      await page.evaluate(({ line, next }) => {
        document.querySelector(line).click();
        window.again({ text: next });
      }, { line, next: added() });
      await page.waitForTimeout(300);
      const now = await page.$eval(line, (each) => each.getBoundingClientRect().top);
      said(Math.abs(now - was) <= 1, `${width} px, a line pressed as a version comes in stays where it was (${was.toFixed(0)} to ${now.toFixed(0)})`);
      await page.context().close();
    });
    // The app's own putting back is not done a second time.
    for (const one of KINDS.slice(0, 2)) await play(`${width} px, an app that puts ${one.kind} back itself`, one, { width, bare: false, putsBack: true }, [added()]);
  }
}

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
  said(by.u1.seen === '2 comments, the last by Lin' && by.u2.seen === '1 comment by Sam' && by.u3.seen === '1 comment by you', `seen: "${by.u1.seen}", "${by.u2.seen}", "${by.u3.seen}"`);
  said(by.u1.heard === '“a bare shell”: 2 comments, the last by Lin' && by.u4.heard === '“goes back to the queue”: 1 comment by Konstantina Papadimitriou-Vasquez', `heard whole: ${by.u1.heard} / ${by.u4.heard}`);
  said(by.u4.seen === '1 comment' && by.u5.heard.startsWith('“back to the queue”'), `in a list in a list a long name goes and the count stays ("${by.u4.seen}")`);
  said(lines.every((one) => one.whole && one.tall >= 28 && one.tall < 32 && one.size === '13px' && one.copied === 'none' && one.shape === 'BUTTON false' && (one.room >= one.needs || one.room >= 70)), `every count is whole, every quote has room, each a button 28 px tall at 13 px that is not copied (${lines.map((one) => Math.round(one.room)).join(' ')})`);

  await page.mouse.move(1390, 890);
  await page.click(lineOf('u1'));
  await page.waitForSelector(reply('u1'));
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1390, 890);
  const b = await page.locator(view).boundingBox();
  await pictures.look(page, 'commented-under', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.width), height: Math.min(640, Math.ceil(b.height)) } });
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
  await touch.context().close();

  await onItsOwn();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('commentedunder'));
