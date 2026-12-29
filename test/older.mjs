// A list read at its very top keeps its place as older lines come (moonglass-410), on pages of their own: a real
// MessageList and a real LogView fed by sources worked by hand, some lines 300 px tall. What is measured is where the
// first message (or line) in sight stands in the list, before the older ones come and after the frame they came in.
import { build } from 'esbuild';

/** A page holding one list, its source worked through `window.hand`. */
async function handPage(browser, address, source) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: source }, bundle: true, write: false, loader: { '.css': 'empty' } });
  await page.setContent('<main style="height:480px;width:700px"></main>');
  await page.addStyleTag({ url: address + '/demo.css' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return page;
}

const settle = (page) => page.evaluate(() => new Promise((done) => {
  let left = 12;
  const next = () => (left-- ? requestAnimationFrame(next) : done());
  next();
}));

/** The first of `rows` in `box` whose top is in sight: its key and how far under the list's top it stands. */
const firstSeen = (page, box, rows) => page.evaluate(({ box, rows }) => {
  const top = document.querySelector(box).getBoundingClientRect().top;
  const one = [...document.querySelectorAll(rows)].map((each) => ({ key: each.dataset.key, y: each.getBoundingClientRect().top - top }))
    .sort((a, b) => a.y - b.y).find((each) => each.y >= -0.5);
  return one;
}, { box, rows });

/** Where the line `key` stands under the list's top, or null where it is not drawn. */
const standing = (page, box, rows, key) => page.evaluate(({ box, rows, key }) => {
  const one = [...document.querySelectorAll(rows)].find((each) => each.dataset.key === key);
  return one ? one.getBoundingClientRect().top - document.querySelector(box).getBoundingClientRect().top : null;
}, { box, rows, key });

const px = (y) => (y === null ? 'not drawn' : `${Math.round(y * 10) / 10}`);
const held = (was, now) => now !== null && Math.abs(now - was.y) <= 2;

const messagesSource = `
  import { render, h } from 'preact';
  import { MessageList } from './src/preact/messages.tsx';
  const root = document.querySelector('main');
  const base = new Date(2026, 11, 29, 12).getTime(), DAY = 86_400_000;
  let rows, props, source, heard, more, pending, page;
  const row = (id, at, author) => ({ id, author, name: author, at, text: 'Line ' + id });
  const many = (prefix, count, from) => Array.from({ length: count }, (_, i) => row(prefix + i, from + i * 1000, i % 2 ? 'ben' : 'ana'));
  const draw = () => render(h(MessageList, { source, label: 'Updates', now: base + 3_600_000, ...props,
    parts: (m) => /[a-z-](4|13|22|31)$/.test(m.id) ? h('div', { style: { height: '300px' } }) : null }), root);
  window.hand = {
    open({ asks = false, ...with_ } = {}) {
      render(null, root);
      rows = many('r', 40, base); more = asks; pending = null; page = 0;
      // News above comes with its count, said by a function, which cannot be handed into the page.
      props = with_.news ? { ...with_, newSaid: (n, on) => String(n) + (on ? '+' : '') } : with_;
      source = { messages: () => rows, listen: (one) => { heard = one; return () => {}; }, hasOlder: () => more,
        older: () => new Promise((done) => { pending = done; }) };
      draw();
    },
    /** A hundred older ones: of the same day, the day before, or half of each; \`author\` says who wrote the last. */
    come(of, again = false, author) {
      const start = base - ++page * 200_000;
      const came = of === 'both'
        ? [...many('y' + page + '-', 50, start - DAY), ...many('s' + page + '-', 50, start)]
        : many('o' + page + '-', 100, of === 'before' ? start - DAY : start);
      if (author) came[came.length - 1] = { ...came.at(-1), author, name: author };
      rows = [...came, ...rows];
      more = again;
      const done = pending; pending = null;
      if (done) done(); else heard();
    },
  };
`;

export async function olderMessageChecks(browser, address, said) {
  const page = await handPage(browser, address, messagesSource);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const box = '.mg-messages-list';
  const rows = '.mg-message';
  const hand = async (name, ...args) => {
    await page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
    await settle(page);
  };
  const scrollTo = async (top) => {
    await page.locator(box).evaluate((el, top) => (el.scrollTop = top), top);
    await settle(page);
  };
  const loading = () => page.locator('.mg-messages-older').count();
  const toTop = async (way) => {
    if (way === 'scrollTop') return scrollTo(0);
    if (way === 'wheel') {
      await page.locator(box).hover();
      await page.mouse.wheel(0, -100_000);
      await page.waitForFunction((box) => document.querySelector(box).scrollTop <= 40, box, { timeout: 5000 });
    } else {
      await page.evaluate(() => [...document.querySelectorAll('.mg-message')].at(-1).focus({ preventScroll: true }));
      await page.keyboard.press('Home');
    }
    await settle(page);
  };
  const states = { gone: 'not yet there', there: 'there', again: 'there, moved to 0 again' };
  const days = { same: 'the same day', before: 'the day before', both: 'both days' };

  try {
    for (const way of ['wheel', 'Home', 'scrollTop']) {
      for (const of of Object.keys(days)) {
        for (const state of Object.keys(states)) {
          await hand('open', { asks: state !== 'gone' });
          await toTop(way);
          if (state === 'again') await scrollTo(0);
          const lines = await loading();
          const was = await firstSeen(page, box, rows);
          await hand('come', of);
          const now = await standing(page, box, rows, was.key);
          said(was.key === 'r0' && lines === (state === 'gone' ? 0 : 1) && held(was, now),
            `top by ${way}, a hundred older of ${days[of]}, "Loading earlier messages…" ${states[state]}: ${was.key} at ${px(was.y)}, then ${px(now)}`);
        }
      }
    }

    for (const of of Object.keys(days)) {
      await hand('open', { asks: true });
      const moved = [];
      let right = true;
      for (let round = 0; round < 3; round += 1) {
        await scrollTo(0);
        const was = await firstSeen(page, box, rows);
        await hand('come', of, true);
        const now = await standing(page, box, rows, was.key);
        moved.push(`${was.key} ${px(was.y)} → ${px(now)}`);
        right = right && held(was, now);
      }
      said(right, `three pages of ${days[of]} one after the other: ${moved.join(', ')}`);
    }

    for (const by of [10, 34, 60, 600]) {
      for (const of of Object.keys(days)) {
        for (const state of ['gone', 'there']) {
          await hand('open', { asks: state === 'there' });
          await scrollTo(by);
          const was = await firstSeen(page, box, rows);
          await hand('come', of);
          const now = await standing(page, box, rows, was.key);
          said(held(was, now), `scrolled ${by} px, older of ${days[of]}, the line ${states[state]}: ${was.key} at ${px(was.y)}, then ${px(now)}`);
        }
      }
    }

    // News above: the count and its line, opened at the first of them.
    for (const [news, asks] of [[['r0', 'r20'], true], [['r20'], true], [['r0'], false]]) {
      await hand('open', { asks, news, opensAt: 'new' });
      await scrollTo(0);
      const was = await firstSeen(page, box, rows);
      await hand('come', 'same');
      const now = await standing(page, box, rows, was.key);
      said(held(was, now), `news at ${news.join(' and ')}, at the top, older of the same day: ${was.key} at ${px(was.y)}, then ${px(now)}`);
    }

    for (const of of Object.keys(days)) {
      await hand('open', { asks: true });
      await toTop('Home');
      await hand('come', of);
      const keyed = await page.evaluate(() => document.activeElement?.dataset.key);
      said(keyed === 'r0', `the keyboard on the first message by Home, older of ${days[of]}: it has it still (${keyed})`);

      await hand('open');
      await hand('come', of);
      const off = await page.locator(box).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
      said(off <= 1, `at its foot, older of ${days[of]}: at its foot (${off} px off)`);
    }

    // The first message had, carried on once an older one by the same person stands before it: its top holds.
    for (const look of [undefined, 'channel']) {
      await hand('open', { look, asks: true });
      await scrollTo(0);
      const was = await firstSeen(page, box, rows);
      const wordsAt = () => page.evaluate((box) => document.querySelector('.mg-message[data-key="r0"] .mg-message-words').getBoundingClientRect().top - document.querySelector(box).getBoundingClientRect().top, box);
      const before = await wordsAt();
      await hand('come', 'same', false, 'ana');
      const now = await standing(page, box, rows, was.key);
      const carried = await page.locator('.mg-message[data-key="r0"].is-carried').count();
      const after = now === null ? null : await wordsAt();
      said(held(was, now) && carried === 1, `${look ?? 'the demo’s'} look, the first message carried on once one by its author stands before it: top ${px(was.y)}, then ${px(now)}; its words up by ${after === null ? 'unknown' : px(before - after)} px`);
    }

    said(errors.length === 0, `no page errors on the list read at its top (${errors.join('; ') || 'none'})`);
  } finally {
    await page.close();
  }
}

const logSource = `
  import { render, h } from 'preact';
  import { LogView } from './src/preact/logs.tsx';
  const root = document.querySelector('main');
  let lines, source, heard, more, pending, from;
  const many = (first, count) => Array.from({ length: count }, (_, i) => ({ n: first + i, text: i % 9 === 4 ? Array(400).fill('long').join(' ') : 'Line ' + (first + i) }));
  window.hand = {
    open({ asks = false } = {}) {
      render(null, root);
      from = 1000; lines = many(from, 60); more = asks; pending = null;
      source = { lines: () => lines, listen: (one) => { heard = one; return () => {}; }, hasEarlier: () => more,
        earlier: () => new Promise((done) => { pending = done; }) };
      render(h(LogView, { source, label: 'Run' }), root);
    },
    come(again = false) {
      from -= 100;
      lines = [...many(from, 100), ...lines];
      more = again;
      const done = pending; pending = null;
      if (done) done(); else heard();
    },
  };
`;

export async function earlierLineChecks(browser, address, said) {
  const page = await handPage(browser, address, logSource);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const box = '.mg-log-lines';
  const rows = '.mg-log-line[data-kind="line"]';
  const hand = async (name, ...args) => {
    await page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
    await settle(page);
  };
  const scrollTo = async (top) => {
    await page.locator(box).evaluate((el, top) => (el.scrollTop = top), top);
    await settle(page);
  };
  const states = { gone: 'not yet there', there: 'there', again: 'there, moved to 0 again' };

  try {
    for (const state of Object.keys(states)) {
      await hand('open', { asks: state !== 'gone' });
      await scrollTo(0);
      if (state === 'again') await scrollTo(0);
      const reading = await page.locator('.mg-log-said[role="status"]').count();
      const was = await firstSeen(page, box, rows);
      await hand('come');
      const now = await standing(page, box, rows, was.key);
      said(was.key === '1000' && reading === (state === 'gone' ? 0 : 1) && held(was, now),
        `a log at its very top, a hundred earlier lines, "Reading earlier lines…" ${states[state]}: line ${was.key} at ${px(was.y)}, then ${px(now)}`);
    }

    await hand('open', { asks: true });
    const moved = [];
    let right = true;
    for (let round = 0; round < 3; round += 1) {
      await scrollTo(0);
      const was = await firstSeen(page, box, rows);
      await hand('come', true);
      const now = await standing(page, box, rows, was.key);
      moved.push(`${was.key} ${px(was.y)} → ${px(now)}`);
      right = right && held(was, now);
    }
    said(right, `three pages of earlier lines one after the other: ${moved.join(', ')}`);
    said(errors.length === 0, `no page errors on the log read at its top (${errors.join('; ') || 'none'})`);
  } finally {
    await page.close();
  }
}
