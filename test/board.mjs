// A board (decision 0030), on the demo's orders (Alt+B): a column of 300 cards drawing only those in sight; the keyboard
// through the cards; a card moved by Alt and an arrow and by `m` and a column's letter; moves refused as a server would
// (a column at its limit, an order shipped before what it waits on), said as a toast with the card back; a card dragged
// to another column with a ghost and a drop line, and a drag called off by Esc; Enter opening a card. Its shot is held
// to a baseline.
//
//   node test/board.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('board', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.mg-board-card');
  await page.waitForTimeout(300);
  const columnOf = (id) => page.evaluate((id) => document.querySelector(`[data-card="${id}"]`)?.closest('[data-column-id]')?.dataset.columnId ?? null, id);
  const counts = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.mg-board-column')].map((one) => [one.dataset.columnId, one.querySelector('.mg-board-count').textContent])));
  const focused = () => page.evaluate(() => document.activeElement?.dataset.card ?? null);
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);

  // A long column draws only the cards in sight.
  const drawn = await page.locator('[data-column-id="ordered"] .mg-board-card').count();
  said((await counts()).ordered === '300' && drawn > 0 && drawn <= 24, `a column of 300 cards draws only those in sight (${drawn} drawn)`);

  // The keyboard: across to the next column, along it, to its end.
  await page.locator('[data-card="SO-52011"]').focus();
  await page.keyboard.press('ArrowRight');
  const across = await focused();
  await page.keyboard.press('ArrowDown');
  const along = await focused();
  await page.keyboard.press('End');
  const last = await focused();
  said(across === 'SO-52000' && along === 'SO-52001' && last === 'SO-52003', `the arrows go across and along the columns, End to a column's last (${across}, ${along}, ${last})`);

  // Alt and an arrow move a card to the column beside; one past a column's limit is refused, and stays.
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(250);
  const moved = await columnOf('SO-52003');
  const full = await counts();
  await page.locator('[data-card="SO-52002"]').focus();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(350);
  said(moved === 'painting' && full.painting === '4 / 4' && (await columnOf('SO-52002')) === 'building' && /Painting holds at most 4/.test((await toast()) ?? ''), `Alt+→ moves a card to the next column; past a column's limit it is refused, said, and stays (${await toast()})`);

  // `m` and a column's letter: an order shipped before what it waits on is refused.
  await page.locator('[data-card="SO-52007"]').focus();
  await page.keyboard.press('m');
  const asked = await page.locator('.mg-board-naming').textContent();
  await page.keyboard.press('e');
  await page.waitForTimeout(350);
  said(/a Ordered/.test(asked ?? '') && (await columnOf('SO-52007')) === 'testing' && /waits on SO-52004/.test((await toast()) ?? ''), `m and a column's letter move a card; shipping one before what it waits on is refused (${await toast()})`);

  // The pointer: a card dragged to another column, a ghost under it and a line where it would land. The board kept the
  // column the keyboard went to in sight; Home on the first column's card brings it back.
  await page.locator('[data-card="SO-52011"]').focus();
  await page.waitForTimeout(150);
  const from = await page.locator('[data-card="SO-52011"]').boundingBox();
  const into = await page.locator('[data-column-id="building"] .mg-board-cards').boundingBox();
  await page.mouse.move(from.x + 40, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 140, { steps: 10 });
  await page.waitForTimeout(150);
  const midway = await page.evaluate(() => ({ ghost: document.querySelector('.mg-board-ghost')?.textContent, line: Boolean(document.querySelector('[data-column-id="building"] .mg-board-drop')) }));
  await pictures.look(page, 'board-drag', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.mouse.up();
  await page.waitForTimeout(350);
  said(midway.ghost && midway.line && (await columnOf('SO-52011')) === 'building', `a card dragged shows a ghost and a line where it lands, and moves there (${midway.ghost})`);

  // Esc calls a drag off: nothing moves.
  const second = await page.locator('[data-card="SO-52012"]').boundingBox();
  await page.mouse.move(second.x + 40, second.y + 30);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 60, { steps: 8 });
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(300);
  said((await columnOf('SO-52012')) === 'ordered' && (await page.locator('.mg-board-ghost').count()) === 0, 'Esc calls a drag off and the card stays');

  // Enter opens a card; the end of a long column is reached by End, still drawing only those in sight.
  await page.locator('[data-card="SO-52012"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const opened = await toast();
  await page.keyboard.press('End');
  await page.waitForTimeout(250);
  const bottom = await focused();
  const stillFew = await page.locator('[data-column-id="ordered"] .mg-board-card').count();
  said(/^SO-52012:/.test(opened ?? '') && bottom === 'SO-52310' && stillFew <= 24, `Enter opens a card; End reaches the last of 300, still drawing only ${stillFew} (${bottom})`);

  // The board's view put out of sight with a card picked at a column's end: the page goes on answering (0.48.1; it asked
  // the hidden column to scroll every frame, for ever).
  await page.evaluate(() => document.activeElement?.blur());
  const away = Date.now();
  await page.keyboard.press('Alt+8');
  const answered = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))).catch(() => false);
  said(answered && Date.now() - away < 5000, `the board put out of sight with a card picked, the page still answers (${Date.now() - away} ms)`);
  await page.keyboard.press('Alt+b');
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('board'));
