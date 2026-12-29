// A conversation at its end stays there as a picture in it loads (moonglass-413), on a page of its own: a real MessageList,
// fed by a source worked by hand, and a Composer under it. A picture is an <img> with no address until the check gives it
// one, decoded beforehand so that it has its height in that very task. What is read is what each frame painted: where the
// last message's foot stands against the list's (`foot`, 0 at the end), and where a message being read stands. A LogView
// and a TableView following their end have their last line grown the same way, and go on following.
import { build } from 'esbuild';

const source = `
  import { render, h } from 'preact';
  import { MessageList } from './src/preact/messages.tsx';
  import { Composer } from './src/preact/composer.tsx';
  import { LogView } from './src/preact/logs.tsx';
  import { TableView } from './src/preact/table.tsx';
  const root = document.querySelector('main');
  let rows = [], props = {}, heard, clock = 1000, loaded = {}, ready = [];
  const messages = { messages: () => rows, listen: (one) => { heard = one; return () => {}; } };
  const row = (id, author, extra = {}) => ({ id, author, name: author, at: clock++, text: 'Line ' + id, ...extra });
  const address = (height) => height === 'none' ? 'data:image/png;base64,AAAA'
    : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="' + height + '"><rect width="200" height="' + height + '" fill="teal"/></svg>');
  const shownAt = (id) => loaded[id] === undefined ? {} : typeof loaded[id] === 'number' ? { src: address(loaded[id]) } : { src: address('none') };
  const parts = (m) => !m.pictures && !m.grows ? null : h('div', {},
    (m.pictures ?? []).map((id) => h('img', { key: id, 'data-pic': id, alt: 'A picture', style: { display: 'block' }, ...shownAt(id) })),
    m.grows ? h('div', { 'data-grows': m.grows, style: { height: (loaded[m.grows] ?? 0) + 'px' } }) : null);
  const draw = () => render(h('div', { class: 'pictures-page' },
    h(MessageList, { source: messages, label: 'Updates', ...props, parts }),
    h(Composer, { label: 'Message', onSend: () => {} })), root);
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  // Told once the frame asked for has been painted.
  const painted = () => new Promise((done) => requestAnimationFrame(() => { const way = new MessageChannel(); way.port1.onmessage = () => done(); way.port2.postMessage(0); }));
  const list = () => document.querySelector('.mg-messages-list');
  const load = (id, height) => {
    loaded[id] = height;
    const one = document.querySelector('[data-pic="' + id + '"]');
    if (one) one.src = address(height);
    const grows = document.querySelector('[data-grows="' + id + '"]');
    if (grows) grows.style.height = height + 'px';
  };
  const where = (watch) => {
    const el = list(), box = el.getBoundingClientRect();
    const one = (id) => el.querySelector('.mg-message[data-key="' + id + '"]')?.getBoundingClientRect();
    const last = one(rows.at(-1).id), read = watch && one(watch);
    return {
      foot: last ? Math.round((last.bottom - box.bottom) * 10) / 10 : null,
      y: read ? Math.round((read.top - box.top) * 10) / 10 : null,
      off: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
      top: Math.round(el.scrollTop),
    };
  };
  const followers = {
    log() {
      let lines = Array.from({ length: 60 }, (_, i) => ({ n: i + 1, text: 'Line ' + (i + 1) })), heard;
      render(h(LogView, { source: { lines: () => lines, listen: (one) => { heard = one; return () => {}; } }, label: 'Run' }), root);
      return { box: '.mg-log-lines', one: '.mg-log-line', come: () => { lines = [...lines, { n: lines.length + 1, text: 'Line ' + (lines.length + 1) }]; heard(); } };
    },
    table() {
      let count = 60, heard;
      const table = { fields: [{ id: 'title', name: 'Title' }], count: () => count, read: (from, to) => Array.from({ length: to - from }, (_, at) => ({ title: 'Row ' + (from + at) })), stands: () => 'here', listen: (one) => { heard = one; return () => {}; } };
      render(h(TableView, { source: table, label: 'Rows', rowKey: (row) => row.title, follow: true, under: (at) => (at % 7 === 3 ? 'A line under it' : null) }), root);
      return { box: '[role="grid"]', one: '.mg-table-rows > *', come: () => { count += 1; heard(); } };
    },
  };
  window.hand = {
    /** A list following its end: something comes, its last line grows before the next frame, and then another comes. */
    async follows(kind) {
      render(null, root);
      root.style.cssText = 'display:block;position:relative;height:300px;width:600px';
      const { box, one, come } = followers[kind]();
      for (let n = 0; n < 12; n += 1) await frame();
      const el = document.querySelector(box);
      const off = () => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop);
      const at = [off()];
      come();
      // Drawn and brought to its end, and no frame since.
      for (let n = 0; n < 5; n += 1) await null;
      const last =[...el.querySelectorAll(one)].sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).at(-1);
      last.style.height = '200px';
      for (let n = 0; n < 12; n += 1) await frame();
      at.push(off());
      come();
      for (let n = 0; n < 12; n += 1) await frame();
      at.push(off());
      root.style.cssText = '';
      return at;
    },
    async ready(heights) {
      for (const height of heights) { const one = new Image(); one.src = address(height); await one.decode(); ready.push(one); }
    },
    open({ had = [], ...with_ } = {}) {
      render(null, root);
      loaded = {};
      rows = [...Array.from({ length: 40 }, (_, i) => row('r' + i, i % 5 === 2 ? 'me' : 'ana', { text: ('Line ' + i + '\\n\\n').repeat(1 + (i * 7) % 3) })),
        ...had.map(([id, extra]) => row(id, 'ana', extra))];
      props = { me: 'me', ...with_ };
      draw();
    },
    /** Each frame: what \`plan[n]\` says is done after frame n has been painted, \`plan[-1]\` before the first. */
    async film({ add = [], plan = {}, watch = null, frames = 16, wheel = null }) {
      const does = (steps = []) => steps.forEach(([what, ...args]) => what === 'load' ? load(...args)
        : what === 'up' ? (list().scrollTop -= args[0]) : what === 'tall' ? (document.querySelector('.pictures-page').style.height = args[0] + 'px') : null);
      if (add.length) { rows = [...rows, ...add.map(([id, author, extra]) => row(id, author, extra))]; draw(); }
      if (wheel) list().addEventListener('wheel', () => does(wheel), { once: true, passive: true });
      does(plan[-1]);
      const seen = [];
      for (let n = 0; n < frames; n += 1) {
        await painted();
        seen.push(where(watch));
        does(plan[n]);
      }
      return seen;
    },
    where,
    give(id, extra) { rows = rows.map((one) => one.id === id ? { ...one, ...extra } : one); draw(); },
    async settle() { for (let n = 0; n < 12; n += 1) await frame(); },
    /** The first message whose top is in sight. */
    first() {
      const box = list().getBoundingClientRect();
      return [...list().querySelectorAll('.mg-message')].map((each) => ({ id: each.dataset.key, y: each.getBoundingClientRect().top }))
        .sort((a, b) => a.y - b.y).find((each) => each.y >= box.top - 0.5)?.id;
    },
  };
`;

