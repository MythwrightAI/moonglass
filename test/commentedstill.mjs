// What one reads stays in place as a new version of the page comes in, with the comments beside the page (the margin) or
// listed after it (moonglass-453), on a page of its own, at 1280 and 400 px, in a box that scrolls and with the window
// scrolling: a paragraph put in or taken away further up, the block read changed or taken away, two versions at once, the
// line of the list that is read, an app that puts the words back itself, a scroll as a version comes in, a comment opened,
// sent and closed, what grows above held by the browser as ever, its anchoring given back, each layout to each, and code
// the app draws in its page.
//
//   node test/commentedstill.mjs      needs no server

import { launch, reporter } from '../src/check/browser.mjs';
import { ownBundle } from './commentedown.mjs';

const { said, end } = reporter();
const browser = await launch();

/** Each thing told apart from the last by a sentence of its own, so that one failing does not leave the rest unsaid. */
async function step(name, run) {
  try {
    await run();
  } catch (error) {
    said(false, `${name}: ${error.message.split('\n').slice(0, 2).join(' ')}`);
  }
}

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
const TWICE = [added(), added('And a second one.', [...BLOCKS.slice(0, 2), NEW, ...BLOCKS.slice(2)])];

/** What is read, the words it is found by, what it is in a new version, and what comes after it. */
const KINDS = [
  { kind: 'a paragraph', words: 'along the fence', block: BLOCKS[10], changed: 'Most of the beans along the fence are watered at dusk, and once more at dawn where the ground is dry.', without: null, after: 'The first bed' },
  { kind: 'a heading', words: 'The poles by', block: BLOCKS[8], changed: '## The poles by the shed and by the barn', without: null, after: 'The kale by the gate' },
  { kind: 'a list item', words: 'The first bed', block: BLOCKS[11], changed: '- The first bed is for the chard and the spinach.\n- The second bed is for leeks.', without: '- The second bed is for leeks.', after: 'The second bed' },
  { kind: 'a table', words: 'Sorrel', block: BLOCKS[12], changed: '| Bed | Days |\n| --- | --- |\n| Sorrel | three |\n| Rocket | five |', without: null, after: 'A line on the gatepost' },
];
const versions = (one) => [
  ['a paragraph added further up', [added()]],
  ['one taken away further up', [text(BLOCKS.filter((_, at) => at !== 2))]],
  ['the very one read changed', [put([one.block, one.changed])], undefined, true],
  ['the one read taken away', [put([one.block, one.without])], one.after],
  ['something changed further down', [put(['Paragraph 30 of the page about the beds.', NEW])]],
  ['two versions one right after the other', TWICE],
];

/** The box of the one thread opened, in the margin or held at the foot of the list. */
const BOX = '.mg-commented-margin .mg-thread-reply textarea';
const LINE = (words) => `.mg-commented-list .mg-commented-line:has(q:text-is("${words}"))`;
const KEPT = '["Half an answer",true,4]';
const settle = (page) => page.waitForTimeout(250);
const anchoring = (page) => page.evaluate(() => [document.scrollingElement, document.getElementById('box'), document.querySelector('.mg-commented')].map((one) => one?.style.overflowAnchor ?? '').join(''));
const furthest = (tops, read) => tops.map((top) => top - read).reduce((most, each) => (Math.abs(each) > Math.abs(most) || Number.isNaN(each) ? each : most), 0);
const readAt = (page, words, at = 12) => page.evaluate(({ words, at }) => (window.scroller().scrollTop += window.topOf(words) - at), { words, at });

const sizes = (width) => ({ width, height: width > 500 ? 800 : 700 });

