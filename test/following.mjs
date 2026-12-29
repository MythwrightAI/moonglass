// A list following its foot goes on following as its box changes, and one read further up keeps its place while out of
// sight (moonglass-413), on a page of its own: a real LogView and a real MessageList fed by sources worked by hand. The
// box is what holds the list; what is read is how far off its foot the list stands (`off`, 0 at the end) and where a
// line being read stands under the list's top, as each frame painted them.
import { build } from 'esbuild';

const source = `
  import { render, h } from 'preact';
  import { LogView } from './src/preact/logs.tsx';
  import { MessageList } from './src/preact/messages.tsx';
  const root = document.querySelector('main');
  let had = [], heard, next = 0, kind = 'log', before = 0;
  const long = ' and it goes on in words enough to be wrapped once the box it is written in is made narrower than it was';
  const one = (n, more) => kind === 'log' ? { n, text: 'Line ' + n + (more ? long : '') }
    : { id: 'm' + n, author: 'ana', name: 'ana', at: 1000 + n, text: 'Line ' + n + (more ? long : '') };
  const of = { log: { box: '.mg-log-lines', row: '.mg-log-line' }, messages: { box: '.mg-messages-list', row: '.mg-message' } };
  const listen = (fn) => { heard = fn; return () => {}; };
  const list = () => document.querySelector(of[kind].box);
  const painted = () => new Promise((done) => requestAnimationFrame(() => { const way = new MessageChannel(); way.port1.onmessage = () => done(); way.port2.postMessage(0); }));
  const where = (watch) => {
    const el = list();
    const line = watch && el.querySelector(of[kind].row + '[data-key="' + watch + '"]');
    return {
      off: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
      y: line ? Math.round((line.getBoundingClientRect().top - el.getBoundingClientRect().top) * 10) / 10 : null,
      button: document.querySelector('.mg-log-came')?.textContent ?? null,
    };
  };
  const size = (height, width) => Object.assign(root.firstElementChild.style, { height: height + 'px', width: width + 'px' });
  window.hand = {
    async open(what, count, more = false) {
      if (root.firstElementChild) render(null, root.firstElementChild);
      kind = what; next = count; before = 0;
      had = Array.from({ length: count }, (_, i) => one(i + 1, more));
      root.innerHTML = '<div style="position:relative"></div>';
      size(400, 600);
      render(kind === 'log'
        ? h(LogView, { source: { lines: () => had, listen }, label: 'Run', tools: false })
        : h(MessageList, { source: { messages: () => had, listen }, label: 'Updates' }), root.firstElementChild);
      for (let n = 0; n < 12; n += 1) await painted();
    },
    size,
    come(count, more = false) { had = [...had, ...Array.from({ length: count }, () => one(++next, more))]; heard(); },
    earlier(count) { had = [...Array.from({ length: count }, (_, i) => one(i - count - before + 1, false)), ...had]; before += count; heard(); },
    /** Comes, and the box is made narrower before the next frame. */
    async narrow(count, width) {
      window.hand.come(count, true);
      for (let n = 0; n < 5; n += 1) await null;
      size(400, width);
    },
    out(hidden) { root.firstElementChild.style.display = hidden ? 'none' : ''; },
    up(by) { const el = list(); el.scrollTop = el.scrollHeight - el.clientHeight - by; },
    where,
    async frames(watch, count = 12) {
      const seen = [];
      for (let n = 0; n < count; n += 1) { await painted(); seen.push(where(watch)); }
      return seen;
    },
    /** The first line whose top is in sight. */
    first() {
      const box = list().getBoundingClientRect();
      return [...list().querySelectorAll(of[kind].row)].map((each) => ({ key: each.dataset.key, y: each.getBoundingClientRect().top }))
        .sort((a, b) => a.y - b.y).find((each) => each.y >= box.top - 0.5)?.key;
    },
  };
`;

export async function followingChecks(browser, address, said) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: source }, bundle: true, write: false, loader: { '.css': 'empty' } });
  await page.setContent('<main></main>');
  await page.addStyleTag({ url: address + '/demo.css' });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });

  const hand = (name, ...args) => page.evaluate(({ name, args }) => window.hand[name](...args), { name, args });
  const frames = (watch) => hand('frames', watch);
  const worst = (all) => Math.max(...all);

  try {
    for (const [kind, name, short] of [['log', 'a log with no line', 0], ['log', 'a log of three lines', 3], ['messages', 'a message list of three', 3]]) {
      for (const [way, sizes] of [['to 300 px, then 200, then back to 400', [300, 200, 400]], ['to 300 px and stays', [300]], ['to 300 px, then 200', [300, 200]]]) {
        await hand('open', kind, short);
        for (const height of sizes) {
          await hand('size', height, 600);
          await frames();
        }
        const off = [];
        for (let n = 0; n < 12; n += 1) {
          await hand('come', 5);
          off.push((await frames()).at(-1).off);
        }
        said(worst(off) <= 0, `${name}, its box of 400 px gone ${way}, 60 lines come five at a time: at its foot after each (${worst(off)} px off at most, ${off.at(-1)} at last)`);
      }
    }

    for (const [kind, name] of [['log', 'a log'], ['messages', 'a message list']]) {
      for (const [by, earlier] of [[600, 0], [600, 40], [0, 0], [0, 40]]) {
        if (kind === 'messages' && earlier) continue;
        await hand('open', kind, 200);
        if (by) await hand('up', by);
        await frames();
        const watch = by ? await hand('first') : null;
        const was = await hand('where', watch);
        await hand('out', true);
        await frames();
        for (let n = 0; n < 5; n += 1) {
          await hand('come', 1);
          await frames();
        }
        if (earlier) {
          await hand('earlier', earlier);
          await frames();
        }
        await hand('out', false);
        const seen = await frames(watch);
        const with_ = earlier ? `, ${earlier} earlier too` : '';
        if (by) {
          const moved = worst(seen.map((one) => (one.y === null ? Infinity : Math.abs(one.y - was.y))));
          const button = seen.at(-1).button;
          said(moved <= 0.5 && (kind !== 'log' || button === '5 new lines ↓'), `${name} read ${by} px up, out of sight as 5 lines come${with_}: the line read stands where it stood in every frame (moved ${moved} px at most, ${seen.at(-1).off} px off the foot${kind === 'log' ? `, "${button}"` : ''})`);
        } else {
          said(worst(seen.map((one) => one.off)) <= 0, `${name} at its foot, out of sight as 5 lines come${with_}: at its foot once seen (${seen.map((one) => one.off).join(' ')})`);
        }
      }
    }

    for (const [kind, name] of [['log', 'a log that wraps'], ['messages', 'a message list']]) {
      await hand('open', kind, 60, true);
      await hand('narrow', 3, 320);
      const seen = await frames();
      await hand('come', 3, true);
      const then = (await frames()).at(-1).off;
      said(seen.at(-1).off <= 0 && then <= 0, `${name} at its foot, made narrower as lines come: it goes on following (${seen.map((one) => one.off).join(' ')}; after the next come ${then} px off)`);
    }

    said(errors.length === 0, `no page errors on the lists followed (${errors.join('; ') || 'none'})`);
  } finally {
    await page.close();
  }
}
