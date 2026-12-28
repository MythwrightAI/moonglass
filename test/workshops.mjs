// The demo's Workshops (Alt+Shift+O): a grid wider than its room whose row tools stay at its right edge under a head of
// their own as it scrolls sideways, the columns before them cut (gap 68); a row opened by Enter and by a double press
// on cells not to be edited; and a workshop's settings as lines (gap 60): quiet headings, a value at the right in the
// words' type, ↑ ↓ Home End passing over the lines that are words only or cannot be pressed, → and Enter opening a part
// in the list's place, back to the line it was opened from, a switch, a line saying why it cannot be pressed, Remove in
// the error ink. Its shot `settings-lines` is held to a baseline.
//
//   node test/workshops.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { fadesBefore } from './edgefade.mjs';
import { ownPage } from './ownpage.mjs';
import { alongRow } from './seenwhole.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('workshops', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+O');
  const view = '.mg-view:not([hidden]) .demo-workshops';
  const grid = `${view} .mg-table[aria-label="Workshops"]`;
  await page.waitForSelector(`${grid} .mg-row`, { timeout: 10000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).at(-1) ?? '');

  // The tools held at the right edge: where they stand at rest, and scrolled to the far end.
  const edges = () =>
    page.evaluate((grid) => {
      const table = document.querySelector(grid);
      const box = table.getBoundingClientRect();
      const tools = table.querySelector('.mg-row .mg-cell-tools').getBoundingClientRect();
      const head = table.querySelector('.mg-cell-pinned-head');
      const under = [...table.querySelectorAll('.mg-row:first-child .mg-cell')].filter((one) => !one.matches('.mg-cell-tools')).at(-2);
      return {
        right: Math.round(box.right - (table.offsetWidth - table.clientWidth) - tools.right),
        wide: table.scrollWidth > table.clientWidth + 100,
        head: head?.textContent,
        headRight: Math.round(box.right - (table.offsetWidth - table.clientWidth) - head.getBoundingClientRect().right),
        notes: Math.round(under.getBoundingClientRect().right - tools.left),
        ground: getComputedStyle(table.querySelector('.mg-row .mg-cell-tools')).backgroundColor,
      };
    }, grid);
  const rest = await edges();
  const half = await page.evaluate((grid) => {
    const table = document.querySelector(grid);
    return (table.scrollLeft = Math.round((table.scrollWidth - table.clientWidth) / 2));
  }, grid);
  await frame();
  const middle = await edges();
  await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
  said(rest.wide && rest.right === 0 && middle.right === 0 && rest.headRight === 0 && rest.head === 'Actions' && middle.notes > 0 && rest.ground !== 'rgba(0, 0, 0, 0)', `the tools held at the grid's right edge under "${rest.head}" (${rest.right} px from it at rest, ${middle.right} px scrolled ${half} px), the columns cut under them (${middle.notes} px of Notes under), on a ground (${rest.ground})`);

  // A press of a tool, held at the edge, is the row's.
  await page.locator(`${grid} .mg-row:first-child .mg-cell-tools button[aria-label="Run Paint now"]`).click();
  said((await toast()) === 'Paint runs now', `a held tool pressed is its row's ("${await toast()}")`);

  // A row opened by Enter on a cell not to be edited, then by a double press.
  await page.locator(`${grid} .mg-row:nth-child(2) .mg-cell`).first().click();
  await page.keyboard.press('Enter');
  const side = `${view} .demo-workshops-side`;
  await page.waitForSelector(side, { timeout: 3000 }).catch(() => {});
  const byEnter = await page.locator(`${side} strong`).first().textContent().catch(() => null);
  await page.locator(`${grid} .mg-row:nth-child(4) .mg-cell`).nth(2).dblclick();
  await page.waitForFunction((side) => document.querySelector(`${side} strong`)?.textContent === 'Trim', side, { timeout: 3000 }).catch(() => {});
  const byDouble = await page.locator(`${side} strong`).first().textContent().catch(() => null);
  said(byEnter === 'Weld' && byDouble === 'Trim', `a row opened by Enter (${byEnter}) and by a double press (${byDouble})`);

  // The settings as lines: headings, values at the right, a chevron, a switch, Remove in the error ink.
  const lines = `${side} .mg-lines`;
  const look = await page.evaluate((lines) => {
    const box = document.querySelector(lines);
    const heading = box.querySelector('.mg-lines-heading');
    const line = box.querySelector('button.mg-line[data-line="shift"]');
    const value = line.querySelector('.mg-line-value');
    const remove = box.querySelector('[data-line="remove"]');
    const words = getComputedStyle(line.querySelector('.mg-line-words'));
    return {
      headings: [...box.querySelectorAll('.mg-lines-heading')].map((one) => one.textContent),
      heading: `${getComputedStyle(heading).fontSize}/${getComputedStyle(heading).fontWeight}`,
      line: Math.round(line.getBoundingClientRect().height),
      valueAtRight: Math.round(line.getBoundingClientRect().right - value.getBoundingClientRect().right),
      valueFont: getComputedStyle(value).fontFamily === words.fontFamily,
      chevron: line.querySelector('.mg-line-more') !== null,
      switched: box.querySelector('[data-line="kept"]').getAttribute('role') + ':' + box.querySelector('[data-line="kept"]').getAttribute('aria-checked'),
      error: getComputedStyle(remove).color,
      ink: getComputedStyle(document.documentElement).getPropertyValue('--mg-error').trim(),
      said: box.querySelector('.mg-line-said')?.textContent,
    };
  }, lines);
  const rgb = await page.evaluate((ink) => {
    const one = Object.assign(document.createElement('span'), { style: `color: ${ink}` });
    document.body.append(one);
    const got = getComputedStyle(one).color;
    one.remove();
    return got;
  }, look.ink);
  said(look.headings.join(',') === 'Workshop,Its runs' && look.heading === '11.5px/600' && look.line === 28 && look.valueAtRight > 14 && look.valueFont && look.chevron && look.switched === 'switch:true' && look.error === rgb && look.said === 'Kept for 30 days, then let go.', `lines under quiet headings (${look.headings.join(', ')}, ${look.heading}), ${look.line} px tall, a value in the words' type before the chevron, a switch (${look.switched}), Remove in the error ink, words said under a line`);

  // The keys along the lines: Tab reaches one line, ↓ passes over the line of words only and the one that cannot be
  // pressed, End and Home, and the tip says why the one passed over cannot be pressed.
  const focused = () => page.evaluate(() => document.activeElement?.dataset?.line ?? document.activeElement?.className);
  await page.locator(`${lines} [data-line="shift"]`).focus();
  const walked = [await focused()];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Home', 'End', 'ArrowUp']) {
    await page.keyboard.press(key);
    walked.push(await focused());
  }
  const tabbable = await page.evaluate((lines) => [...document.querySelectorAll(`${lines} button.mg-line`)].filter((one) => one.tabIndex === 0).length, lines);
  const why = await page.locator(`${lines} [data-line="csv"]`).getAttribute('data-tip');
  said(walked.join(' ') === 'shift kept by history remove shift remove history' && tabbable === 1 && why === 'There is no run to export yet.', `↓ ↑ Home End along the lines that may be pressed (${walked.join(' → ')}), one in the Tab order, the one passed over saying why ("${why}")`);

  // A switch pressed by Space; → opens a line that opens, its part in the list's place, and back to the line.
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  const switched = await page.locator(`${lines} [data-line="kept"]`).getAttribute('aria-checked');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${side}[aria-label="Trim: Shift"]`, { timeout: 3000 }).catch(() => {});
  const opened = await page.locator(`${side}[aria-label="Trim: Shift"]`).count();
  await page.locator(`${side} .mg-lines [data-line="Night"]`).click();
  await page.waitForSelector(`${side}[aria-label="Trim: Settings"] [data-line="shift"][tabindex="0"]`, { timeout: 3000 }).catch(() => {});
  const backAt = await page.evaluate((side) => document.querySelector(`${side} .mg-lines button.mg-line[tabindex="0"]`)?.dataset.line, side);
  said(switched === 'false' && opened === 1 && backAt === 'shift' && (await toast()) === 'Trim works Night', `Space turns the switch off (${switched}), → opens Shift in the list's place, a choice there back to the list with the keys resting on the line it was opened from (${backAt})`);

  // The shot: the grid scrolled to its middle, the tools held, the settings beside it.
  await page.evaluate(([grid, half]) => (document.activeElement?.blur(), (document.querySelector(grid).scrollLeft = half)), [grid, half]);
  await page.mouse.move(5, 890);
  await pictures.look(page, 'settings-lines', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The columns fade before the tools held at the edge (moonglass-392), dark and light.
  for (const scheme of ['dark', 'light']) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), scheme === 'light');
    await frame();
    const fade = await fadesBefore(page, grid, { edge: '.mg-cell-pinned-head', lines: ['.mg-table-rows .mg-row', '.mg-table-head'] });
    said(fade.ok, `${scheme}: a long word is fainter towards the held tools and gone at them, and whole at the end (${fade.told})`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));

  // Each cell the keys reach is seen whole beside the held tools (moonglass-394).
  for (const px of [520, 400]) {
    await page.evaluate(([grid, px]) => (document.querySelector(grid).style.width = `${px}px`), [grid, px]);
    await frame();
    await page.locator(grid).focus();
    const last = await page.evaluate((grid) => document.querySelector(`${grid} .mg-row`).querySelectorAll('.mg-cell[data-cell-column]').length - 1, grid);
    for (let n = 0; n <= last; n += 1) await page.keyboard.press('ArrowLeft');
    await page.evaluate((grid) => (document.querySelector(grid).scrollLeft = 0), grid);
    const along = await alongRow(page, grid, last);
    said(along.ok, `${px} px: → along a row and ← back, each cell seen whole beside the held tools (${along.told})`);
  }
  await page.evaluate((grid) => (document.querySelector(grid).style.width = ''), grid);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('workshops'));
