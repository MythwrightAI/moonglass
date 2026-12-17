// A table's gallery and month as Mythwright draws them (gaps 175 and 176), on the demo's Notebook in its grid iron look:
// no Titled by over the cards, each card 96 px tall at least, at least 220 px wide, 20 px from the page's edges and 12
// apart, 12 px in on the panel's ground (Mythwright's first); the month placed by the moment each note was made (a time field), its name at
// 15 px and its dates at 11.5 px in the words' letters, with no Placed by and no Month, Week and Day; a note opened from
// its day; the head's room as Mythwright's table head, the tabs 12 px under it and the tools 30 px (gap 170), and 13 with
// no rim round the group, standing where they stood in the window (moonglass-108). Its shot `notebook-month`.
//
//   node test/notebook.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('notebook', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-notebook';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Notebook');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-card`);

  const cards = await page.evaluate((body) => {
    const root = document.querySelector(body);
    const room = root.querySelector('.mg-cards').getBoundingClientRect();
    const all = [...root.querySelectorAll('.mg-card')].map((one) => one.getBoundingClientRect());
    const first = root.querySelector('.mg-card');
    const s = getComputedStyle(first);
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-panel-solid)';
    document.body.append(probe);
    const ground = getComputedStyle(probe).color;
    probe.remove();
    return {
      room: { left: room.left, width: room.width, top: room.top },
      all: all.map((b) => ({ left: b.left, top: b.top, width: b.width, height: b.height })),
      padding: s.padding,
      ground: s.backgroundColor,
      expected: ground,
      titled: [...root.querySelectorAll('label, .mg-field-label')].some((one) => /Titled by|Placed by/.test(one.textContent)),
    };
  }, body);
  const [a, b] = cards.all;
  const columns = Math.floor((cards.room.width - 40 + 12) / (220 + 12));
  const width = (cards.room.width - 40 - 12 * (columns - 1)) / columns;
  // The head's room as Mythwright's table head (gap 170): the view tabs 12 px under the head's last line, the row of tools
  // 30 px tall.
  const measured = () =>
    page.evaluate(() => {
      const view = document.querySelector('.mg-view:not([hidden]) .demo-notebook');
      const head = view.querySelector('.mg-page-head');
      const last = head.getBoundingClientRect().bottom - parseFloat(getComputedStyle(head).paddingBottom);
      const tabs = view.querySelector('.mg-viewtabs').getBoundingClientRect().top;
      return { tabs: tabs - last, at: tabs, tools: view.querySelector('.mg-viewtools').getBoundingClientRect().height };
    });
  const head = await measured();
  said(near(head.tabs, 12) && near(head.tools, 30), `the view tabs ${head.tabs.toFixed(1)} px under the head's last line, the row of tools ${head.tools} px tall`);
  // With no rim round the group (`dock-rim` 0, as Mythwright's client runs to the window's top), the page is a pixel
  // higher and the tabs a pixel further under the head: where they stood in the window (moonglass-108).
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-rim': 0 }));
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.mg-view:not([hidden])').closest('.mg-group')).borderTopWidth === '0px');
  const rimless = await measured();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-rim': 1 }));
  said(near(rimless.tabs, 13) && near(rimless.at, head.at), `with no rim the view tabs are ${rimless.tabs.toFixed(1)} px under the head's last line, ${(rimless.at - head.at).toFixed(1)} px from where they stood`);
  said(!cards.titled, 'no Titled by stands over the cards');
  said(near(a.left - cards.room.left, 20) && near(a.top - cards.room.top, 20) && near(b.left - a.left - a.width, 12) && near(a.width, width, 0.6), `the cards stand 20 px from the page's edges and 12 apart, ${a.width.toFixed(1)} px wide (${columns} a line)`);
  said(near(a.height, Math.max(96, 34 + 22 * 2 + 20)) && a.height >= 96 && cards.padding === '12px', `a card is ${a.height} px tall, at least 96, ${cards.padding} in`);
  said(cards.ground === cards.expected, `a card is on the panel's ground, Mythwright's first (${cards.ground})`);

  await page.click(`${body} [role="tab"]:has-text("By day made")`);
  await page.waitForSelector(`${body} .mg-month-grid`);
  const month = await page.evaluate((body) => {
    const root = document.querySelector(body);
    const name = getComputedStyle(root.querySelector('.mg-month-name'));
    const date = getComputedStyle(root.querySelector('.mg-month-date'));
    const day = (d) => root.querySelectorAll(`[data-date="${d}"] .mg-month-chip`).length;
    return {
      name: { size: name.fontSize, line: name.lineHeight, text: root.querySelector('.mg-month-name').textContent },
      date: { size: date.fontSize, line: date.lineHeight, family: date.fontFamily, words: getComputedStyle(root).fontFamily },
      placed: [day('2026-12-01'), day('2026-12-03'), day('2026-12-09'), day('2026-12-12')],
      spans: Boolean(root.querySelector('.mg-month-spans')),
      days: root.querySelectorAll('.mg-month-day').length,
      titled: [...root.querySelectorAll('label, .mg-field-label')].some((one) => /Placed by/.test(one.textContent)),
    };
  }, body);
  said(month.placed.join(',') === '1,2,1,1', `each note is placed on the day it was made, by its moment (${month.placed.join(', ')})`);
  said(month.name.size === '15px' && month.name.line === '21.75px' && /December 2026/.test(month.name.text), `the month names itself at ${month.name.size} on ${month.name.line} (${month.name.text})`);
  said(month.date.size === '11.5px' && month.date.line === '16.675px' && month.date.family === month.date.words, `a date is at ${month.date.size} on ${month.date.line} in the words' own letters (${month.date.family} against ${month.date.words})`);
  said(!month.spans && !month.titled, 'no Month, Week and Day, and no Placed by');
  said(month.days === 35, `December 2026 is only the five weeks it touches (${month.days} days)`);
  // Gap 237: the month's head as Mythwright's, the name at the left and ‹ Today › quiet at the right, the grid 8 px under.
  const head2 = await page.evaluate((body) => {
    const root = document.querySelector(body);
    const month = root.querySelector('.mg-month').getBoundingClientRect();
    const head = root.querySelector('.mg-month-head');
    const order = [...head.children].map((one) => one.className.replace('mg-', '').split(' ')[0]);
    const name = head.querySelector('.mg-month-name').getBoundingClientRect();
    const today = head.querySelector('.mg-month-today');
    const t = today.getBoundingClientRect();
    const grid = root.querySelector('.mg-month-grid').getBoundingClientRect();
    return { order: order.join(' '), said: head.querySelector('.mg-month-said')?.textContent, nameLeft: name.left - month.left, top: head.getBoundingClientRect().top - month.top, today: [t.height, getComputedStyle(today).borderTopWidth], right: month.right - head.lastElementChild.getBoundingClientRect().right, gap: grid.top - head.getBoundingClientRect().bottom };
  }, body);
  said(head2.order === 'month-name month-said month-step month-today month-step' && head2.said === 'by the day each was made', `its head as Mythwright's: ${head2.order} ("${head2.said}")`);
  said(near(head2.nameLeft, 20) && near(head2.top, 0) && near(head2.right, 20) && near(head2.gap, 8), `the name 20 px in at the top, ‹ Today › 20 px from the right, the grid ${head2.gap} px under`);
  said(near(head2.today[0], 28) && head2.today[1] === '0px', `Today quiet, ${head2.today[0]} px tall`);
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'notebook-month', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.click(`${body} [data-date="2026-12-09"] .mg-month-chip`);
  await page.waitForSelector('.mg-toast:has-text("Seat rails: opened")');
  said(true, 'a note is opened from its day');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('notebook'));
