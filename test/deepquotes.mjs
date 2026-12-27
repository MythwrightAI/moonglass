// Very many quotes and lists in each other (moonglass-379), on a page of its own: ten messages in a list 600 px wide,
// among them 4,000 quote marks, 2,000 list marks and 2,000 task marks, each message under 2,000 px tall, nothing to
// scroll sideways to, and End bringing the last words into sight. Eight deep, in every look of Prose and in quotes in
// boxes, is drawn to the pixel as without the rules for what is deeper; the ninth stands where the eighth does. It needs
// `./build` (for the kit's sheets) and no server. `--shots <folder>` writes the list's picture with and without the rules.
//
//   node test/deepquotes.mjs

import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const browser = await launch();
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;

try {
  const page = await browser.newPage({ viewport: { width: 640, height: 760 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html data-theme="grid-iron"><body style="margin:0"><div id="root"></div></body></html>');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/deepquotescase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  const settle = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));

  /** Takes the rules for what is nine deep and more out of the sheets, or puts them back: the page as it was before. */
  const without = (off) =>
    page.evaluate((off) => {
      window.kept ??= [];
      if (!off) {
        for (const { sheet, at, text } of window.kept.splice(0).reverse()) sheet.insertRule(text, at);
        return;
      }
      for (const sheet of document.styleSheets)
        for (let at = sheet.cssRules.length - 1; at >= 0; at -= 1)
          if (sheet.cssRules[at].selectorText?.includes('mg-prose-deep')) {
            window.kept.push({ sheet, at, text: sheet.cssRules[at].cssText });
            sheet.deleteRule(at);
          }
    }, off);

  // Eight deep: quotes, lists, tasks and the three in turn.
  const eight = [
    `${'> '.repeat(8)}eight quotes`,
    `${'- '.repeat(8)}eight lists`,
    Array.from({ length: 8 }, (_, n) => `${'  '.repeat(n)}- [ ] task ${n + 1}`).join('\n'),
    `${'> - '.repeat(4)}in turn`,
    `${'1. '.repeat(8)}numbered`,
  ].join('\n\n');
  const places = () => page.evaluate(() => [...document.querySelectorAll('.mg-prose, .mg-prose *')].map((one) => { const box = one.getBoundingClientRect(); return [one.tagName, box.x, box.y, box.width, box.height].join(' '); }));
  for (const [look, boxed] of [['plain', 0], ['compact', 0], ['page', 0], ['article', 0], ['plain', 1], ['compact', 1]]) {
    const name = boxed ? `${look}, quotes in boxes` : look;
    await page.evaluate((boxed) => document.documentElement.style.setProperty('--mg-prose-quote-box', String(boxed)), boxed);
    await page.evaluate(([text, look]) => window.showProse(text, look), [eight, look]);
    await settle();
    const now = await places();
    await without(true);
    const before = await places();
    await without(false);
    const differ = now.filter((one, at) => one !== before[at]).length;
    said(now.length > 40 && now.length === before.length && differ === 0, `${name}: eight deep drawn as before, ${now.length} elements, ${differ} elsewhere`);

    // The ninth and twelfth: each quote, list and task where the eighth stands.
    const deeper = [`${'> '.repeat(12)}quoted words`, Array.from({ length: 12 }, (_, n) => `${'  '.repeat(n)}- item ${n + 1}`).join('\n'), Array.from({ length: 12 }, (_, n) => `${'  '.repeat(n)}* [ ] task ${n + 1}`).join('\n')].join('\n\nand then\n\n');
    await page.evaluate(([text, look]) => window.showProse(text, look), [deeper, look]);
    await settle();
    const lefts = await page.evaluate(() => {
      const prose = document.querySelector('.mg-prose');
      const left = (one) => Math.round(one.getBoundingClientRect().left);
      const items = (words) => [...prose.querySelectorAll('li')].filter((one) => one.querySelector(':scope > span, :scope > .mg-prose-task-body > span')?.textContent.startsWith(words)).map((one) => left(one.querySelector('span')));
      const quotes = [...prose.querySelectorAll('blockquote')].map((one) => left(one.firstElementChild));
      const boxes = [...prose.querySelectorAll('input')].map((one) => { const box = one.getBoundingClientRect(); return box.width > 0 && box.right <= one.closest('li').querySelector('span').getBoundingClientRect().left; });
      return { quotes: quotes.slice(7), lists: items('item').slice(7), tasks: items('task').slice(7), boxes: boxes.every(Boolean), deep: prose.querySelectorAll('.mg-prose-deep').length };
    });
    const still = (all) => all.length === 5 && all.every((one) => one === all[0]);
    said(still(lefts.quotes) && still(lefts.lists) && still(lefts.tasks) && lefts.boxes && lefts.deep === 12, `${name}: from the eighth to the twelfth the words stand at one place (quotes ${lefts.quotes[0]}, lists ${lefts.lists[0]}, tasks ${lefts.tasks[0]} px), each task's box before its words`);
  }
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-prose-quote-box'));

  // The list.
  const list = '.mg-messages-list';
  const show = async (which) => {
    await page.evaluate((which) => window.showList(which), which);
    await page.waitForSelector(`${list} .mg-message`);
    await settle();
  };
  await show('ten');
  const walk = async () => {
    const tall = {};
    let wide = 0;
    await page.evaluate((list) => (document.querySelector(list).scrollTop = 0), list);
    for (let step = 0; step < 400; step += 1) {
      await settle();
      const seen = await page.evaluate((list) => {
        const box = document.querySelector(list);
        const lines = [...box.querySelectorAll('.mg-message')].map((one) => [one.dataset.key, Math.round(one.getBoundingClientRect().height)]);
        const foot = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
        const wide = box.scrollWidth - box.clientWidth;
        box.scrollTop += 500;
        return { lines, foot, wide };
      }, list);
      for (const [key, height] of seen.lines) tall[key] = height;
      wide = Math.max(wide, seen.wide);
      if (seen.foot) break;
    }
    return { tall, wide };
  };
  const now = await walk();
  const heights = Object.values(now.tall);
  said(heights.length === 10 && Math.max(...heights) < 2000, `ten messages, each under 2,000 px tall: ${Object.entries(now.tall).map(([key, height]) => `${key} ${height}`).join(', ')}`);
  said(now.wide <= 0, `nothing to scroll sideways to (${now.wide} px)`);
  const endShowsTen = async () => {
    await page.evaluate((list) => (document.querySelector(list).scrollTop = 0), list);
    await settle();
    await page.locator(`${list} .mg-message`).first().focus();
    await page.keyboard.press('End');
    await page.waitForFunction(() => document.activeElement?.dataset.key === 'm10').catch(() => {});
    await settle();
    return page.evaluate((list) => {
      const box = document.querySelector(list);
      const words = [...box.querySelectorAll('p')].find((one) => one.textContent === 'The words of message ten.');
      if (!words) return false;
      const at = words.getBoundingClientRect();
      const room = box.getBoundingClientRect();
      return at.top >= room.top && at.bottom <= room.bottom + 1;
    }, list);
  };
  said(await endShowsTen(), 'after End the words of message ten are in sight');

  await show('one');
  const one = await walk();
  said(one.wide <= 0 && (await endShowsTen()), `4,000 quote marks in one message (${one.tall.m9} px, its words the marks past the reader’s hundred): nothing sideways (${one.wide} px), End shows the message after it`);
  if (shots) {
    for (const [name, off] of [['after', false], ['before', true]]) {
      await without(off);
      await show('one');
      await page.evaluate((list) => (document.querySelector(list).scrollTop = 0), list);
      await settle();
      await page.screenshot({ path: `${shots}/${name}.png` });
    }
    const alone = await walk();
    await show('ten');
    const ten = await walk();
    console.log(`without the rules: one message ${JSON.stringify(alone.tall)}, ${alone.wide} px sideways; ten ${JSON.stringify(ten.tall)}, ${ten.wide} px sideways`);
    await without(false);
  }
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('deepquotes'));