/** A page with one thread far below what is read, opened, half an answer written in it, and read at `words`. */
async function start(own, { layout, width, bare, words, putsBack, more = {} }) {
  const page = await own({ viewport: sizes(width) }, { bare });
  await page.evaluate(({ layout, text, putsBack, more }) => window.show({ layout, text, putsBack, ...more, threads: [window.thread('o', 'put away')] }), { layout, text: text(BLOCKS), putsBack, more });
  await settle(page);
  if (layout === 'list') await page.click(LINE('put away'));
  else await page.$eval('.mg-thread[data-thread-id="o"]', (card) => card.click());
  await page.fill(BOX, 'Half an answer');
  await page.$eval(BOX, (each) => (each.focus({ preventScroll: true }), each.setSelectionRange(4, 4)));
  await settle(page);
  await readAt(page, words);
  await settle(page);
  return page;
}

/** Plays `next`, and says whether what is read stood still in every frame, the answer and the anchoring as they were. */
async function played(page, name, { words, next, watched = words, changed = false, off = 'nothing', under = false }) {
  // Where another comes in the place of what is read, or it has new words, the blocks are compared; what began above the
  // view gives its place at the view's top, not out of sight above it.
  const block = changed || watched !== words;
  const was = await page.evaluate(({ words, block }) => window.topOf(words, block), { words, block });
  const read = watched !== words ? Math.max(was, 0) : was;
  const tops = await page.evaluate(({ words, next, block }) => window.watch(words, next, block), { words: watched, next, block });
  const moved = furthest(tops, read);
  const kept = off === 'nothing' ? await page.$eval(BOX, (each) => JSON.stringify([each.value, document.activeElement === each, each.selectionStart])) : KEPT;
  await settle(page);
  // Under its words the part's own box keeps its anchoring off as long as it is so.
  const left = under ? '' : await anchoring(page);
  said(tops.length > 8 && Math.abs(moved) <= 1 && kept === KEPT && left === '' && page.errors.length === 0, `${name}: what is read stands still, ${tops.length} frames, at most ${moved.toFixed(0)} px off${kept === KEPT ? '' : ` (the answer: ${kept})`}${left === '' ? '' : ` (anchoring left at ${left})`}${page.errors.join('; ')}`);
}

async function table(own) {
  for (const layout of ['margin', 'list']) {
    for (const width of [1280, 400]) {
      for (const bare of [false, true]) {
        const how = `${layout}, ${width} px, ${bare ? 'the window scrolling' : 'in a box'}`;
        for (const one of KINDS) {
          for (const [what, next, watched, changed] of versions(one)) {
            const name = `${how}, ${one.kind}, ${what}`;
            await step(name, async () => {
              const page = await start(own, { layout, width, bare, words: one.words });
              await played(page, name, { words: one.words, next, watched, changed });
              // The comment still stands beside its words.
              if (layout === 'margin') {
                const apart = await page.evaluate(() => document.querySelector('.mg-thread[data-thread-id="o"]').getBoundingClientRect().top - window.topOf('put away'));
                said(Math.abs(apart) <= 2, `${name}: the comment stands beside its words (${apart.toFixed(0)} px apart)`);
              }
              await page.context().close();
            });
          }
        }
        for (const one of KINDS.slice(0, 2)) {
          const name = `${how}, an app that puts ${one.kind} back itself`;
          await step(name, async () => {
            const page = await start(own, { layout, width, bare, words: one.words, putsBack: one.words });
            await played(page, name, { words: one.words, next: [added()] });
            await page.context().close();
          });
        }
      }
    }
  }
}

