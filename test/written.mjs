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
  said(rest === '0' && pointed === '1' && at.x >= table.x + table.width && Math.abs(at.y - table.y) < 1, `it is seen as the table is pointed at, at its top right and over nothing (${Math.round(at.x - table.x - table.width)} px beside it)`);
  await pictures.look(page, 'written-table', { clip: await page.locator(`${VIEW} .mg-prose`).first().boundingBox() });

  await turn.click();
  await first.locator('.mg-plot svg').first().waitFor();
  const drawn = () => first.evaluate((one) => ({ panels: one.querySelectorAll('.mg-plot-panel').length, units: [...one.querySelectorAll('.mg-plot-unit')].map((each) => each.textContent), table: one.querySelectorAll('table').length, says: one.querySelector('.mg-written-turn').textContent.trim() }));
  const chart = await drawn();
  const there = await turn.boundingBox();
  const room = await first.boundingBox();
  said(chart.panels === 3 && chart.units.join() === 'MiB,min' && chart.table === 0 && chart.says === 'Table', `pressed, its columns are drawn in its place, a panel a unit (${chart.panels}: ${chart.units.join(', ')})`);
  said(Math.abs(there.x + there.width - room.x - room.width) < 1 && Math.abs(there.y - room.y) < 1, 'Table stands at the top right, to go back');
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
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('written'));
