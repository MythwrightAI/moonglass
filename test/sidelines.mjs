// A line's menu in an outline as Mythwright's side panel opens one (gap 173), on the demo's Side lines in its grid iron
// look: a ⋯ 28 px wide and 22 tall (gap 212) at each thing's line's end, 2 px in from it and 8 from the panel's edge, not seen at rest and
// shown as the line is pointed at; pressed, the line's menu opens under it with the keyboard in it and its items for
// that line, Esc giving the ⋯ the keyboard back; Shift+F10 on a line held by the keys and a right press open the same.
// Beside it a table of figures whose rows end in the same ⋯ (gap 166): seen as a row is pointed at or holds the
// keyboard, reached by Tab, its menu opened by Enter. Its shot `line-more`.
//
//   node test/sidelines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('sidelines', said);
const browser = await launch();
const panel = '.mg-view:not([hidden]) .demo-sidelines-panel';
const line = (id) => `${panel} .mg-outline-line[data-line="${id}"]`;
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
  await palette('Open view: Side lines');
  await viewOpened(page);
  await page.waitForSelector(`${line('shop-orders')} .mg-outline-more .mg-more`);
  await page.evaluate(() => document.activeElement?.blur());

  const read = (id) =>
    page.evaluate(
      ({ panel, id }) => {
        const el = document.querySelector(`${panel} .mg-outline-line[data-line="${id}"]`);
        const more = el.querySelector(':scope > .mg-outline-more > .mg-more');
        const b = more.getBoundingClientRect();
        const l = el.getBoundingClientRect();
        const p = document.querySelector(panel).getBoundingClientRect();
        return { width: b.width, height: b.height, right: b.right, top: b.top, bottom: b.bottom, lineRight: l.right, lineTop: l.top, lineBottom: l.bottom, panelRight: p.right, opacity: getComputedStyle(more).opacity, label: more.getAttribute('aria-label') };
      },
      { panel, id },
    );
  const shownLines = await page.$$eval(`${panel} .mg-outline-line`, (all) => all.map((one) => [one.dataset.line, Boolean(one.querySelector(':scope > .mg-outline-more > .mg-more'))]));
  said(shownLines.length >= 6 && shownLines.every(([, has]) => has), `every thing's line has its ⋯ (${shownLines.map(([id]) => id).join(', ')})`);
  let at = await read('shop-orders');
  said(near(at.width, 28) && near(at.height, 22), `a line's ⋯ is ${at.width} by ${at.height} px`);
  said(near(at.lineRight - at.right, 4) && near(at.panelRight - 1 - at.right, 8), `it stands at the line's end, ${at.lineRight - at.right} px in from the line's edge, ${at.panelRight - 1 - at.right} from the panel's`);
  said(near((at.top + at.bottom) / 2, (at.lineTop + at.lineBottom) / 2, 1), 'it is centred on its line');
  said(at.opacity === '0' && at.label === 'More for Orders', `not seen at rest (opacity ${at.opacity}), named "${at.label}"`);
  await page.hover(line('shop-orders'));
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel)).opacity === '1', `${line('shop-orders')} > .mg-outline-more > .mg-more`, { timeout: 5000 });
  said(true, 'pointed at, the line shows its ⋯');
  // The outline may take the keyboard a frame after it is drawn: let it go, so the picture shows the pointer's ⋯ alone.
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel)).opacity === '0' && !document.querySelector('.mg-view:not([hidden]) .demo-sidelines-panel :focus'), `${line('shop')} > .mg-outline-more > .mg-more`, { timeout: 5000 });
  await pictures.look(page, 'line-more', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.click(`${line('shop-orders')} > .mg-outline-more > .mg-more`);
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"] .mg-menu .mg-menu-item');
  const menu = await page.evaluate(() => {
    const el = document.querySelector('.mg-menu');
    return { labels: [...el.querySelectorAll('.mg-menu-item')].map((one) => one.textContent.trim()), top: el.getBoundingClientRect().top, focus: document.activeElement?.closest('.mg-menu') !== null };
  });
  at = await read('shop-orders');
  said(menu.labels[0] === 'Open' && menu.labels.includes('Move to Trash') && menu.top >= at.bottom - 1 && menu.focus, `pressed, the line's menu opens under its ⋯ with the keyboard in it (${menu.labels.join(', ')})`);
  // Opened by a press no line is lit: the first ↓ is Open, the next Open in a new tab (moonglass-208).
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Orders: opened in a new tab')), null, { timeout: 5000 });
  said(true, "an item chosen by the keys is run for that line");
  await page.waitForFunction((sel) => document.activeElement?.matches(sel), `${line('shop-orders')} > .mg-outline-more > .mg-more`, { timeout: 5000 });
  said(true, 'the ⋯ has the keyboard back as the menu closes');

  await page.click(line('readme'), { position: { x: 40, y: 8 } });
  await page.waitForFunction((sel) => document.activeElement?.matches(sel), line('readme'), { timeout: 5000 });
  at = await read('readme');
  said(at.opacity === '1', 'a line holding the keyboard shows its ⋯');
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"] .mg-menu .mg-menu-item');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Readme: moved to the Trash')), null, { timeout: 5000 });
  said(true, "Shift+F10 on a line opens its menu, End and Enter run its last item");
  await page.waitForFunction((sel) => document.activeElement?.matches(sel), line('readme'), { timeout: 5000 });
  said(true, 'and the line has the keyboard back');
  // The table's ⋯ (gap 166).
  const tokens = '.mg-view:not([hidden]) .demo-sidelines-tokens';
  const cell = await page.evaluate((tokens) => {
    const rows = [...document.querySelectorAll(`${tokens} tbody tr`)];
    const more = rows[1].querySelector('.mg-more');
    const b = more.getBoundingClientRect();
    return { count: rows.filter((one) => one.querySelector('.mg-more')).length, width: b.width, height: b.height, opacity: getComputedStyle(more).opacity, tip: more.hasAttribute('data-tip') || more.hasAttribute('title') };
  }, tokens);
  said(cell.count === 3 && near(cell.width, 28) && near(cell.height, 22) && cell.opacity === '0', `a table's rows each end in a ⋯ ${cell.width} by ${cell.height} px, not seen at rest`);
  await page.hover(`${tokens} tbody tr:nth-child(2)`);
  await page.waitForFunction((tokens) => getComputedStyle(document.querySelector(`${tokens} tbody tr:nth-child(2) .mg-more`)).opacity === '1', tokens, { timeout: 5000 });
  said(true, 'pointed at, a row shows its ⋯');
  await page.focus(`${tokens} tbody tr:nth-child(1) .mg-more`);
  await page.keyboard.press('Tab');
  await page.waitForFunction((tokens) => document.activeElement?.matches(`${tokens} tbody tr:nth-child(2) .mg-more`) && getComputedStyle(document.activeElement).opacity === '1', tokens, { timeout: 5000 });
  said(true, "Tab goes from one row's ⋯ to the next, shown as it has the keyboard");
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"] .mg-menu .mg-menu-item');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('color.ground: reference copied')), null, { timeout: 5000 });
  said(true, "Enter opens the row's menu, and an item runs for that row");
  await page.click(line('paint'), { button: 'right' });
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"] .mg-menu .mg-menu-item');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5000 });
  said(true, 'a right press on a line opens its menu, and Esc puts it away');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('sidelines'));
