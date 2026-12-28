// What stands over a box being written in stands still (moonglass-401): the composer measures itself without giving up
// its room, so a letter taken away moves nothing and a line added or taken away moves what follows its foot once, by as
// much as the box changed. Over a message list, a log, a table that follows its end, an app's own scroller and a page that
// scrolls as a whole, each mounted by itself on the demo's page. Places are read after the frame: a read inside
// requestAnimationFrame comes before that frame's ResizeObservers, which are what put a list at its foot.
//
//   node test/composerstill.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const { said, end } = reporter();
const address = await ownPage();
const browser = await launch();

const SIX = ['One', 'two', 'three', 'four', 'five', 'six'].join('\n');
const LONG = Array.from({ length: 6 }, (_, at) => `Line ${at + 1} has a few words in it, enough to go round`).join('\n');

/** Mounts a surface over a composer, or a page with the composer at its foot, and reads it. */
function prepare() {
  const { preact, jsx, kit } = window.moonglassParts;
  const host = document.body.appendChild(document.createElement('div'));
  host.id = 'still';
  const h = (type, props) => jsx.jsx(type, props);
  const rows = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, n: i, author: 'a', name: 'Alice', title: `Row ${i}`, at: 1700000000000 + i * 1000, text: `Line ${i}` }));
  const own = () => rows.map((one) => h('div', { class: 'still-line', style: { padding: '2px 8px' }, children: one.text }));
  const surfaces = {
    messages: () => h(kit.MessageList, { source: { messages: () => rows }, label: 'Messages' }),
    log: () => h(kit.LogView, { source: { lines: () => rows.map((one) => ({ n: one.n, text: one.text })) }, label: 'Log' }),
    table: () => h(kit.TableView, { follow: true, label: 'Rows', source: { fields: [{ id: 'title', label: 'Title', kind: 'text' }], count: () => rows.length, read: (from, to) => rows.slice(from, to) } }),
    own: () => h('div', { class: 'still-own', style: { flex: '1', minHeight: '0', overflow: 'auto' }, children: own() }),
    // Without the browser's scroll anchoring, which some browsers have none of and the kit's own lists turn off: with it,
    // Chromium puts a plain scroller back itself.
    bare: () => h('div', { class: 'still-own', style: { flex: '1', minHeight: '0', overflow: 'auto', overflowAnchor: 'none' }, children: own() }),
  };
  const frames = (count = 4) => new Promise((done) => {
    const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : done());
    next(count);
  });
  let scroller;
  let item;
  let events = 0;
  let recording = null;
  const counted = () => (events += 1);
  const field = () => host.querySelector('textarea');
  const read = () => ({ y: item?.isConnected ? item.getBoundingClientRect().top : null, st: scroller.scrollTop, box: host.querySelector('.mg-composer').getBoundingClientRect().height });
  window.still = {
    frames,
    read,
    async mount({ surface, width = 600, anchorless = false, ...props }) {
      scroller?.removeEventListener('scroll', counted);
      preact.render(null, host);
      host.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:640px;z-index:99999;background:var(--mg-bg);display:flex;flex-direction:column`;
      const box = h(kit.Composer, { onSend: () => false, ...props });
      if (surface === 'page') {
        host.style.cssText += `;display:block;overflow:auto${anchorless ? ';overflow-anchor:none' : ''}`;
        preact.render(h('div', { children: [own(), box] }), host);
      } else {
        // Placed, for the table, which fills what holds it.
        preact.render(h(preact.Fragment, { children: [h('div', { style: { position: 'relative', flex: '1', minHeight: '0', display: 'flex', flexDirection: 'column' }, children: surfaces[surface]() }), box] }), host);
      }
      await frames(6);
      const inner = surface === 'page' ? host : { messages: '.mg-messages-list', log: '.mg-log-lines', own: '.still-own', bare: '.still-own' }[surface];
      scroller = typeof inner === 'object' ? inner : inner ? host.querySelector(inner) : [...host.querySelectorAll('*')].find((one) => /auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight + 100);
      scroller.addEventListener('scroll', counted, { passive: true });
      scroller.scrollTop = scroller.scrollHeight;
      await frames(6);
    },
    async up(px) {
      scroller.scrollTop -= px;
      await frames(6);
    },
    /** The line followed from here on: the lowest one whole in sight, over the box. */
    async watch() {
      const room = scroller.getBoundingClientRect();
      const foot = Math.min(room.bottom, host.querySelector('.mg-composer').getBoundingClientRect().top);
      const found = [...scroller.querySelectorAll('.mg-message, .mg-log-line, .still-line, [role="row"]')].map((one) => ({ one, at: one.getBoundingClientRect() })).filter(({ at }) => at.height && at.top >= room.top && at.bottom <= foot + 0.5);
      item = found.sort((a, b) => b.at.bottom - a.at.bottom)[0]?.one;
      await frames(2);
      events = 0;
      const was = { ...read(), tall: field().offsetHeight };
      const list = [];
      recording = list;
      const channel = new MessageChannel();
      let early;
      channel.port1.onmessage = () => {
        list.push({ early, after: read() });
        if (recording === list) requestAnimationFrame(tick);
      };
      const tick = () => {
        early = read();
        channel.port2.postMessage(0);
      };
      requestAnimationFrame(tick);
      await frames(2);
      return was;
    },
    async seen() {
      await frames(6);
      const list = recording;
      recording = null;
      return { list, events, ...read(), max: scroller.scrollHeight - scroller.clientHeight };
    },
    /** How tall the field is, how tall its words are in a copy of it, and what was left on it. */
    field() {
      const area = field();
      const copy = area.cloneNode();
      copy.removeAttribute('data-full');
      copy.style.cssText = `position:absolute;visibility:hidden;height:auto;min-height:0;flex:none;width:${getComputedStyle(area).width};max-height:${getComputedStyle(area).maxHeight}`;
      area.after(copy);
      copy.value = area.value;
      const need = copy.scrollHeight;
      copy.remove();
      return { wide: Boolean(area.closest('[data-wide]')), tall: area.clientHeight, need, full: area.hasAttribute('data-full'), over: area.scrollHeight > area.clientHeight + 1, margin: area.style.marginBottom, own: getComputedStyle(area).marginBottom, top: area.scrollTop };
    },
  };
}

const near = (a, b) => Math.abs(a - b) <= 1;
const places = (list, when) => [...new Set(list.map((one) => (one[when].y === null ? 'gone' : Math.round(one[when].y * 10) / 10)))];

try {
  const errors = [];
  const open = async (ratio) => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: ratio });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}/?still&tier=full`);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await waitForBadge(page, '.line-badge');
    await page.evaluate(prepare);
    return page;
  };
  const call = (page, name, ...args) => page.evaluate(([name, args]) => window.still[name](...args), [name, args]);
  const caretAtEnd = (page, back = 0) => page.locator('#still textarea').evaluate((area, back) => {
    area.focus();
    area.setSelectionRange(area.value.length - back, area.value.length - back);
  }, back);

  /**
   * How far down the line followed is to be on the screen after the box is `dh` taller. At the foot of what follows it,
   * it goes up with the box. Read above, it stands still, but where the box grown shorter brings the foot above it, or,
   * for what follows its foot, within `slack` px of it, which counts as at the foot.
   */
  const moved = (follows, slack, up, dh) => {
    if (follows && !up) return -dh;
    const left = up + dh;
    return left < 0 || (follows && dh < 0 && left <= slack) ? -left : 0;
  };
  /** One thing done to the box. */
  const step = async (page, name, { follows, slack = 0, up = 0, letter = false, act, show = false, caret = false }) => {
    const was = await call(page, 'watch');
    await act();
    const straight = await page.evaluate(() => window.still.read().st);
    const now = await call(page, 'seen');
    const box = await call(page, 'field');
    const y = places(now.list, 'after');
    const dh = now.box - was.box;
    // A page scrolled as a whole is moved by the browser as far as the caret needs, where a line is added: up, and no
    // further than the box grew.
    const went = now.y - was.y;
    const right = caret && dh > 0 ? went <= 0.5 && went >= -dh - 0.5 : near(went, moved(follows, slack, up, dh));
    const still = letter ? now.events === 0 && near(straight, was.st) && near(now.st, was.st) && y.length === 1 : y.length <= 2 && now.events <= 1 && right && (!(follows && !up) || near(now.st, now.max));
    // Widened, the field takes the room left, however few its words.
    const fits = box.margin === '' && (box.full ? box.over : !box.over && (box.wide ? box.tall >= box.need : near(box.tall, box.need)));
    said(still && fits, `${name}: scroll ${was.st.toFixed(1)} → ${now.st.toFixed(1)} (${straight.toFixed(1)} straight after), ${now.events} scroll events, line at ${y.join(' → ')}, box ${(now.box - was.box).toFixed(1)} px, field ${box.tall} of ${box.need}${box.full ? ' full' : ''}${box.margin ? `, margin left ${box.margin}` : ''}`);
    if (show) {
      console.log('      frame | read in requestAnimationFrame | read after the frame');
      console.log(`      before | ${was.y.toFixed(1)} | ${was.y.toFixed(1)}`);
      now.list.slice(0, 7).forEach((one, at) => console.log(`      ${at + 1} | ${one.early.y?.toFixed(1)} | ${one.after.y?.toFixed(1)}`));
    }
    return { was, now, box };
  };

  const press = (page, key) => () => page.keyboard.press(key);
  /** Every change made to a box over one surface, at its foot, a little above it and far above. */
  // `slack` is what each counts as at its foot: a list of messages 24 px, a log 4, a table half a row.
  const all = async (page, label, mount, { follows = false, slack = 24, show = false, only } = {}) => {
    // A page scrolled as a whole is taken back to its box by the browser as soon as one writes in it: only its foot.
    for (const up of mount.surface === 'page' ? [0] : [0, 40, 600]) {
      const at = up ? `${label}, ${up} px up` : `${label}, at its foot`;
      const set = async (initial) => {
        await call(page, 'mount', { ...mount, initial });
        if (up) await call(page, 'up', up);
        await caretAtEnd(page);
      };
      const done = { follows, slack, up, show: show && up !== 600, caret: mount.surface === 'page' };
      const run = (name) => !only || only.includes(name);
      if (run('letter')) {
        await set(SIX);
        await step(page, `${at}: a letter taken away`, { ...done, letter: true, act: press(page, 'Backspace') });
      }
      if (run('line')) {
        await set(`${SIX}\n`);
        await step(page, `${at}: a line taken away`, { ...done, act: press(page, 'Backspace') });
      }
      if (run('selection')) {
        await set(SIX);
        await page.locator('#still textarea').evaluate((area) => area.setSelectionRange(area.value.indexOf('\nfour'), area.value.length));
        await step(page, `${at}: three lines selected and taken away`, { ...done, act: press(page, 'Backspace') });
      }
      if (run('enter')) {
        await set(SIX);
        await step(page, `${at}: a line added by Shift+Enter`, { ...done, act: press(page, 'Shift+Enter') });
      }
      if (run('wrap')) {
        await set(SIX);
        await step(page, `${at}: a line added by words that wrap`, {
          ...done,
          show: false,
          act: async () => {
            const tall = () => page.locator('#still textarea').evaluate((area) => area.offsetHeight);
            const was = await tall();
            for (let words = 0; words < 60 && (await tall()) === was; words += 1) await page.keyboard.type(' word');
          },
        });
      }
    }
  };

  const page = await open(1);
  await all(page, 'messages, plain', { surface: 'messages' }, { follows: true, show: true });
  await all(page, 'messages, bar', { surface: 'messages', layout: 'bar' }, { follows: true, only: ['letter', 'line', 'enter'] });
  await all(page, 'messages, bar made wide', { surface: 'messages', layout: 'bar', wide: true }, { follows: true, only: ['letter', 'line'] });
  await all(page, 'messages, glass', { surface: 'messages', look: 'glass' }, { follows: true, only: ['letter', 'line', 'enter'] });
  await all(page, 'log', { surface: 'log' }, { follows: true, slack: 4 });
  await all(page, 'table that follows its end', { surface: 'table' }, { follows: true, slack: 16 });
  await all(page, "an app's own scroller", { surface: 'own' });
  await all(page, 'a page that scrolls as a whole', { surface: 'page' });
  await all(page, "an app's own scroller with no scroll anchoring", { surface: 'bare' }, { only: ['letter', 'line', 'selection'] });
  await all(page, 'a page with no scroll anchoring', { surface: 'page', anchorless: true }, { only: ['letter', 'line', 'selection'] });

  // As tall as it goes and scrolled in itself: where it is scrolled to is kept, and so is what is over it.
  for (const layout of ['inline', 'bar']) {
    for (const look of layout === 'bar' ? ['plain'] : ['plain', 'glass']) {
      await call(page, 'mount', { surface: 'messages', layout, look, rows: 4, wide: layout === 'bar', initial: Array.from({ length: 40 }, (_, at) => `line ${at}`).join('\n') });
      const line = await page.locator('#still textarea').evaluate((area) => {
        area.focus();
        const at = area.value.indexOf('line 6') + 6;
        area.setSelectionRange(at, at);
        // The caret's line the second in sight, so that the browser has no need to scroll to it.
        area.scrollTop = 5 * parseFloat(getComputedStyle(area).lineHeight);
        return area.scrollTop;
      });
      const { box } = await step(page, `${layout} ${look}, the box full: a letter taken away`, { follows: true, letter: true, act: press(page, 'Backspace') });
      said(box.full && box.top === line, `${layout} ${look}, the box full: it stays scrolled to ${box.top} of ${line} in itself`);
    }
  }

  // A margin the app gave the field is its own again afterwards.
  await page.addStyleTag({ content: '#still.margined textarea { margin-bottom: 7px }' });
  await page.locator('#still').evaluate((host) => host.classList.add('margined'));
  await call(page, 'mount', { surface: 'messages', initial: SIX });
  await caretAtEnd(page);
  const margined = await step(page, "a margin of the app's own: a letter taken away", { follows: true, letter: true, act: press(page, 'Backspace') });
  said(margined.box.own === '7px' && margined.box.margin === '', `the margin of the app's own is as it was (${margined.box.own}), none in the style attribute`);
  await page.locator('#still').evaluate((host) => host.classList.remove('margined'));

  // Narrower and wider with six lines in it: the box as tall as its words, what follows at its foot there, what is read still.
  for (const surface of ['messages', 'own', 'page']) {
    for (const up of [0, 600]) {
      // Rows enough that the narrow box, its lines wrapped, is not yet full.
      await call(page, 'mount', { surface, initial: LONG, rows: 16 });
      if (up) await call(page, 'up', up);
      for (const width of [330, 600]) {
        const was = await call(page, 'watch');
        await page.locator('#still').evaluate((host, width) => (host.style.width = `${width}px`), width);
        const now = await call(page, 'seen');
        const box = await call(page, 'field');
        const follows = surface === 'messages' && !up;
        // A scroller nothing follows keeps its place, but where the box grown or shrunk brings its end above it.
        const right = follows ? near(now.st, now.max) : up ? now.list.every((one) => near(one.after.st, was.st)) : now.st <= was.st + 1;
        said(right && box.margin === '' && near(box.tall, box.need) && !box.full, `${surface}${up ? `, ${up} px up` : ', at its foot'}, ${width} px wide: scroll ${was.st.toFixed(1)} → ${now.st.toFixed(1)}, field ${box.tall} of ${box.need}`);
      }
    }
  }
  await page.close();

  // Lines of fractional height, at a device ratio of 1.25.
  const fine = await open(1.25);
  await all(fine, 'ratio 1.25, plain', { surface: 'messages' }, { follows: true });
  await all(fine, 'ratio 1.25, bar', { surface: 'messages', layout: 'bar' }, { follows: true, only: ['letter', 'line'] });
  await all(fine, 'ratio 1.25, glass', { surface: 'messages', look: 'glass' }, { follows: true, only: ['letter', 'line'] });
  await all(fine, 'ratio 1.25, a page', { surface: 'page' }, { only: ['letter', 'line'] });
  await fine.close();

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('composerstill'));
