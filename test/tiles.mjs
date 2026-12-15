// Tiles as Mythwright's Measurements draws them (gap 157), on the demo's Small parts in its grid iron look: a tile on the
// panel's ground with a line round it, 12 by 14 px in, its label at 13 px on 18.85, its figure at 22 px and 650 in the
// sans with its unit at 12 px, its words cut to one line, 99.6 px tall; tiles in a row as tall as each other, a tile
// with no words keeping their line. Its shot `tiles-panel`, the part alone.
//
//   node test/tiles.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tiles', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="tiles"]';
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
  await palette('Open view: Small parts');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-stat`);

  const at = await page.evaluate((part) => {
    const box = (one) => {
      const b = one.getBoundingClientRect();
      const s = getComputedStyle(one);
      return { top: b.top, left: b.left, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, family: s.fontFamily, colour: s.color, ground: s.backgroundColor, edge: `${s.borderTopWidth} ${s.borderTopColor}`, padding: s.padding };
    };
    const ink = (value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const said = getComputedStyle(probe).color;
      probe.remove();
      return said;
    };
    const tiles = [...document.querySelectorAll(`${part} .mg-stat`)].map((one) => ({
      tile: box(one),
      label: box(one.querySelector('.mg-stat-label')),
      figure: box(one.querySelector('.mg-stat-figure')),
      unit: one.querySelector('.mg-stat-figure small') ? box(one.querySelector('.mg-stat-figure small')) : null,
      words: box(one.querySelector('.mg-stat-sentence')),
    }));
    return { panel: ink('var(--mg-panel)'), line: ink('var(--mg-line)'), sans: getComputedStyle(document.documentElement).getPropertyValue('--mg-font').trim(), tiles };
  }, part);
  const [one, , none] = at.tiles;
  said(one.tile.ground === at.panel && one.tile.edge === `1px ${at.line}` && one.tile.padding === '12px 14px', `a tile on the panel's ground (${one.tile.ground}) with a line round it, ${one.tile.padding} in`);
  said(one.label.size === '13px' && one.label.line === '18.85px', `its label at ${one.label.size} on ${one.label.line}`);
  said(one.figure.size === '22px' && one.figure.weight === '650' && !/mono/i.test(one.figure.family), `its figure at ${one.figure.size} and ${one.figure.weight} in the sans (${one.figure.family.split(',')[0]})`);
  said(one.unit?.size === '12px', `its unit at ${one.unit?.size}`);
  said(near(one.tile.height, 99.6, 0.6), `a tile is ${one.tile.height} px tall`);
  said(at.tiles.every((t) => near(t.tile.height, one.tile.height, 0.1)) && near(none.words.height, one.words.height, 0.1), 'tiles in a row stand as tall, one with no words keeping their line');
  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'tiles-panel', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('tiles'));