/** Thirty-three threads, so that one reads the list far after the page: the fifth line of it. */
async function listLines(own) {
  const numbers = [...Array(8).keys(), ...Array.from({ length: 25 }, (_, n) => 20 + n)];
  const threads = numbers.map((n) => [`p${n}`, `Paragraph ${n} of`]);
  const READ = 'Paragraph 4 of';
  const NEXT = 'Paragraph 5 of';
  const without = (n) => put([`Paragraph ${n} of the page about the beds.`, null]);
  const cases = [
    ['a paragraph added further up', [added()]],
    ['one taken away further up', [text(BLOCKS.filter((_, at) => at !== 9))]],
    ['two versions one right after the other', TWICE],
    ['the words of a line further up taken away', [without(1)]],
    ['the words of the line read taken away', [without(4)], NEXT],
    ['the thread read gone with a new version', [{ text: added(), drop: 'p4' }], NEXT],
  ];
  for (const width of [1280, 400]) {
    for (const bare of [false, true]) {
      for (const [what, next, watched = READ] of cases) {
        const name = `list, ${width} px, ${bare ? 'the window scrolling' : 'in a box'}, reading a line, ${what}`;
        await step(name, async () => {
          const page = await own({ viewport: sizes(width) }, { bare });
          await page.evaluate(({ text, threads }) => window.show({ layout: 'list', text, threads: threads.map((each) => window.thread(...each)) }), { text: text(BLOCKS), threads });
          await settle(page);
          await readAt(page, `line:${READ}`);
          await settle(page);
          const read = await page.evaluate((words) => window.topOf(words), `line:${READ}`);
          const tops = await page.evaluate(({ words, next }) => {
            const again = window.again;
            window.again = (more) => (more.drop && window.drop(more.drop), again({ text: more.text }));
            return window.watch(words, next);
          }, { words: `line:${watched}`, next });
          const moved = furthest(tops, read);
          const left = await anchoring(page);
          said(tops.length > 8 && Math.abs(moved) <= 1 && left === '' && page.errors.length === 0, `${name}: the line stays where it is, at most ${moved.toFixed(0)} px off${left === '' ? '' : ` (anchoring left at ${left})`}${page.errors.join('; ')}`);
          await page.context().close();
        });
      }
    }
  }
}

