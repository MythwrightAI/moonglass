// A design canvas's frame with no layers and no side (gap 129), on the demo's Design library: Library and Site across the
// whole frame under its bar, the board as wide as the frame and right under the bar, neither column in the page; Canvas
// with its three columns as before; the same at a phone's width, the board filling what the bar leaves. Its shot
// `canvas-whole`.
//
//   node test/designwhole.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('designwhole', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-design-whole';

const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

async function opened(page) {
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
  await palette('Open view: Design library');
  await viewOpened(page);
  await page.waitForSelector(`${view} .demo-design-library`);
  return errors;
}

const laid = (page) =>
  page.evaluate((view) => {
    const box = (selector) => {
      const one = document.querySelector(`${view} ${selector}`);
      if (!one) return null;
      const at = one.getBoundingClientRect();
      return { x: at.x, y: at.y, width: at.width, height: at.height, right: at.right, bottom: at.bottom };
    };
    return { frame: box('.mg-canvas-frame'), bar: box('.mg-canvas-bar'), board: box('.mg-canvas-board'), layers: box('.mg-canvas-layers'), side: box('.mg-canvas-side') };
  }, view);

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
  const errors = await opened(page);

  const library = await laid(page);
  said(library.layers === null && library.side === null && near(library.board.width, library.frame.width) && near(library.board.x, library.frame.x) && near(library.board.y, library.bar.bottom) && near(library.board.bottom, library.frame.bottom), `Library spans the whole frame under its bar: the board ${library.board.width} px of the frame's ${library.frame.width}, no layers and no side`);
  await page.mouse.move(1900, 1060);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'canvas-whole', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Canvas keeps its columns; Site spans the frame again, by the keys.
  await page.click(`${view} [data-shown="canvas"]`);
  await page.waitForSelector(`${view} .mg-canvas-side`);
  const canvas = await laid(page);
  said(canvas.layers !== null && canvas.side !== null && canvas.layers.width >= 160 && canvas.layers.width <= 224 && canvas.side.width >= 208 && canvas.side.width <= 272 && near(canvas.board.x, canvas.layers.right), `Canvas keeps its three columns: the layers ${canvas.layers.width} px, the board, the side ${canvas.side.width} px`);
  await page.focus(`${view} [data-shown="canvas"]`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .demo-design-site`);
  const site = await laid(page);
  said(site.layers === null && site.side === null && near(site.board.width, site.frame.width), `Site, chosen by the keys, spans the frame as Library does`);

  // At a phone's width.
  await page.setViewportSize({ width: 420, height: 860 });
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-canvas-frame`).getBoundingClientRect().width < 600, view);
  const narrow = await laid(page);
  said(narrow.layers === null && near(narrow.board.width, narrow.frame.width) && near(narrow.board.y, narrow.bar.bottom) && near(narrow.board.bottom, narrow.frame.bottom, 1), `at a phone's width the board still fills what the bar leaves (${narrow.board.height} px)`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('designwhole'));
