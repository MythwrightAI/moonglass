// What comes taller than the room to a list read at its foot, seen from its first line (moonglass-457, decision 0238), on a
// page of its own: a real MessageList fed by a source worked by hand, its own lines of the app's among the messages and a
// Composer under it, at 1280 and at 400. Every frame from a change on is recorded after it is drawn, and the first with
// the new line in it must stand as it should already.
import { build } from 'esbuild';

export async function tallComeChecks(browser, address, said) {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { render, h } from 'preact';
      import { MessageList } from './src/preact/messages.tsx';
      import { Composer } from './src/preact/composer.tsx';
      const root = document.querySelector('main');
      let rows, own, tallOf, props, source, stands, clock, last, nth = 0;
      const told = [];
      const row = (id, author, tall = 0, extra = {}) => ({ id, author, name: author, at: clock++, text: 'Line ' + id, tall, ...extra });
      const many = (prefix, count) => Array.from({ length: count }, (_, i) => row(prefix + i, i % 5 === 2 ? 'me' : 'ana'));
      const parts = (m) => m.tall ? h('div', { style: { height: m.tall + 'px' } }) : null;
      const draw = () => render(h('div', { class: 'tall-page' },
        h(MessageList, { source, label: 'Updates', ...props, parts, own, ownLine: (id) => h('div', { style: { height: tallOf.get(id) + 'px' } }) }),
        h(Composer, { label: 'Message', onSend: () => {} })), root);
      window.hand = {
        open({ count = 60, say = 'here', rows: last = [], ...with_ } = {}) {
          render(null, root);
          clock = 1000; own = []; tallOf = new Map(); told.length = 0;
          rows = [...many('r', count), ...last.map(([id, author, tall]) => row(id, author, tall))];
          stands = say;
          props = { me: 'me', ...with_, ...(with_.onRead ? { onRead: (ids) => told.push(...ids) } : {}) };
          source = { messages: () => rows, stands: () => stands };
          draw();
        },
        // Several at once: ['message', id, author, tall, extra] and ['own', id, tall, at].
        come(...all) {
          for (const [kind, ...of] of all) {
            if (kind === 'message') rows = [...rows, row(...of)];
            else {
              const [id, tall, at] = of;
              tallOf.set(id, tall);
              own = [...own, { id, at: at === 'last' ? rows.at(-1).at : (at ?? clock++) }];
            }
          }
          draw();
        },
        change(id, to) { rows = rows.map((one) => one.id === id ? { ...one, ...to } : one); draw(); },
        again() { draw(); },
        stands(say, prefix) { stands = say; if (prefix) rows = [...many(prefix, 20), row('big', 'ana', 900)]; draw(); },
        older() { const was = clock; clock = 1; rows = [...many('old', 4), row('oldbig', 'ana', 900), ...rows]; clock = was; draw(); },
        told: () => [...told],
      };
    ` }, bundle: true, write: false, loader: { '.css': 'empty' },
  });

  for (const width of [1280, 400]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setContent('<main></main>');
    await page.addStyleTag({ url: address + '/demo.css' });
    await page.addStyleTag({ content: 'body{margin:0}.tall-page{display:flex;flex-direction:column;height:560px;width:100%}.tall-page>.mg-messages{flex:1;height:auto;min-height:0}' });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });

    const frames = (count = 12) => page.evaluate((count) => new Promise((done) => {
      let left = count;
      const next = () => (left-- ? requestAnimationFrame(next) : done());
      next();
    }), count);
    const hand = async (name, ...args) => {
      const answer = await page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
      await frames();
      return answer;
    };
    const open = (given) => hand('open', given);
    const key = (id) => `[data-key="${id}"]`;
    /** How far off the foot, how far the line's top and foot are from the room's, and its height over the room's. */
    const seen = (id) => page.evaluate((selector) => {
      const el = document.querySelector('.mg-messages-list');
      const box = el.getBoundingClientRect();
      const one = el.querySelector(selector)?.getBoundingClientRect();
      return { off: el.scrollHeight - el.clientHeight - el.scrollTop, room: el.clientHeight, top: one ? one.top - box.top - el.clientTop : NaN, under: one ? box.bottom - one.bottom : NaN, over: one ? one.height - el.clientHeight : NaN };
    }, key(id));
    const fromTop = (now) => Math.abs(now.top) <= 1;
    const atFoot = (now) => now.off <= 1 && Math.abs(now.under) <= 1;
    /** Every message and own line in sight, and where each stands. */
    const read = () => page.evaluate(() => {
      const el = document.querySelector('.mg-messages-list');
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('.mg-message, .mg-messages-own')]
        .map((one) => ({ id: one.dataset.key, rect: one.getBoundingClientRect() }))
        .filter((one) => one.rect.bottom > box.top + 1 && one.rect.top < box.bottom - 1)
        .map((one) => `${one.id} at ${Math.round(one.rect.top - box.top)}`).join(', ');
    });
    /** Runs `act`, recording the line's top in every frame drawn from then on. The first with it in, and where it ended. */
    const record = async (id, act) => {
      await page.evaluate((selector) => {
        window.recorded = [];
        window.recording = true;
        const after = new MessageChannel();
        after.port1.onmessage = () => {
          const el = document.querySelector('.mg-messages-list');
          const one = el?.querySelector(selector);
          if (one && el.clientHeight) window.recorded.push(one.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop);
        };
        const next = () => {
          if (!window.recording) return;
          after.port2.postMessage(null);
          requestAnimationFrame(next);
        };
        requestAnimationFrame(next);
      }, key(id));
      await frames(2);
      await act();
      await frames(4);
      return page.evaluate(() => ((window.recording = false), window.recorded));
    };
    const first = (all) => (all.length ? all[0].toFixed(1) : 'never drawn');
    const right = (all) => all.length > 0 && all.every((top) => Math.abs(top - all[0]) <= 1) && Math.abs(all[0]) <= 1;
    const at = `${width} px:`;

    await open();
    const room = (await seen('r59')).room;
    await hand('come', ['own', 'probe', 10]);
    const pad = (await seen('own:probe')).over + room - 10;
    /** An own line so much taller than the room. */
    const ownBy = (by) => room + by - pad;

    for (const [what, id, given] of [['a message', 'big', ['message', 'big', 'ana', 3 * room]], ['a line of the app’s own', 'own:card', ['own', 'card', 3 * room]]]) {
      await open();
      const came = await record(id, () => hand('come', given));
      const now = await seen(id);
      said(right(came) && fromTop(now), `${at} ${what} three times the room comes: its top at the top of the room from the first frame (${first(came)}, then ${now.top.toFixed(1)})`);
      const was = await read();
      await hand('come', ['message', 'short', 'ana']);
      const short = await read();
      await hand('again');
      const redrawn = await read();
      await page.locator('.tall-page textarea').click();
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Enter');
      await frames();
      const grown = await read();
      const smaller = (await seen(id)).room;
      said(smaller < room && [short, redrawn, grown].every((one) => one === was), `${at} then nothing moves: a short one, a redraw, the box under it three lines taller (${was} | ${short} | ${redrawn} | ${grown}; room ${room} then ${smaller})`);
      await page.evaluate(() => { const el = document.querySelector('.mg-messages-list'); el.scrollTop = el.scrollHeight; });
      await frames();
      await hand('come', ['message', 'next', 'ana']);
      const next = await seen('next');
      said(atFoot(next), `${at} scrolled to the end again, a short one is followed (${next.off.toFixed(1)} px off)`);
    }

    for (const by of [40, 600]) {
      await open();
      await page.evaluate((by) => { const el = document.querySelector('.mg-messages-list'); el.scrollTop = el.scrollHeight - el.clientHeight - by; }, by);
      await frames();
      const was = await read();
      await hand('come', ['message', 'big', 'ana', 900], ['own', 'card', 900]);
      const now = await read();
      said(was === now, `${at} scrolled up ${by} px, nothing moves (${was} | ${now})`);
    }

    await open();
    await hand('come', ['own', 'card', ownBy(0)]);
    const exact = await seen('own:card');
    said(Math.abs(exact.over) <= 0.5 && atFoot(exact) && fromTop(exact), `${at} exactly as tall as the room: the foot, which is its top too (${exact.over.toFixed(1)} over, ${exact.top.toFixed(1)}, ${exact.off.toFixed(1)} px off)`);

    for (const by of [1, 10, 24]) {
      await open();
      const came = await record('own:card', () => hand('come', ['own', 'card', ownBy(by)]));
      const now = await seen('own:card');
      await hand('again');
      const still = await seen('own:card');
      await hand('come', ['message', 'short', 'ana']);
      const short = await seen('short');
      said(right(came) && fromTop(now) && fromTop(still) && atFoot(short), `${at} taller by ${by} px: from its top, still so drawn again, and the next is followed (${first(came)}, ${now.top.toFixed(1)}, ${still.top.toFixed(1)}, ${short.off.toFixed(1)} px off)`);
    }

    for (const [what, id, given] of [
      ['two short ones with a tall one between them', 'big', [['message', 'a', 'ana'], ['message', 'big', 'ana', 900], ['message', 'b', 'ana']]],
      ['two tall ones, the first', 'big', [['message', 'big', 'ana', 900], ['message', 'bigger', 'ana', 1200]]],
      ['an own line put in just over the last message', 'own:card', [['own', 'card', 900, 'last']]],
      ['an own line and the message of its moment that came first', 'own:card', [['message', 'm', 'ana'], ['own', 'card', 900, 'last']]],
    ]) {
      await open();
      const came = await record(id, () => hand('come', ...given));
      said(right(came), `${at} ${what}: from its top (${first(came)})`);
    }

    await open();
    let was = await read();
    await hand('come', ['own', 'card', 900, 1010.5]);
    let now = await read();
    said(was === now, `${at} an own line put in far up moves nothing (${was} | ${now})`);
    await hand('older');
    now = await read();
    said(was === now, `${at} nor does an older page with a tall one (${was} | ${now})`);

    for (const me of ['me', null]) {
      const given = me ? 'given me' : 'given no me';
      await open({ me });
      await hand('come', ['message', 'tmp', 'me', 900, { sending: true }]);
      const faint = await seen('tmp');
      await hand('change', 'tmp', { sending: false });
      const sent = await seen('tmp');
      await hand('change', 'tmp', { id: 'server' });
      const renamed = await seen('server');
      said(atFoot(faint) && atFoot(sent) && atFoot(renamed), `${at} one’s own tall one, ${given}: at the foot faint, sent and under the server’s id (${faint.off.toFixed(1)}, ${sent.off.toFixed(1)}, ${renamed.off.toFixed(1)} px off)`);
    }

    await open();
    await page.evaluate(() => { const el = document.querySelector('.mg-messages-list'); el.scrollTop -= 600; });
    await frames();
    const both = await record('big', () => hand('come', ['message', 'big', 'ana', 900], ['message', 'mine', 'me', 0, { sending: true }]));
    said(right(both), `${at} one’s own and somebody’s tall one at once, read further up: the tall one from its top (${first(both)})`);

    await open({ count: 0 });
    const empty = await record('big', () => hand('come', ['message', 'big', 'ana', 900]));
    said(right(empty), `${at} the first in an empty list that is here: from its top (${first(empty)})`);
    await open({ rows: [['big', 'ana', 900]] });
    const opened = await seen('big');
    said(atFoot(opened), `${at} a list opened with a tall one last is at its foot (${opened.off.toFixed(1)} px off)`);
    await open({ count: 0, say: 'reading' });
    await hand('stands', 'here', 'late');
    const late = await seen('big');
    said(atFoot(late), `${at} and so is one whose messages were still being read (${late.off.toFixed(1)} px off)`);

    await open();
    await page.evaluate(() => (document.querySelector('.tall-page').style.display = 'none'));
    await frames();
    await hand('come', ['message', 'a', 'ana'], ['message', 'big', 'ana', 900]);
    await hand('come', ['message', 'b', 'ana']);
    const shown = await record('big', () => page.evaluate(() => (document.querySelector('.tall-page').style.display = '')));
    said(right(shown), `${at} a tall one come while out of sight: from its top as it is seen (${first(shown)})`);

    await open();
    await hand('come', ['message', 'grows', 'ana']);
    await hand('change', 'grows', { tall: 900 });
    const grown = await seen('grows');
    said(atFoot(grown), `${at} one that grows from short to tall is followed at its foot (${grown.off.toFixed(1)} px off)`);

    // Read up to the last of the sixty, so that what comes is new.
    await open({ onRead: true, lastRead: 1059 });
    await hand('come', ['message', 'big', 'ana', 900]);
    await page.waitForTimeout(2900);
    const told = await hand('told');
    said(told.includes('big'), `${at} seen from its top, it is told as read after its time (${told.join(', ') || 'none'})`);

    said(errors.length === 0, `${at} no page errors on the list of tall ones (${errors.join('; ') || 'none'})`);
    await page.close();
  }
}
