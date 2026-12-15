// Five parts drawn as Mythwright's client draws them (gaps 113 to 117), on the demo's Packages in its grid iron look:
// an outline line of two rows (46.7 px, its name at 13 px on 17.55 and 600, quiet words at 12 px, a 7 px dot, or an
// Install button at its end that installs without opening the line); a page laid as a document (a 720 px column, the
// title at 32 px on 40, words at 16 on 26.88); About's panel (14 by 16 px in, its title at 14 px on 20.3 with what it
// counts 10 px after it); a project's tile (99.6 px with three lines, the figure at 22 px and 650); and rows with their
// switches (39 px, what they mean at 12.5 px), turned by a press and the keys. Its shot `packages-parts`.
//
//   node test/packages.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('packages', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-packages';

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Packages');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-outline-line.is-two`);
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  const measure = (selector, ...names) => page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);

  // 114: an outline line of two rows.
  const line = await measure(`${view} .mg-outline-line[data-line="paint-check"]`);
  const name = await measure(`${view} .mg-outline-line[data-line="paint-check"] .mg-outline-name`, 'font-size', 'line-height', 'font-weight');
  const words = await measure(`${view} .mg-outline-line[data-line="paint-check"] .mg-outline-quiet`, 'font-size', 'white-space');
  const dot = await measure(`${view} .mg-outline-line[data-line="paint-check"] .mg-outline-end-dot`);
  said(near(line.height, 46.75) && name['font-size'] === '13px' && name['line-height'] === '17.55px' && name['font-weight'] === '600' && words['font-size'] === '12px' && words['white-space'] === 'nowrap' && near(dot.width, 7) && near(dot.height, 7), `an outline line of two rows is ${line.height} px, its name at ${name['font-size']} on ${name['line-height']} and ${name['font-weight']} over its words at ${words['font-size']} on one line, a 7 px dot at its end`);
  await page.click(`${view} .mg-outline-line[data-line="parts-feed"] .mg-outline-end button`);
  await page.waitForSelector(`${view} .mg-outline-line[data-line="parts-feed"] .mg-outline-end-dot`);
  const title = await page.evaluate((view) => document.querySelector(`${view} .mg-document-head h1`).textContent, view);
  said(title === 'Paint check', `Install at a line's end installs it, a dot taking its place, and the line is not opened by it (${title} stays open)`);
  await page.focus(`${view} .mg-outline-line[data-line="parts-feed"]`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-document-head h1`).textContent === 'Parts feed', view);
  said(true, 'Enter on a line opens it as a page');

  // 115: a page laid as a document.
  const sheet = await measure(`${view} .mg-document > .mg-prose-sheet`);
  const ground = await measure(`${view} .mg-document`);
  const heading = await measure(`${view} .mg-document-head h1`, 'font-size', 'line-height');
  const body = await measure(`${view} .mg-document-body > p`, 'font-size', 'line-height');
  said(near(sheet.width, 720) && near(sheet.x - ground.x, (ground.width - 720) / 2, 1) && heading['font-size'] === '32px' && heading['line-height'] === '40px' && body['font-size'] === '16px' && body['line-height'] === '26.88px', `a page laid as a document: a ${sheet.width} px column in the middle, its title at ${heading['font-size']} on ${heading['line-height']}, its words at ${body['font-size']} on ${body['line-height']}`);

  // 113: About's panel.
  const part = await measure(`${view} .mg-boxed[data-look="part"]`, 'padding-top', 'padding-left', 'row-gap');
  const partTitle = await measure(`${view} .mg-boxed[data-look="part"] .mg-boxed-title`, 'font-size', 'line-height', 'font-weight');
  const count = await measure(`${view} .mg-boxed[data-look="part"] .mg-boxed-count`, 'color');
  const head = await measure(`${view} .mg-boxed[data-look="part"] .mg-boxed-head`, 'padding-top', 'padding-left', 'border-bottom-width');
  const countSaid = await page.evaluate((view) => document.querySelector(`${view} .mg-boxed[data-look="part"] .mg-boxed-count`).textContent, view);
  said(part['padding-top'] === '14px' && part['padding-left'] === '16px' && part['row-gap'] === '10px' && partTitle['font-size'] === '14px' && partTitle['line-height'] === '20.3px' && partTitle['font-weight'] === '650' && near(count.x - partTitle.right, 10) && countSaid === '3' && head['padding-top'] === '10px' && head['padding-left'] === '14px' && head['border-bottom-width'] === '1px', `About's panel: 14 by 16 px in, its title at ${partTitle['font-size']} on ${partTitle['line-height']} with what it counts (${countSaid}) ${Math.round(count.x - partTitle.right)} px after it, its head 10 by 14 px in over a line`);

  // 116: a project's tile.
  const tile = await measure(`${view} div.mg-stat[data-look="tile"]`, 'padding-top', 'padding-left');
  const figure = await measure(`${view} div.mg-stat[data-look="tile"] .mg-stat-figure`, 'font-size', 'font-weight');
  const unit = await measure(`${view} div.mg-stat[data-look="tile"] .mg-stat-figure small`, 'font-size');
  said(near(tile.height, 99.6) && tile['padding-top'] === '12px' && tile['padding-left'] === '14px' && figure['font-size'] === '22px' && figure['font-weight'] === '650' && unit['font-size'] === '12px', `a project's tile is ${tile.height} px with its three lines, 12 by 14 px in, the figure at ${figure['font-size']} and ${figure['font-weight']} with its unit at ${unit['font-size']}`);
  await page.click(`${view} button.mg-stat[data-look="tile"]`);
  await page.waitForSelector('.mg-toast-text:text("Opened the board")');
  said(true, 'a tile that opens something is a button');

  // 117: rows with their switches.
  const row = await measure(`${view} .mg-lines[data-look="rows"] .mg-line[data-line="fleet"]`);
  const mean = await measure(`${view} .mg-lines[data-look="rows"] .mg-line[data-line="fleet"] .mg-line-said`, 'font-size');
  const knob = await measure(`${view} .mg-lines[data-look="rows"] .mg-line[data-line="fleet"] .mg-line-switch`);
  said(near(row.height, 39) && mean['font-size'] === '12.5px' && near(knob.right, row.right, 1) && knob.y > row.y && knob.y + knob.height < row.y + row.height, `a row is ${row.height} px, its words over what they mean at ${mean['font-size']}, its switch at the right in its middle`);
  await page.click(`${view} .mg-line[data-line="docs"]`);
  await page.waitForSelector(`${view} .mg-line[data-line="docs"][aria-checked="true"]`);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press(' ');
  await page.waitForSelector(`${view} .mg-line[data-line="fleet"][aria-checked="false"]`);
  said(true, 'a row is turned by a press, and by ↑ and Space on the one above');

  await page.mouse.move(1900, 1060);
  await page.evaluate((view) => {
    document.activeElement?.blur();
    document.querySelector(`${view} .demo-packages-main`).scrollTop = 0;
  }, view);
  await pictures.look(page, 'packages-parts', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('packages'));
