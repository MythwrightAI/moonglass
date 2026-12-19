// A table in somebody's words seen as a chart (moonglass-170), on the demo's Written tables: a quiet Chart beside a table with a
// column of numbers, seen as it is pointed at or has the keyboard, and none beside one of words; pressed, by the pointer or
// by Enter, the same columns stand drawn where the table was, in panels by their unit, with Table in the same place and the
// keyboard still on it; bars or lines; and what the reader chose is there after the page is loaded again.
//
//   node test/written.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('written', said);
const browser = await launch();
const VIEW = '[data-view="written"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const open = async () => {
    await page.goto(`${address}/?still&tier=full`);
    await page.waitForFunction(() => window.moonglassDemo?.app);
    await page.evaluate(() => window.moonglassDemo.app.openView('written'));
    await page.waitForSelector(`${VIEW} .mg-prose`);
    await viewOpened(page, { letGo: true });
  };
  await open();
  const first = page.locator(`${VIEW} .mg-written`).first();
  const turn = first.locator('.mg-written-turn');
  const seen = () => turn.evaluate((one) => getComputedStyle(one).opacity);
  const counts = await page.evaluate((view) => ({ tables: document.querySelectorAll(`${view} table`).length, turns: document.querySelectorAll(`${view} .mg-written-turn`).length }), VIEW);
  said(counts.tables === 3 && counts.turns === 2, `a table with a column of numbers has its Chart, one of words alone has none (${counts.turns} of ${counts.tables})`);

  await page.mouse.move(1400, 880);
  const rest = await seen();
  const table = await first.locator('.mg-prose-table').boundingBox();
  await first.locator('td').first().hover();
  const pointed = await seen();
  const at = await turn.boundingBox();
  const over = table.y - at.y - at.height;
  said(rest === '0' && pointed === '1' && Math.abs(at.x + at.width - table.x - table.width) < 1 && over > 0 && over < 5, `it is seen as the table is pointed at, over its right end and over none of it (${over.toFixed(1)} px above it)`);
  await pictures.look(page, 'written-table', { clip: await page.locator(`${VIEW} .mg-prose`).first().boundingBox() });

  await turn.click();
  await first.locator('.mg-plot svg').first().waitFor();
  const drawn = () => first.evaluate((one) => ({ panels: one.querySelectorAll('.mg-plot-panel').length, units: [...one.querySelectorAll('.mg-plot-unit')].map((each) => each.textContent), table: one.querySelectorAll('table').length, says: one.querySelector('.mg-written-turn').textContent.trim() }));
  const chart = await drawn();
  const there = await turn.boundingBox();
  const room = await first.boundingBox();
  said(chart.panels === 3 && chart.units.join() === 'MiB,min' && chart.table === 0 && chart.says === 'Table', `pressed, its columns are drawn in its place, a panel a unit (${chart.panels}: ${chart.units.join(', ')})`);
  said(Math.abs(there.x + there.width - room.x - room.width) < 1 && there.y + there.height <= room.y, 'Table stands over its right end, to go back');
  await page.mouse.move(1400, 880);
  await page.evaluate(() => document.activeElement.blur());
  await pictures.look(page, 'written-chart', { clip: await first.boundingBox() });

  // Kept, and by the keys.
  await open();
  said((await drawn()).says === 'Table', 'it is a chart still after the page is loaded again');
  await turn.focus();
  await page.keyboard.press('Enter');
  const back = await drawn();
  const held = await turn.evaluate((one) => document.activeElement === one);
  await page.keyboard.press('Enter');
  const again = await drawn();
  said(back.table === 1 && back.says === 'Chart' && held && again.panels === 3, 'by Enter it is the table again and the chart once more, the keyboard staying on the one button');
  await first.locator('.mg-segmented [role="radio"]', { hasText: 'Lines' }).click();
  await first.locator('.mg-plot-line').first().waitFor({ state: 'attached' });
  await open();
  said((await first.locator('.mg-plot-line').count()) > 0, 'lines chosen in place of bars are lines after the page is loaded again');

  // A message's, in its own measures; numbers that go up along the bottom are lines as they come.
  const second = page.locator(`${VIEW} .mg-written`).nth(1);
  await second.locator('td').first().hover();
  await second.locator('.mg-written-turn').click();
  await second.locator('.mg-plot-line').first().waitFor({ state: 'attached' });
  said((await second.locator('.mg-plot-line').count()) === 2, 'a table by the hour is lines as it comes');
  await open();
  said((await second.locator('table').count()) === 1, 'one with nowhere to be kept is a table again on the next visit');

  // The room round a table (moonglass-215): between words, two in a row, first and last, wide and narrow, in a page, a message, a
  // channel and a narrow panel.
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const numbers = '| Hall | Cars |\n|---|---:|\n| North | 62 |\n| South | 58 |\n';
    const words = '| Hall | What is built there |\n|---|---|\n| North | Doors |\n';
    const wide = `| ${Array.from({ length: 12 }, (_, n) => `Station ${n}`).join(' | ')} |\n|${'---:|'.repeat(12)}\n| ${Array.from({ length: 12 }, (_, n) => n).join(' | ')} |\n`;
    const source = `Before it.\n\n${numbers}\nBetween them.\n\n${words}\n${numbers}\nAnd under.\n\n${wide}\nThe end.`;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-room' }));
    box.style.cssText = 'position:fixed;inset:0;z-index:60;overflow:auto;padding:20px;display:flex;gap:24px;align-items:flex-start;background:var(--mg-panel-solid)';
    const at = Date.UTC(2026, 11, 14, 9);
    const said = { messages: () => [{ id: 'one', author: 'ana', name: 'Ana Lima', at, text: source }, { id: 'two', author: 'ben', name: 'Ben Okafor', at: at + 1e6, text: numbers }], stands: () => 'here' };
    const part = (id, width, children) => h('div', { 'data-room': id, style: `flex:none;width:${width}px`, children }, id);
    preact.render(jsxs(preact.Fragment, { children: [
      part('page', 420, h(kit.Prose, { source, id: 'room-page', charts: true })),
      part('message', 420, h(kit.Prose, { source, id: 'room-message', compact: true, charts: true })),
      part('narrow', 220, h(kit.Prose, { source, id: 'room-narrow', compact: true, charts: true })),
      part('first', 220, h(kit.Prose, { source: numbers, id: 'room-first', compact: true, charts: true })),
    ] }), box);
    const list = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-channel' }));
    list.style.cssText = 'display:none;position:fixed;left:20px;top:20px;width:480px;height:640px;z-index:61;background:var(--mg-panel-solid)';
    preact.render(h(kit.MessageList, { label: 'Tables', now: at + 1e8, source: said, look: 'channel' }), list);
  });
  await page.waitForSelector('#check-room [data-room="first"] table');
  const rooms = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#check-room [data-room]')].map((part) => {
    const prose = part.querySelector('.mg-prose');
    const box = (one) => one.getBoundingClientRect();
    const kids = [...prose.children].filter((one) => box(one).height > 0);
    const isTable = (one) => one.matches('.mg-prose-table, .mg-written');
    const gaps = kids.slice(1).map((one, n) => ({ table: isTable(one) || isTable(kids[n]), px: Math.round((box(one).top - box(kids[n]).bottom) * 10) / 10 }));
    const turns = [...prose.querySelectorAll('.mg-written-turn')].map((one) => ({ under: box(one.parentElement).top - box(one).bottom, right: box(one.parentElement).right - box(one).right, over: box(one).top - (one.parentElement.previousElementSibling ? box(one.parentElement.previousElementSibling).bottom : box(prose).top - parseFloat(getComputedStyle(one.parentElement).marginTop)) }));
    return [part.dataset.room, { gaps: gaps.filter((one) => one.table).map((one) => one.px), turns, fits: kids.every((one) => box(one).right <= box(part).right + 0.5), tall: box(prose).height }];
  })));
  const stands = await rooms();
  const [inPage, inMessage, inNarrow] = [stands.page, stands.message, stands.narrow];
  said([inPage, inMessage, inNarrow].every((one) => one.gaps.length === 7 && one.gaps.every((px) => Math.abs(px - 24) < 0.6) && one.fits), `a table stands as clear of what is over it as of what is under it, two in a row too, in a page, a message and a narrow panel (${[...new Set([...inPage.gaps, ...inMessage.gaps, ...inNarrow.gaps])].join(', ')} px)`);
  said([inPage, inMessage, inNarrow].every((one) => one.turns.length === 3 && one.turns.every((turn) => turn.under > 0 && turn.over >= 0 && Math.abs(turn.right) < 0.6)), 'its button is inside that room at its right end, over neither the table nor the words above');
  await page.hover('#check-room [data-room="message"] td');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#check-room [data-room="message"] .mg-written-turn')).opacity === '1');
  const pointedAt = await rooms();
  said(pointedAt.message.tall === stands.message.tall && pointedAt.message.gaps.join() === stands.message.gaps.join(), 'nothing moves as the button appears');
  await pictures.look(page, 'table-room', { clip: await page.locator('#check-room [data-room="message"]').boundingBox() });
  const way = await page.evaluate(() => { const one = document.querySelector('#check-room [data-room="message"] .mg-written'); const [table, turn] = [one.getBoundingClientRect(), one.querySelector('.mg-written-turn').getBoundingClientRect()]; return { x: turn.x + turn.width / 2, from: table.top + 4, to: turn.y + turn.height / 2 }; });
  await page.mouse.move(way.x, way.from);
  const seenOnTheWay = [];
  for (let y = way.from; y >= way.to; y -= 1) {
    await page.mouse.move(way.x, y);
    seenOnTheWay.push(await page.evaluate(() => getComputedStyle(document.querySelector('#check-room [data-room="message"] .mg-written-turn')).opacity));
  }
  said(seenOnTheWay.every((one) => one === '1'), 'the button stays in sight on the way up to it');
  await page.evaluate(() => { document.querySelector('#check-room').style.display = 'none'; document.querySelector('#check-channel').style.display = ''; });
  await page.waitForSelector('#check-channel .mg-prose-table');
  const channel = await page.evaluate(() => {
    const box = (one) => one.getBoundingClientRect();
    const table = document.querySelector('#check-channel [data-key="one"] .mg-prose-table');
    const alone = document.querySelector('#check-channel [data-key="two"] .mg-prose-table');
    return { over: box(table).top - box(table.previousElementSibling).bottom, under: box(table.nextElementSibling).top - box(table).bottom, alone: box(alone).top - box(alone.closest('.mg-message-words')).top };
  });
  said(Math.abs(channel.over - 24) < 0.6 && Math.abs(channel.under - 24) < 0.6 && channel.alone < 12, `in a channel too (${channel.over.toFixed(1)} and ${channel.under.toFixed(1)} px), one right under the name ${channel.alone.toFixed(1)} px from it`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('written'));