export async function pictureChecks(browser, address, said) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: source }, bundle: true, write: false, loader: { '.css': 'empty' } });
  await page.setContent('<main></main>');
  await page.addStyleTag({ url: address + '/demo.css' });
  await page.addStyleTag({ content: '.pictures-page{display:flex;flex-direction:column;height:560px;width:700px}.pictures-page>.mg-messages{flex:1;height:auto;min-height:0}' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });

  const hand = (name, ...args) => page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
  const settle = () => hand('settle');
  const open = async (with_) => {
    await hand('open', with_);
    await settle();
  };
  await hand('ready', [40, 400, 1200]);

  const heights = [40, 400, 1200];
  const trace = (seen) => {
    const said = seen.map((one) => one.foot ?? 'not drawn');
    return said.slice(0, 8).join(' ') + (said.length > 8 ? ` … ${said.at(-1)}` : '');
  };
  /** At the end in every frame painted, and at its very end at last. */
  const atEnd = (name, seen) => {
    const worst = Math.max(...seen.map((one) => (one.foot === null ? Infinity : Math.abs(one.foot))));
    const off = seen.at(-1).off;
    said(worst <= 1 && off <= 0, `${name}: the last message's foot at the list's in every frame (${trace(seen)}), ${off} px off at last`);
  };
  /** The message `watch` standing where it stood, in every frame. */
  const still = (name, was, seen) => {
    const worst = Math.max(...seen.map((one) => (one.y === null ? Infinity : Math.abs(one.y - was))));
    said(worst <= 0.5, `${name}: what is read stands still (${was}, moved ${Math.round(worst * 10) / 10} px at most)`);
  };
  const withPictures = (id, ...pictures) => [id, 'ana', { pictures }];

  try {
    // One message with one picture comes.
    for (const height of heights) {
      for (const [when, plan] of [['at once', { '-1': [['load', 'p', height]] }], ['after a frame', { 0: [['load', 'p', height]] }], ['after a second', null]]) {
        await open();
        let seen;
        if (plan) seen = await hand('film', { add: [withPictures('n', 'p')], plan });
        else {
          const before = await hand('film', { add: [withPictures('n', 'p')] });
          await page.waitForTimeout(1000);
          seen = [...before.slice(-2), ...(await hand('film', { plan: { '-1': [['load', 'p', height]] } }))];
        }
        atEnd(`at the end, a picture ${height} px tall ${when}`, seen);
      }
      // As the browser loads one it has not had: nothing decoded beforehand.
      await open();
      atEnd(`at the end, a picture ${height + 1} px tall with its address as it comes`, await hand('film', { add: [withPictures('n', 'p')], plan: { '-1': [['load', 'p', height + 1]] } }));
    }

    // Three pictures, in one message and in three.
    const ids = ['a', 'b', 'c'];
    const loads = ids.map((id, i) => ['load', id, heights[i]]);
    const ways = {
      'in one frame': { 1: loads },
      'one a frame': { 1: [loads[0]], 2: [loads[1]], 3: [loads[2]] },
      'in the wrong order': { 1: [loads[2]], 2: [loads[0]], 3: [loads[1]] },
    };
    const threes = { 'in one message': [withPictures('n', ...ids)], 'in three messages': ids.map((id) => withPictures('n' + id, id)) };
    for (const [where_, add] of Object.entries(threes)) {
      for (const [way, plan] of Object.entries(ways)) {
        await open();
        atEnd(`at the end, three pictures ${where_}, let go ${way}`, await hand('film', { add, plan }));
      }
    }

    await open();
    atEnd('at the end, a picture that fails', await hand('film', { add: [withPictures('n', 'p')], plan: { '-1': [['load', 'p', 'none']] } }));

    for (const [when, plan] of [['at once', { '-1': [['load', 'g', 300]] }], ['twice, a frame apart', { 1: [['load', 'g', 300]], 2: [['load', 'g', 700]] }]]) {
      await open();
      atEnd(`at the end, the app's own part under a message growing ${when}`, await hand('film', { add: [['n', 'ana', { grows: 'g' }]], plan }));
    }

    // Opened at its foot with its pictures not yet there.
    const had = ids.map((id) => ['n' + id, { pictures: [id] }]);
    for (const [way, plan] of Object.entries({ 'all at once': { '-1': loads }, ...ways })) {
      await open({ had });
      atEnd(`opened at its foot, its three pictures let go ${way}`, await hand('film', { plan }));
    }

    // Somebody writing under it, and their box changing height.
    for (const [way, plan] of Object.entries(ways)) {
      await open();
      await page.locator('.pictures-page textarea').click();
      const [seen] = await Promise.all([
        hand('film', { add: [withPictures('n', ...ids)], plan, frames: 40 }),
        page.keyboard.type('Writing on', { delay: 15 }).then(() => page.keyboard.press('Shift+Enter')).then(() => page.keyboard.type('and on', { delay: 15 })),
      ]);
      atEnd(`at the end while somebody writes, three pictures let go ${way}`, seen);
      await page.locator('.pictures-page textarea').fill('');
    }
    for (const [way, plan] of Object.entries({
      'as the box loses height': { 1: [['load', 'a', 400], ['tall', 440]], 2: [['load', 'b', 40]] },
      'as the box gains height': { 1: [['load', 'a', 400]], 2: [['tall', 640], ['load', 'b', 1200]] },
    })) {
      await open();
      atEnd(`at the end, pictures ${way}`, await hand('film', { add: [withPictures('n', 'a', 'b')], plan }));
      await page.evaluate(() => (document.querySelector('.pictures-page').style.height = ''));
    }

    // Scrolled up: nothing read moves, whether the picture is above what is read, in it or under it.
    const spread = [['above', 'r3'], ['in', null], ['under', 'under']];
    for (const by of [40, 600, 'top']) {
      for (const height of heights) {
        for (const [place] of spread) {
          await open({ had: [['under', { pictures: ['u'] }]] });
          await page.evaluate((by) => { const el = document.querySelector('.mg-messages-list'); el.scrollTop = by === 'top' ? 0 : el.scrollHeight - el.clientHeight - by; }, by);
          await settle();
          const read = await hand('first');
          let watch = read;
          // Above what is read: a part of an earlier message. In it: of the first message in sight. Under it: the last's picture.
          const id = place === 'under' ? 'u' : 'g';
          const holder = place === 'above' ? `r${Math.max(0, Number(read?.slice(1) ?? 40) - 1)}` : place === 'in' ? read : null;
          if (holder) {
            if (holder === read && place === 'above') continue; // Nothing above the very first.
            await page.evaluate(({ holder }) => window.hand.give(holder, { grows: 'g' }), { holder });
            await settle();
          }
          const was = (await hand('where', watch)).y;
          still(`scrolled up ${by === 'top' ? 'to the top' : `${by} px`}, ${height} px loading ${place} what is read`, was, await hand('film', { watch, plan: { 0: [['load', id, height]] } }));
        }
      }
    }

    // Scrolled up in the very frame a picture loads: it stays where the person went.
    for (const height of heights) {
      for (const how of ['wheel', 'a scroll of the page’s own']) {
        await open();
        const film = { add: [withPictures('n', 'p')], watch: 'r36' };
        let seen;
        if (how === 'wheel') {
          await hand('film', film);
          await page.locator('.mg-messages-list').hover();
          const before = await hand('where', 'r36');
          const running = hand('film', { watch: 'r36', wheel: [['load', 'p', height]], frames: 40 });
          await page.mouse.wheel(0, -200);
          seen = await running;
          const last = seen.at(-1);
          said(Math.abs(before.top - last.top - 200) <= 1, `wheeled up 200 px in the very frame a picture ${height} px tall loads: it stays where the person went (${before.top} → ${last.top})`);
        } else {
          await hand('film', film);
          const before = await hand('where', 'r36');
          seen = await hand('film', { watch: 'r36', plan: { '-1': [['up', 200], ['load', 'p', height]] } });
          said(seen.every((one) => Math.abs(before.top - one.top - 200) <= 1), `scrolled up 200 px as a picture ${height} px tall loads, ${how}: it stays where it went (${before.top} → ${seen.map((one) => one.top).slice(0, 4).join(' ')})`);
        }
      }
    }

    // One's own, sent from further up.
    for (const height of heights) {
      await open();
      await page.evaluate(() => (document.querySelector('.mg-messages-list').scrollTop = 0));
      await settle();
      atEnd(`one's own with a picture ${height} px tall, sent from the top`, await hand('film', { add: [['mine', 'me', { sending: true, pictures: ['p'] }]], plan: { '-1': [['load', 'p', height]] } }));
    }

    // Opened at the unread messages, pictures in them: the first unread one stands where it stood. Enough comes after them
    // that the list opens above its foot; one opened at its foot goes along, as above.
    const after = Array.from({ length: 12 }, (_, i) => ['z' + i, {}]);
    for (const [way, plan] of Object.entries(ways)) {
      await open({ had: [...had, ...after], opensAt: 'new', news: [...had, ...after].map(([id]) => id) });
      const was = (await hand('where', 'na')).y;
      still(`opened at the unread messages, their pictures let go ${way}`, was, await hand('film', { watch: 'na', plan }));
    }

    for (const [kind, name] of [['log', 'a log'], ['table', 'a table']]) {
      const [was, grown, then] = await hand('follows', kind);
      said(was <= 1 && then <= 1, `${name} following its end, its last line grown in the frame after something came: at its end once the next comes (${was}, ${grown}, ${then} px off)`);
    }

    said(errors.length === 0, `no page errors on the list with pictures (${errors.join('; ') || 'none'})`);
  } finally {
    await page.close();
  }
}
