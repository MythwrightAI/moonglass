// The page of its own of the checks of comments on a page: the kit's sheets and a `CommentedProse`, or a `CommentedText`
// (`layout: 'text'`), over whatever text and threads a step asks for, with no server; and where words stand on the screen, read in every frame as a new version of
// the page comes in.

import { build } from 'esbuild';

const contents = `
import './src/styles/moonglass.css';
import { h, render } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CodeView, CommentedProse, CommentedText, Prose } from './src/preact/index.ts';

// Where the first of the words stand on the screen, found by the text and never by an element; \`block\` for the top of
// what holds them, as one block takes the place of another of a different size of letter. "line:" and a quote is that
// thread's line in the list after the page.
window.topOf = (words, block) => {
  if (words.startsWith('line:')) {
    const line = [...document.querySelectorAll('.mg-commented-list .mg-commented-line')].find((one) => one.querySelector('q').textContent === words.slice(5));
    return line ? line.getBoundingClientRect().top : NaN;
  }
  const plain = document.querySelector('#stage .mg-commented-text');
  if (plain) return window.topIn(plain, words, block);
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
// The same in a plain text, whose words may be cut by marks: \`block\` for the first letter of their line, "again:" before
// them for where they are said last.
window.topIn = (plain, words, block) => {
  const all = plain.textContent;
  const at = words.startsWith('again:') ? all.lastIndexOf(words.slice(6)) : all.indexOf(words);
  if (at < 0) return NaN;
  let from = block ? all.lastIndexOf('\\n', at) + 1 : at;
  const walker = document.createTreeWalker(plain, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (from < node.length) {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, from + 1);
      return range.getBoundingClientRect().top;
    }
    from -= node.length;
  }
  return NaN;
};
// Where the words stand in every frame from a new version on, read as the frame is about to be painted: in a
// ResizeObserver made after all others, of a box whose height changes each frame. A version is the page's text, or
// whatever else is asked for anew.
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
    if (next !== undefined) { changed = true; window.again(typeof next === 'string' ? { text: next } : next); }
    if (++frames < 16) return requestAnimationFrame(tick);
    seen.disconnect();
    probe.remove();
    done(tops);
  };
  requestAnimationFrame(tick);
});

/** What scrolls the page: the part's own box, else the window. */
window.scroller = () => {
  const own = document.querySelector('.mg-commented');
  return own.scrollHeight > own.clientHeight + 1 ? own : document.scrollingElement;
};

/** A page of an app's own that puts the words read back by itself, as it draws a new version. */
function PutsBack({ source, words }) {
  const drawn = useRef(false);
  const before = drawn.current ? window.topOf(words) : 0;
  useLayoutEffect(() => {
    if (drawn.current) window.scroller().scrollTop += window.topOf(words) - before;
    drawn.current = true;
  });
  return h(Prose, { source });
}

/**
 * A plain text with comments (\`layout: 'text'\`), and what an app may do as it draws a new version: put the words read
 * back itself, by where they stand (\`putsBack\`: the words) or by how much taller its page is (\`putsBack: 'height'\`),
 * go to other words (\`goesTo\`), or say something over the text in the same drawing (\`says\`).
 */
function Plain({ putsBack, goesTo, says, ...props }) {
  const drawn = useRef(null);
  const before = drawn.current !== null && putsBack ? [window.topOf(putsBack), window.scroller().scrollHeight] : [];
  useLayoutEffect(() => {
    if (drawn.current !== null && drawn.current !== props.text) {
      if (putsBack === 'height') window.scroller().scrollTop += window.scroller().scrollHeight - before[1];
      else if (putsBack) window.scroller().scrollTop += window.topOf(putsBack) - before[0];
      if (goesTo) window.scroller().scrollTop += window.topOf(goesTo) - 100;
    }
    drawn.current = props.text;
  });
  return [says && h('p', { key: 'says', style: 'height:60px;margin:0' }, says), h(CommentedText, { key: 'text', ...props })];
}

// Code the app draws itself in its page, as lines with numbers of their own.
const fences = { beds: ({ text }) => h(CodeView, { text, label: 'Code', find: false }) };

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
window.drop = (id) => { threads = threads.filter((one) => one.id !== id); tell(); };
const stage = () => document.getElementById('stage');
window.show = (ask) => {
  now = ask;
  threads = ask.threads ?? threads;
  const common = { source, label: 'Beds', people: ['Ada', 'Lin'], offers: () => [{ label: 'Ada', insert: '@Ada ' }, { label: 'Lin', insert: '@Lin ' }], me: 'Sol', onOpens: (open) => (window.openThread = open) };
  if (ask.layout === 'text') {
    render(h(Plain, { text: ask.text, putsBack: ask.putsBack, goesTo: ask.goesTo, says: ask.says, ...common }), stage());
    return tell();
  }
  const page = ask.plain ? h('div', null, ask.plain.map((words) => h('p', null, words))) : ask.putsBack ? h(PutsBack, { source: ask.text, words: ask.putsBack }) : h(Prose, { source: ask.text, look: ask.look, fences });
  const children = ask.picture ? [h('img', { id: 'picture', alt: '', style: 'display:block' }), page] : page;
  render(h(CommentedProse, { layout: ask.layout ?? 'under', ...common }, children), stage());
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

/** Builds the page once; answers what opens one of it in `browser`, `bare` where the window is what scrolls. */
export async function ownBundle(browser) {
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
