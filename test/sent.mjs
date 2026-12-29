// A message of one's own brought into sight wherever the list was scrolled to (moonglass-406), on a page of its own: a
// real MessageList fed by a source worked by hand, messages of uneven height, and a Composer under it. Somebody else's
// message, older pages and the server's id put for a faint one's move nothing; the keyboard stays in the box.
import { build } from 'esbuild';

export async function sentChecks(browser, address, said) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { render, h } from 'preact';
      import { MessageList } from './src/preact/messages.tsx';
      import { Composer } from './src/preact/composer.tsx';
      const root = document.querySelector('main');
      let rows = [], props = {}, source, clock = 1000, mine = 0;
      const row = (id, author, extra = {}) => ({ id, author, name: author, at: clock++, text: 'Line ' + id, ...extra });
      // Uneven: one to four lines of words, every ninth 300 px tall.
      const many = (prefix, count) => Array.from({ length: count }, (_, i) =>
        row(prefix + i, i % 5 === 2 ? 'me' : 'ana', { text: ('Line ' + i + '\\n\\n').repeat(1 + (i * 7) % 4), tall: i % 9 === 4 ? 300 : 0 }));
      const fresh = () => ({ messages: () => rows });
      const draw = () => render(h('div', { class: 'sent-page' },
        h(MessageList, { source, label: 'Updates', ...props, parts: (m) => m.tall ? h('div', { style: { height: m.tall + 'px' } }) : null }),
        h(Composer, { label: 'Message', clearAtOnce: true, onSend: ({ text }) => { queueMicrotask(() => window.hand.send({ text })); } })), root);
      window.hand = {
        open(with_ = {}, prefix = 'r') {
          render(null, root);
          rows = many(prefix, 60);
          props = { me: 'me', ...with_ };
          source = fresh();
          draw();
        },
        send(extra = {}) { const id = 'tmp' + ++mine; rows = [...rows, row(id, 'me', { sending: true, ...extra })]; draw(); return id; },
        add(id, author, extra = {}) { rows = [...rows, row(id, author, extra)]; draw(); },
        // The same message changed, under its own id or another put in its place.
        change(id, to) { rows = rows.map((one) => one.id === id ? { ...one, ...to } : one); draw(); },
        drop(id) { rows = rows.filter((one) => one.id !== id); draw(); },
        others(count) { for (let i = 0; i < count; i++) rows = [...rows, row('o' + ++mine, 'ana', { tall: i % 3 === 0 ? 300 : 0 })]; draw(); },
        older() { const was = clock; clock = 1; rows = [...many('old', 20), ...rows]; clock = was; draw(); },
        conversation() { rows = many('c', 60); draw(); },
        source(extra) { source = fresh(); rows = [...rows, row(extra, 'me')]; draw(); },
      };
    ` }, bundle: true, write: false, loader: { '.css': 'empty' },
  });
  await page.setContent('<main></main>');
  await page.addStyleTag({ url: address + '/demo.css' });
  await page.addStyleTag({ content: '.sent-page{display:flex;flex-direction:column;height:560px;width:700px}.sent-page>.mg-messages{flex:1;height:auto;min-height:0}' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });

  const settle = () => page.evaluate(() => new Promise((done) => {
    let left = 12;
    const next = () => (left-- ? requestAnimationFrame(next) : done());
    next();
  }));
  const hand = async (name, ...args) => {
    const answer = await page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
    await settle();
    return answer;
  };
  const open = (with_, prefix) => hand('open', with_, prefix);
  /** Scrolls up `by` px from the foot, or to the top. */
  const up = async (by) => {
    await page.evaluate((by) => { const el = document.querySelector('.mg-messages-list'); el.scrollTop = by === 'top' ? 0 : el.scrollHeight - el.clientHeight - by; }, by);
    await settle();
  };
  /** How far off the foot the list is, and whether the message `id` is in sight. */
  const seen = (id) => page.evaluate((id) => {
    const el = document.querySelector('.mg-messages-list');
    const box = el.getBoundingClientRect();
    const one = el.querySelector(`.mg-message[data-key="${id}"]`)?.getBoundingClientRect();
    return {
      off: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
      whole: Boolean(one && one.top >= box.top - 0.5 && one.bottom <= box.bottom + 0.5),
      foot: Boolean(one && Math.abs(one.bottom - box.bottom) <= 1),
    };
  }, id);
  const atFoot = async (id) => { const now = await seen(id); return { ...now, right: now.off <= 1 && now.whole }; };
  /** What is read: the first message whose top is in sight, and where it stands. */
  const read = () => page.evaluate(() => {
    const el = document.querySelector('.mg-messages-list');
    const box = el.getBoundingClientRect();
    const one = [...el.querySelectorAll('.mg-message')].map((each) => ({ id: each.dataset.key, y: each.getBoundingClientRect().top }))
      .sort((a, b) => a.y - b.y).find((each) => each.y >= box.top);
    return `${one?.id} at ${one?.y}`;
  });
  const composer = page.locator('.sent-page textarea');
  /** The answer half a second later, and whether it is at the foot in sight. */
  const answered = async (id) => {
    await page.waitForTimeout(500);
    await hand('add', id, 'ana');
    return atFoot(id);
  };

  try {
    for (const by of [40, 600, 'top']) {
      for (const way of ['under its own id', 'with another id put in its place', 'only once it is sent']) {
        await open();
        // Far up, with lines come at the foot that were never drawn.
        if (by === 'top') await hand('others', 10);
        await up(by);
        await composer.click();
        await page.keyboard.type('Hello');
        let id;
        if (way === 'only once it is sent') {
          await composer.fill('');
          id = 'sent';
          await hand('add', id, 'me');
        } else {
          await page.keyboard.press('Enter');
          await settle();
          id = await page.evaluate(() => [...document.querySelectorAll('.mg-message.is-sending')].at(-1)?.dataset.key ?? 'none');
        }
        const first = await atFoot(id);
        await page.keyboard.type('and on');
        if (way === 'under its own id') await hand('change', id, { sending: false });
        if (way === 'with another id put in its place') {
          await hand('change', id, { sending: false, id: 'server' });
          id = 'server';
        }
        const then = await atFoot(id);
        const answer = await answered('answer');
        const box = await page.evaluate(() => ({ keyed: document.activeElement?.tagName, words: document.activeElement?.value }));
        said(first.right && then.right && answer.right && box.keyed === 'TEXTAREA' && box.words === 'and on',
          `scrolled up ${by === 'top' ? 'to the top' : `${by} px`}, one's own ${way}: at the foot and whole in sight, the answer too, the keyboard in the box (${first.off}, ${then.off}, ${answer.off} px off; ${first.whole}, ${then.whole}, ${answer.whole}; ${box.keyed} "${box.words}")`);
      }
    }

    // Sent, scrolled up again, and only then the server's id: nothing moves.
    for (const way of ['in one change', 'in two changes', 'before the faint one goes']) {
      await open();
      await up(40);
      const id = await hand('send');
      await up(600);
      const was = await read();
      if (way === 'in one change') await hand('change', id, { sending: false, id: 'server' });
      else if (way === 'in two changes') (await hand('drop', id), await hand('add', 'server', 'me'));
      else (await hand('add', 'server', 'me'), await hand('drop', id));
      const renamed = await read();
      await hand('add', 'answer', 'ana');
      const after = await read();
      said(was === renamed && was === after, `scrolled up again before the server's id comes ${way}, and the answer: what is read stands still (${was}; ${renamed}; ${after})`);
    }

    await open();
    await up(600);
    let was = await read();
    await hand('add', 'theirs', 'ana');
    await hand('add', 'theirs-faint-not', 'ben', { tall: 300 });
    said(was === await read(), `somebody else's message moves nothing while read further up (${was}; ${await read()})`);
    await hand('older');
    said(was === await read(), `older pages with one's own among them move nothing (${was}; ${await read()})`);

    await open();
    await up(600);
    await hand('conversation');
    const other = (await seen('c59')).off;
    said(other > 300, `another conversation in the same list opens as it did, not brought to its foot (${other} px off)`);
    await open();
    await up(600);
    was = await read();
    await hand('source', 'from-elsewhere');
    said(was === await read(), `with another source none is new (${was}; ${await read()})`);

    await open({ me: undefined });
    await up(600);
    const faint = await hand('send');
    const without = await atFoot(faint);
    said(without.right, `given no me, as a thread often is, a faint one still comes into sight (${without.off} px off)`);

    // Unread messages opened at, and a message sent at once.
    const early = await page.evaluate(async () => {
      window.hand.open({ opensAt: 'new', lastRead: 1e9, news: ['r20'] });
      return window.hand.send();
    });
    await settle();
    const unread = await atFoot(early);
    said(unread.right, `opened at the unread messages and one sent at once: at the foot (${unread.off} px off)`);
    await open({ opensAt: 'new', news: ['r20'] });
    const later = await hand('send');
    const opened = await atFoot(later);
    said(opened.right, `opened at the unread messages, then one sent: at the foot (${opened.off} px off)`);

    await open();
    await up(600);
    await page.evaluate(() => (document.querySelector('.sent-page').style.display = 'none'));
    await settle();
    const hidden = await hand('send');
    await page.evaluate(() => (document.querySelector('.sent-page').style.display = ''));
    await settle();
    const shown = await atFoot(hidden);
    said(shown.right, `a list out of sight as the message comes is at its foot once shown (${shown.off} px off)`);

    await open();
    await up(600);
    const big = await hand('send', { tall: 900 });
    const tall = await seen(big);
    said(tall.off <= 1 && tall.foot, `one's own taller than the list: at the very foot (${tall.off} px off)`);

    await open();
    const refused = await hand('send');
    await hand('change', refused, { sending: false, refused: 'No.' });
    await up(600);
    was = await read();
    await hand('change', refused, { sending: true, refused: undefined });
    const again = await read();
    await hand('change', refused, { sending: false });
    said(was === again && was === await read(), `refused, and sent again under its own id after scrolling up: nothing moves (${was}; ${again}; ${await read()})`);

    said(errors.length === 0, `no page errors on the list of one's own (${errors.join('; ') || 'none'})`);
  } finally {
    await page.close();
  }
}