async function around(own) {
  for (const layout of ['margin', 'list']) {
    for (const width of [1280, 400]) {
      for (const bare of [false, true]) {
        const how = `${layout}, ${width} px, ${bare ? 'the window scrolling' : 'in a box'}`;
        const words = 'along the fence';

        await step(`${how}, a scroll as a version comes in`, async () => {
          const page = await start(own, { layout, width, bare, words });
          const scrolled = (sameFrame) => page.evaluate(({ words, next, sameFrame }) => new Promise((done) => {
            requestAnimationFrame(() => {
              const read = window.topOf(words);
              window.scroller().scrollTop += 40;
              const come = () => (window.again({ text: next }), setTimeout(() => done(window.topOf(words) - (read - 40)), 250));
              if (sameFrame) come();
              else requestAnimationFrame(() => requestAnimationFrame(come));
            });
          }), { words, next: sameFrame ? text(BLOCKS) : added(), sameFrame });
          const told = await scrolled(false);
          said(Math.abs(told) <= 1, `${how}: a reader’s scroll a frame before a version comes in is left as it is (${told.toFixed(0)} px off)`);
          const same = await scrolled(true);
          // Not yet told of by a scroll event, it may be lost: no more than it, and never anything else.
          said(Math.abs(same) <= 1 || Math.abs(same - 40) <= 1, `${how}: in the very frame of a version it is left, or lost and no more (${same.toFixed(0)} px of 40)`);
          await page.context().close();
        });

        await step(`${how}, a comment opened, sent and closed`, async () => {
          const page = await start(own, { layout, width, bare, words });
          // With the comment's box in sight, so that writing in it scrolls nothing by itself.
          await readAt(page, 'put away', 200);
          await settle(page);
          // Where each block stands in the page, and any scroll a script makes: the browser's own, keeping the caret in
          // sight or a shorter page filled, is as ever.
          await page.evaluate(() => {
            const own = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
            window.scrolls = 0;
            Object.defineProperty(Element.prototype, 'scrollTop', { ...own, set(to) { window.scrolls += 1; own.set.call(this, to); } });
          });
          const tops = () => page.evaluate(() => [window.scrolls, ...[...document.querySelectorAll('.mg-prose > *')].map((one) => Math.round(one.getBoundingClientRect().top + window.scroller().scrollTop))].join());
          await page.fill(BOX, '');
          const was = await tops();
          const moved = [];
          const note = async (what) => (await settle(page), (await tops()) === was || moved.push(what));
          await page.fill(BOX, 'One\nTwo\nThree\nFour');
          await note('written');
          await page.press(BOX, 'Enter');
          await note('sent');
          if (layout === 'list') await page.$eval(LINE('put away'), (line) => line.click());
          else await page.keyboard.press('Escape');
          await note('closed');
          if (layout === 'list') await page.$eval(LINE('put away'), (line) => line.click());
          else await page.$eval('.mg-thread[data-thread-id="o"]', (card) => card.click());
          await note('opened');
          said(moved.length === 0 && (await anchoring(page)) === '' && page.errors.length === 0, `${how}: a comment written, sent, closed and opened moves nothing of the page (${moved.join(', ') || 'none'})`);
          await page.context().close();
        });

        await step(`${how}, a picture that loads above`, async () => {
          const page = await start(own, { layout, width, bare, words, more: { picture: true } });
          const read = await page.evaluate((words) => window.topOf(words), words);
          await page.$eval('#picture', (one) => (one.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="200"/>'));
          await settle(page);
          // At 400 px the margin leaves the page a column the browser's own anchoring does no better with than ever.
          const held = (await page.evaluate((words) => window.topOf(words), words)) - read;
          const kept = await anchoring(page);
          said(Math.abs(held) <= 1 && kept === '', `${how}: a picture that loads above is held by the browser as ever (${held.toFixed(0)} px off)`);
          await played(page, `${how}, then a version after the picture`, { words, next: [added()] });
          await page.context().close();
        });

        await step(`${how}, as the part goes while a version is on its way`, async () => {
          const page = await start(own, { layout, width, bare, words });
          await page.evaluate((next) => (window.again({ text: next }), new Promise((done) => queueMicrotask(() => (window.gone(), done())))), added());
          await settle(page);
          said((await anchoring(page)) === '' && page.errors.length === 0, `${how}: the anchoring is given back as the part goes`);
          await page.context().close();
        });
      }

      // The window scrolls, so that something of the app's may grow above the page.
      const how = `${layout}, ${width} px`;
      await step(`${how}, something of the app’s grows above the page`, async () => {
        const page = await start(own, { layout, width, bare: true, words: 'along the fence' });
        const read = await page.evaluate(() => window.topOf('along the fence'));
        await page.evaluate(() => {
          const banner = document.body.insertBefore(document.createElement('div'), document.getElementById('box'));
          banner.style.height = '90px';
        });
        await settle(page);
        const held = (await page.evaluate(() => window.topOf('along the fence'))) - read;
        said(Math.abs(held) <= 1, `${how}: what grows above the page is held by the browser as ever (${held.toFixed(0)} px off)`);
        await played(page, `${how}, then a version after it grew`, { words: 'along the fence', next: [added()] });
        await page.context().close();
      });

      // Where the browser holds nothing, what grew has moved the words: a version leaves them where they are then.
      await step(`${how}, what grew with no anchoring`, async () => {
        const page = await start(own, { layout, width, bare: true, words: 'along the fence' });
        await page.evaluate(() => {
          document.head.appendChild(document.createElement('style')).textContent = 'html, body, body * { overflow-anchor: none }';
          const banner = document.body.insertBefore(document.createElement('div'), document.getElementById('box'));
          banner.style.height = '90px';
        });
        await settle(page);
        await played(page, `${how}, a version after words moved by what grew above`, { words: 'along the fence', next: [added()] });
        await page.context().close();
      });
    }
  }
}

/** Below the page's end, where only a margin taller than the page reaches, nothing is held. */
async function belowThePage(own) {
  for (const width of [1280, 400]) {
    await step(`margin, ${width} px, below the page`, async () => {
      const page = await own({ viewport: sizes(width) });
      await page.evaluate(() => window.show({ layout: 'margin', text: Array.from({ length: 10 }, (_, n) => `Paragraph ${n} of the page about the beds.`).join('\n\n'), threads: Array.from({ length: 40 }, (_, n) => window.thread('t' + n, 'Paragraph 9 of')) }));
      await settle(page);
      const scroll = await page.$eval('.mg-commented', (one) => ((one.scrollTop = one.scrollHeight), one.scrollTop));
      await settle(page);
      await page.evaluate(() => window.again({ text: Array.from({ length: 11 }, (_, n) => `Paragraph ${n} of the page about the beds.`).join('\n\n') }));
      await settle(page);
      const now = await page.$eval('.mg-commented', (one) => one.scrollTop);
      said(scroll > 1000 && (await anchoring(page)) === '' && page.errors.length === 0, `margin, ${width} px: read below the page’s end, a version leaves the anchoring on and nothing fails (${scroll.toFixed(0)} to ${now.toFixed(0)})`);
      await page.context().close();
    });
  }
}

async function layouts(own) {
  const words = 'along the fence';
  for (const from of ['margin', 'list', 'under']) {
    for (const to of ['margin', 'list', 'under']) {
      if (from === to) continue;
      for (const bare of [false, true]) {
        const name = `from ${from} to ${to}, ${bare ? 'the window scrolling' : 'in a box'}`;
        await step(name, async () => {
          const page = await own({ viewport: { width: 1280, height: 800 } }, { bare });
          await page.evaluate(({ from, text }) => window.show({ layout: from, text, threads: [window.thread('o', 'Paragraph 40 ')] }), { from, text: text(BLOCKS) });
          await settle(page);
          await readAt(page, words, 200);
          await settle(page);
          await page.evaluate((to) => window.again({ layout: to }), to);
          await settle(page);
          await readAt(page, words);
          await settle(page);
          // Under its words the part's own box keeps its anchoring off by its sheet and the code both.
          const was = await anchoring(page);
          await played(page, name, { words, next: [added()], off: 'no box', under: to === 'under' });
          if (to !== 'under') said(was === '', `${name}: nothing of the layout before keeps the anchoring off (${was || 'on'})`);
          await page.context().close();
        });
      }
    }
  }
}

/** Two pieces of code the app draws, their lines numbered alike: one reads the second, which is not taken for the first. */
async function ownCode(own) {
  const code = (name) => '```beds\n' + Array.from({ length: 20 }, (_, n) => `${name}(${n})`).join('\n') + '\n```';
  const blocks = [...filler(0, 8), code('water'), ...filler(8, 8), code('weed'), ...filler(20, 25)];
  const words = 'weed(6)';
  for (const layout of ['margin', 'list', 'under']) {
    for (const width of [1280, 400]) {
      const name = `${layout}, ${width} px, reading code the app draws`;
      await step(name, async () => {
        const page = await own({ viewport: sizes(width) });
        await page.evaluate(({ layout, text }) => window.show({ layout, text, threads: [window.thread('o', 'Paragraph 40 ')] }), { layout, text: text(blocks) });
        await settle(page);
        await readAt(page, words);
        await settle(page);
        const read = await page.evaluate((words) => window.topOf(words), words);
        const tops = await page.evaluate(({ words, next }) => window.watch(words, next), { words, next: [added(NEW, blocks)] });
        const moved = furthest(tops, read);
        said(Math.abs(read - 12) <= 1 && tops.length > 8 && Math.abs(moved) <= 1 && page.errors.length === 0, `${name}: the line read stays where it is, at most ${moved.toFixed(0)} px off${page.errors.join('; ')}`);
        await page.context().close();
      });
    }
  }
}

try {
  const own = await ownBundle(browser);
  await table(own);
  await listLines(own);
  await around(own);
  await belowThePage(own);
  await layouts(own);
  await ownCode(own);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('commentedstill'));
