// A view's layouts and colours (decision 0036), on the demo's Orders: a gallery of cards grouped into bands, drawn only
// in sight, walked by the arrows, opened by Enter, chosen with Ctrl and a click; the same view as a list; a calendar by
// the orders' due dates, walked a day, a week and a month by the keys, a day's many orders listed to choose from, a
// chip opened by a click; a colour given by a rule to the rows that keep to it. Its shots are held to baselines.
//
//   node test/layouts.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('layouts', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.click('[data-group="main"] .mg-tab[role="tab"]:has-text("Orders")');
  await page.waitForSelector('.mg-views-tab');
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);
  const focusedCard = () => page.evaluate(() => Number(document.activeElement?.dataset.cardAt ?? -1));
  const bar = () => page.evaluate(() => document.querySelector('.mg-bulk:not([data-presence="leaving"]) .mg-bulk-said')?.textContent ?? null);
  const MASK = ['.mg-topbar .mg-spark', '.mg-toasts'];

  // A gallery: cards in bands, only those in sight drawn, coloured by the view's rules.
  await page.click('.mg-views-tab:has-text("Cards")');
  await page.waitForSelector('.mg-card');
  await page.waitForTimeout(300);
  const drawn = await page.locator('.mg-card').count();
  said(await page.locator(".mg-card .mg-choice-tag").count() >= drawn, "Every order shows its state as a tag");
  const bands = await page.locator('.mg-cards-band').allTextContents();
  const coloured = await page.locator('.mg-card[data-colour="green"]').count();
  said(drawn > 4 && drawn < 80 && /^Coupe GT · \d+$/.test(bands[0] ?? '') && coloured > 0, `a gallery draws the cards in sight (${drawn} of 2,400), in bands (${bands[0]}), coloured by the view's rules (${coloured} green)`);
  await pictures.look(page, 'layouts-gallery', { mask: MASK });

  // The keys: across, down keeping the place across, to the end; Enter opens.
  await page.locator('.mg-card').first().click();
  const first = await focusedCard();
  await page.keyboard.press('ArrowRight');
  const right = await focusedCard();
  const across = await page.evaluate(() => getComputedStyle(document.querySelector('.mg-cards-line')).gridTemplateColumns.split(' ').length);
  await page.keyboard.press('ArrowDown');
  const down = await focusedCard();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const opened = await toast();
  await page.keyboard.press('End');
  await page.waitForTimeout(250);
  const last = await focusedCard();
  said(right === first + 1 && down === right + across && /^SO-\d+: /.test(opened ?? '') && last > 2000, `the arrows go across and down the cards (${first}, ${right}, ${down}; ${across} across), Enter opens one (${opened}), End goes to the last (${last})`);

  // Chosen with Ctrl and a click, as in a table; Esc lets them go.
  await page.keyboard.press('Home');
  await page.waitForTimeout(200);
  const cards = page.locator('.mg-card');
  await cards.nth(0).click({ modifiers: ['Control'] });
  await cards.nth(2).click({ modifiers: ['Control'] });
  const two = await bar();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  said(two === '2 orders chosen' && (await bar()) === null, `cards are chosen with Ctrl and a click (${two}), and let go with Esc`);

  // The same view as a list.
  await page.click('.mg-views-layout button[aria-label="Layout"], .mg-views-layout [aria-label^="Layout"]');
  await page.waitForTimeout(200);
  await page.click('.mg-menu-item:has-text("List"), [role="option"]:has-text("List")');
  await page.waitForSelector('.mg-cards-list .mg-card');
  const lines = await page.locator('.mg-cards-list .mg-card').count();
  said(await page.locator(".mg-cards-list .mg-choice-tag").count() >= lines, "The same tags stand at the end of each list row");
  said(lines > 6, `the view as a list, a card a line (${lines} drawn)`);

  // A calendar by the due date: January 2027 first, a day's orders as chips with how many more.
  await page.click('.mg-views-tab:has-text("Due")');
  await page.waitForSelector('.mg-month-day');
  await page.waitForTimeout(200);
  const month = await page.locator('.mg-month-name').textContent();
  const day = page.locator('[data-date="2027-01-04"]');
  const chips = await day.locator('.mg-month-chip').count();
  const more = await day.locator('.mg-month-more').textContent();
  said(month === 'January 2027' && chips === 3 && /^\+\d+ more$/.test(more ?? ''), `a calendar by the due date: ${month}, three orders on a day and ${more}`);
  await pictures.look(page, 'layouts-calendar', { mask: MASK });

  // The keys: a day, a week, a month (the month shown follows); back a month, Enter lists a day's orders, the arrows and
  // Enter open one.
  await day.locator('.mg-month-date').click();
  await page.keyboard.press('ArrowRight');
  const next = await page.evaluate(() => document.activeElement?.dataset.date);
  await page.keyboard.press('ArrowDown');
  const week = await page.evaluate(() => document.activeElement?.dataset.date);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(150);
  const later = await page.evaluate(() => document.activeElement?.dataset.date);
  const laterMonth = await page.locator('.mg-month-name').textContent();
  said(next === '2027-01-05' && week === '2027-01-12' && later === '2027-02-12' && laterMonth === 'February 2027', `the keys go a day, a week and a month (${next}, ${week}, ${later}; ${laterMonth})`);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-month-list .mg-month-chip');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  said(/^SO-\d+$/.test(second ?? '') && (await toast())?.startsWith(`${second}: `), `Enter lists a day's orders; the arrows and Enter open one (${await toast()})`);
  await page.locator('[data-date="2027-02-03"] .mg-month-chip').first().click();
  await page.waitForTimeout(200);
  said(/^SO-\d+: /.test((await toast()) ?? ''), `a click on a chip opens its order (${await toast()})`);

  // A colour by a rule: + Colour on the shared view, the rows that keep to it tinted, the rule a chip.
  await page.click('.mg-views-tab:has-text("All orders")');
  await page.waitForSelector('.mg-views-table .mg-row');
  await page.click('.mg-views-filter:has-text("+ Colour")');
  await page.waitForSelector('.mg-views-rule-form');
  await page.click('.mg-views-rule-form [aria-label^="Column"]');
  await page.click('.mg-menu-item:has-text("State"), [role="option"]:has-text("State")');
  await page.fill('.mg-views-rule-form input[aria-label="Value"]', 'Testing');
  await page.click('.mg-views-rule-form button[type="submit"]');
  await page.waitForTimeout(300);
  const tinted = await page.evaluate(() => [...document.querySelectorAll('.mg-views-table .mg-row[data-colour]')].map((row) => [row.dataset.colour, row.querySelectorAll('[role="gridcell"]')[3]?.textContent]));
  const chip = await page.locator('.mg-views-colour').textContent();
  said(tinted.length > 0 && tinted.every(([colour, state]) => colour === 'green' && state === 'Testing') && /State is Testing/.test(chip ?? '') && (await page.locator('.mg-views-draft').count()) === 1, `a colour for the rows that keep to a rule (${tinted.length} rows in sight tinted; ${chip?.replace('×', '').trim()}), a draft of the shared view`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('layouts'));
