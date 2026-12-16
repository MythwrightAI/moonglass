// The Stones in grid iron (gaps 208 and 288): a `link` column's cells as Mythwright's table draws a relation's rows, each
// row it names a chip by its title 21 px tall, 7 px in and 4 apart, at 12.5 px on 21 in the words' ink, on the faint ink at
// 18% with an edge of it at 46%, an id with no title said as itself, a press opening that row; a day in words where its
// column says so, Mar 1, 2026; the rows still 34 px. The shot `linked-cells`.
//
//   node test/linkedcells.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('linkedcells', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-stones';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark', locale: 'en-US' });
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
  await palette('Open view: Stones');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-linked-row`);

  const cells = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const probe = document.createElement('span');
    root.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const mixed = (share) => ((probe.style.color = `color-mix(in srgb, var(--mg-faint) ${share}%, transparent)`), getComputedStyle(probe).color);
    const inks = { ground: mixed(18), edge: mixed(46), text: ink('--mg-text') };
    probe.remove();
    const rows = [...root.querySelectorAll('.mg-row:not(.mg-row-new)')];
    const chips = [...rows[0].querySelectorAll('.mg-linked-row')];
    const boxes = chips.map((one) => one.getBoundingClientRect());
    const s = getComputedStyle(chips[0]);
    const cells = rows.map((one) => [...one.querySelectorAll('[role="gridcell"]')].map((cell) => cell.textContent));
    const head = [...root.querySelectorAll('[role="columnheader"]')].find((one) => one.textContent.includes('Carts'));
    return {
      inks,
      titles: chips.map((one) => one.textContent),
      heights: boxes.map((one) => one.height),
      apart: boxes[1].left - boxes[0].right,
      pad: s.padding,
      ground: s.backgroundColor,
      edge: s.boxShadow,
      line: s.textDecorationLine,
      size: s.fontSize,
      lineHeight: s.lineHeight,
      colour: s.color,
      rows: rows.map((one) => one.getBoundingClientRect().height),
      cells,
      lone: rows[2].querySelector('.mg-linked-row')?.textContent,
      headIcon: Boolean(head?.querySelector('.mg-head-icon svg')),
    };
  }, view);
  said(cells.titles.join(' | ') === 'The red cart | The blue cart', `each row it names a chip by its title (${cells.titles.join(', ')})`);
  said(cells.heights.every((one) => near(one, 21)) && cells.pad === '0px 7px' && near(cells.apart, 4), `chips 21 px tall, ${cells.pad} in, ${cells.apart} px apart`);
  said(cells.ground === cells.inks.ground && cells.edge.startsWith(`${cells.inks.edge} 0px 0px 0px 1px inset`) && cells.colour === cells.inks.text, `on the faint ink at 18% (${cells.ground}) with an edge of it at 46% (${cells.edge}), in the words' ink`);
  said(cells.size === '12.5px' && cells.lineHeight === '21px' && cells.line === 'none', `at ${cells.size} on ${cells.lineHeight}, not underlined (${cells.line})`);
  said(cells.lone === 'yard-carts-3', `an id with no title said as itself (${cells.lone})`);
  said(cells.cells[0].includes('Mar 1, 2026') && cells.cells[1].includes('Jun 1, 2026') && cells.cells[2].at(-1) === '', `a day in words (${cells.cells[0].at(-1)}, ${cells.cells[1].at(-1)}), none where there is none`);
  said(cells.rows.slice(0, 3).every((one) => near(one, 34)), `rows still 34 px (${cells.rows.slice(0, 3).join(', ')})`);
  said(cells.headIcon, "the column's head with its kind's mark");

  await page.mouse.move(10, 890);
  const box = await page.locator(`${view} .mg-table`).first().boundingBox();
  await pictures.look(page, 'linked-cells', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: 700, height: 160 } });

  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.locator(`${view} .mg-linked-row[data-id="yard-carts-2"]`).first().click();
  await page.waitForFunction((was) => document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  const after = await page.evaluate(() => ({ toast: [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).join(' ') }));
  said(after.toast.includes('Opened The blue cart'), `a press opens the row it names (${after.toast})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('linkedcells'));
