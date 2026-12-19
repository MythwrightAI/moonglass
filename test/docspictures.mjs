// Pictures in a side panel's group as Mythwright's Docs shows a channel's (moonglass-217), on the demo's Docs with pictures in its
// grid iron look: square tiles three across and 117 px wide in a panel of the classic's width, 6 px apart, none past the panel's
// edge, and two across in a narrow one; the × round over the corner, 22 px and 3 px in; a file and a picture that does not come
// as lines by their names; a tile's name in its tip. Opened by a press and by Enter; the arrows from picture to picture, down to
// the next group and back; the × pressed taking one off and opening nothing; a group folded. Its shot `docs-pictures`.
//
//   node test/docspictures.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('docspictures', said);
const browser = await launch();
const wide = '.mg-view:not([hidden]) [data-part="wide"]';
const narrow = '.mg-view:not([hidden]) [data-part="narrow"]';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Docs with pictures');
  await viewOpened(page, { letGo: true });
  await page.waitForFunction((wide) => document.querySelector(`${wide} [data-line="gone"]:not(.mg-outline-tile)`), wide, { timeout: 5000 }).catch(() => {});
  await page.mouse.move(1430, 890);

  const read = (root) =>
    page.evaluate((root) => {
      const el = document.querySelector(root);
      const panel = el.getBoundingClientRect();
      const b = (one) => one.getBoundingClientRect();
      const tiles = [...el.querySelectorAll('.mg-outline-tile')];
      const first = tiles.filter((one) => b(one).top === b(tiles[0]).top);
      const off = tiles[0].querySelector('.mg-outline-end button');
      return {
        across: first.length,
        width: b(tiles[0]).width,
        height: b(tiles[0]).height,
        apart: first.length > 1 ? b(first[1]).left - b(first[0]).right : null,
        inside: tiles.every((one) => b(one).left >= panel.left && b(one).right <= panel.right),
        under: b(tiles[first.length]).top - b(tiles[0]).bottom,
        off: [b(off).width, b(tiles[0]).right - b(off).right, b(off).top - b(tiles[0]).top, getComputedStyle(off).borderTopLeftRadius],
        lines: [...el.querySelectorAll('.mg-outline-line:not(.mg-outline-tile):not(.mg-outline-line-section)')].map((one) => one.querySelector('.mg-outline-name').textContent),
        names: tiles.map((one) => one.getAttribute('aria-label')),
      };
    }, root);
  const at = await read(wide);
  said(at.across === 3 && near(at.width, 117) && near(at.height, at.width) && near(at.apart, 6) && near(at.under, 6), `pictures stand ${at.across} across, ${at.width.toFixed(1)} px square and ${at.apart} apart, as in the classic`);
  const small = await read(narrow);
  said(at.inside && small.inside && small.across === 2 && small.width >= 100, `a narrow panel has ${small.across} across, and in neither is one cut at the edge`);
  said(near(at.off[0], 22) && near(at.off[1], 3) && near(at.off[2], 3) && at.off[3] === '50%', `the × stands round over a picture's corner (${at.off.join(', ')})`);
  said(at.lines.join(', ') === 'gone.png, hand-over.txt, prices.csv', `a file, and a picture that does not come, is a line by its name (${at.lines.join(', ')})`);
  // As much of the panel as its page shows: under it stands the dock.
  const all = await page.locator(wide).boundingBox();
  const seen = await page.locator('.mg-view:not([hidden]):has([data-part="wide"])').boundingBox();
  await pictures.look(page, 'docs-pictures', { clip: { ...all, height: Math.floor(Math.min(all.height, seen.y + seen.height - all.y)) } });

  await page.hover(`${wide} [data-line="booth"]`, { position: { x: 30, y: 60 } });
  await page.waitForSelector('.mg-tip:not([data-presence="leaving"])', { timeout: 3000 }).catch(() => {});
  said((await page.locator('.mg-tip').textContent().catch(() => '')) === 'booth-2.png', "a picture's name shows as it is pointed at");
  const toast = (words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === words), words, { timeout: 3000 }).then(() => true, () => false);
  await page.click(`${wide} [data-line="booth"]`, { position: { x: 30, y: 60 } });
  const pressed = await toast('Opened booth-2.png');

  // The keys: from the second picture along and down.
  const on = () => page.evaluate(() => document.activeElement?.dataset.line);
  const way = [await on()];
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
    await page.keyboard.press(key);
    way.push(await on());
  }
  said(way.join(' ') === 'booth rim booth seam arch mixed line gone line mixed arch', `the arrows go from picture to picture and on to the next group and back (${way.join(' ')})`);
  await page.keyboard.press('Enter');
  said(pressed && (await toast('Opened arch.png')), 'a press opens a picture, and so does Enter');

  await page.click(`${wide} [data-line="rim"] .mg-outline-end button`);
  await page.waitForSelector(`${wide} [data-line="rim"]`, { state: 'detached', timeout: 3000 }).catch(() => {});
  const left = await read(wide);
  said(left.names.join(', ') === 'weld-seam.png, booth-2.png, arch.png, line-stop.png' && !(await page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'Opened wider-rim.png'))), `its × takes a picture off and opens nothing (${left.names.join(', ')})`);
  await page.click(`${wide} [data-line="media"]`);
  await page.waitForSelector(`${wide} [data-line="seam"]`, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator(`${wide} .mg-outline-tile`).count()) === 1, 'a group of pictures folds as any other');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('docspictures'));
