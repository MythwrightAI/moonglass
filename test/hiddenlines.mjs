// A line nobody sees, said to a screen reader, changes nothing that anybody sees (moonglass-421), on a page of its own:
// each part that says one, low in a long scroller of the app's that has no position, in a box as `.mg-view`, with scroll
// bars that take room. The panel and the page get nothing to scroll to, nothing moves, and the words are there to be
// read out. It needs `./build` (for the kit's sheets) and no server; `--shots <folder>` writes a picture of code with a
// marked line.
//
//   node test/hiddenlines.mjs

import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const browser = await launch({ scrollbars: true });

try {
  const page = await browser.newPage({ viewport: { width: 640, height: 460 } });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html data-theme="grid-iron"><body style="margin:0"><div id="root"></div></body></html>');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/hiddenlinescase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });

  const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const show = async (...args) => {
    await page.evaluate((args) => window.show(...args), args);
    await settle();
  };
  const toFoot = async () => {
    await page.evaluate(() => {
      const scroller = document.querySelector('.scroller');
      scroller.scrollTop = scroller.scrollHeight;
    });
    await settle();
  };
  const measure = () =>
    page.evaluate(() => {
      const box = (one) => ({ scrollTop: one.scrollTop, scrollHeight: one.scrollHeight, clientHeight: one.clientHeight, scrollWidth: one.scrollWidth, clientWidth: one.clientWidth });
      const at = (one) => {
        const { x, y, width, height } = one.getBoundingClientRect();
        return [x, y, width, height].map(Math.round).join(' ');
      };
      return {
        page: box(document.scrollingElement),
        view: box(document.querySelector('.mg-view')),
        scroller: box(document.querySelector('.scroller')),
        above: at([...document.querySelectorAll('.above')].at(-1)),
        part: at(document.querySelector('.part')),
      };
    });
  /** Nothing to scroll to in the page or the panel, and, where `was` is given, all else as it was then. */
  const still = async (what, was) => {
    const now = await measure();
    const wrong = [];
    for (const name of ['page', 'view']) {
      const one = now[name];
      if (one.scrollHeight !== one.clientHeight) wrong.push(`the ${name} scrolls down ${one.scrollHeight - one.clientHeight} px`);
      if (one.scrollWidth !== one.clientWidth) wrong.push(`the ${name} scrolls sideways ${one.scrollWidth - one.clientWidth} px`);
    }
    if (was) {
      if (now.view.clientWidth !== was.view.clientWidth) wrong.push(`the panel is ${was.view.clientWidth - now.view.clientWidth} px narrower`);
      for (const name of ['scrollTop', 'scrollHeight', 'scrollWidth', 'clientWidth']) if (now.scroller[name] !== was.scroller[name]) wrong.push(`the scroller’s ${name} went from ${was.scroller[name]} to ${now.scroller[name]}`);
      for (const name of ['above', 'part']) if (now[name] !== was[name]) wrong.push(`${name === 'part' ? 'the part' : 'the words above'} moved from ${was[name]} to ${now[name]}`);
    }
    said(!wrong.length, `${what}${wrong.length ? `: ${wrong.join(', ')}` : ''}`);
    return now;
  };
  /** The words are in the element with that role, or that says so of itself. */
  const read = async (what, selector, attribute, value, words) => {
    const found = await page
      .waitForFunction(([selector, attribute, value, words]) => [...document.querySelectorAll(selector)].some((one) => one.getAttribute(attribute) === value && words.every((word) => one.textContent.includes(word))), [selector, attribute, value, words])
      .then(() => true, () => false);
    said(found, `${what}: read out (${attribute} ${value}): ${words.join(', ')}`);
  };

  /** A part drawn anew, scrolled to the foot. */
  const begin = async (part, step = '', foot = false) => {
    await page.evaluate(() => window.clear());
    await show(part, step, foot);
    await toFoot();
  };

  await begin('code');
  let was = await still('code low in a long page, no line marked');
  if (shots) await page.screenshot({ path: `${shots}/code-unmarked.png` });
  await show('code', 'first');
  await still('code, a line marked', was);
  await read('code', '.mg-code-marks', 'role', 'status', ['Running now: line 2.']);
  if (shots) await page.screenshot({ path: `${shots}/code-marked.png` });
  await show('code', 'second');
  await still('code, another line marked', was);
  await read('code', '.mg-code-marks', 'role', 'status', ['Stopped here: line 3.']);
  await show('code', '');
  await still('code, no line marked again', was);

  await begin('short', '', true);
  was = await still('code of one line at the foot of the page');
  await show('short', 'long', true);
  await still('code of one line at the foot, marked with a long sentence', was);
  await read('code at the foot', '.mg-code-marks', 'role', 'status', ['asked for it: line 1.']);

  await begin('figures');
  await still('a plain list of values');
  const heads = await page.getByRole('columnheader', { name: 'What it is set to' }).count();
  said(heads === 1, `a plain list of values: its heads read out (${heads} column header)`);

  await begin('pager');
  was = await still('page numbers alone');
  await show('pager', 'next');
  await still('page numbers, turned', was);
  await read('page numbers', '.mg-turn-live', 'aria-live', 'polite', ['Page 2 of 40']);

  await begin('doing');
  was = await still('a list of steps alone');
  await show('doing', 'next');
  await read('a list of steps', '.mg-doing-voice', 'role', 'status', ['Writing it, 2 of 2']);
  await still('a list of steps, the next begun', was);

  await begin('scene');
  was = await still('a moving picture');
  await page.evaluate(() => document.querySelector('[data-scene]').focus({ preventScroll: true }));
  await settle();
  await read('a moving picture', '[data-scene] + span', 'role', 'status', ['waiting for service']);
  await still('a moving picture, a thing chosen', was);

  await begin('messages');
  was = await still('messages that read out nothing');
  await show('messages', 'said');
  await read('messages', '.mg-messages-announcement', 'role', 'status', ['2 messages since you last read']);
  await still('messages that read out new ones', was);

  await begin('timeline');
  const low = () => page.evaluate(() => {
    const { scrollHeight, scrollWidth, clientHeight, clientWidth, scrollTop } = document.querySelector('.mg-timeline');
    return JSON.stringify({ scrollHeight, scrollWidth, clientHeight, clientWidth, scrollTop });
  });
  was = await still('a very low timeline');
  const before = await low();
  await show('timeline', 'chosen');
  await read('a very low timeline', '.mg-timeline-said', 'role', 'status', ['Cutting the long boards']);
  const after = await low();
  said(after === before, `a very low timeline, a span chosen: it has no more to scroll to (${before} then ${after})`);
  await still('a very low timeline, a span chosen', was);

  said(!errors.length, `no error on the page${errors.length ? `: ${errors.join('; ')}` : ''}`);
} finally {
  await browser.close();
}
process.exit(end('hiddenlines'));
