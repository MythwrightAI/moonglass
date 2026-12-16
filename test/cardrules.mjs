// The Mockups in grid iron (gap 235, moonglass-105): a gallery grouped by the page each is of, the groups the app's with no
// "Grouped by" among the view's chips, a rule between one group and the next as
// Mythwright's mockups have: none over the first, the cards still 4 px under the top; the rule 1 px in the line's colour
// across the room, 18 px under the first group's cards and 18 over the next's; ↓ from the first group to the next. The
// shot `card-rules`.
//
//   node test/cardrules.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('cardrules', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-sketches';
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
  await palette('Open view: Mockups');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-cards-rule:not([data-first])`);

  const read = await page.evaluate((body) => {
    const root = document.querySelector(body);
    const probe = document.createElement('span');
    root.append(probe);
    probe.style.color = 'var(--mg-line)';
    const line = getComputedStyle(probe).color;
    probe.remove();
    const room = root.querySelector('.mg-cards-room').getBoundingClientRect();
    const cards = [...root.querySelectorAll('.mg-card')].map((one) => one.getBoundingClientRect());
    const rules = [...root.querySelectorAll('.mg-cards-rule')];
    const shown = rules.filter((one) => getComputedStyle(one).display !== 'none');
    const rule = shown[0].getBoundingClientRect();
    return {
      line,
      heads: root.querySelectorAll('.mg-cards-band').length,
      chips: [...root.querySelectorAll('.mg-views-chip')].map((one) => one.textContent.trim()),
      rules: rules.length,
      shown: shown.length,
      ground: getComputedStyle(shown[0]).backgroundColor,
      rule: { top: rule.top, height: rule.height, left: rule.left - room.left, width: rule.width - room.width },
      first: cards[0].top - room.top,
      rows: [cards[0].top, cards[1].top, cards[2].top],
      under: rule.top - Math.max(cards[0].bottom, cards[1].bottom),
      over: cards[2].top - rule.bottom,
    };
  }, body);
  said(read.heads === 0 && read.rules === 2 && read.shown === 1, `no headings; a rule between the groups and none over the first (${read.shown} of ${read.rules})`);
  said(!read.chips.some((one) => one.startsWith('Grouped by')), `the groups the app's: no "Grouped by" among the view's chips (${read.chips.join(', ') || 'none'})`);
  said(near(read.first, 0) && near(read.rows[0], read.rows[1]) && read.rows[2] > read.rows[0], 'the first group on the first line, the next under it');
  said(near(read.rule.height, 1) && read.ground === read.line && near(read.rule.left, 0) && near(read.rule.width, 0), `the rule 1 px in the line's colour across the room (${read.ground})`);
  said(near(read.under, 18) && near(read.over, 18), `18 px under the first group's cards and 18 over the next's (${read.under}, ${read.over})`);
  const box = await page.locator(`${body} .mg-cards`).boundingBox();
  await page.mouse.move(10, 990);
  await pictures.look(page, 'card-rules', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.min(760, Math.ceil(box.width)), height: 472 } });

  await page.click(`${body} .mg-card:nth-child(1) .mg-card-line`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((body) => document.activeElement?.closest('.mg-card')?.textContent.includes('Dealer map'), body, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-card')?.textContent.includes('Dealer map'))), '↓ goes from the first group to the next');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('cardrules'));
