// Grids of cells in colours (moonglass-165), on the demo's Busy hours: each cell as strong as its value and an empty one the
// empty ground, the same in a light look as it changes under it; what a cell says beside it as it is pointed at, chosen by a
// press; from cell to cell by the arrows alone, read out, and chosen by Enter; names written only where they stand clear; in
// a narrow room smaller cells, and past the least a scroller of its own.
//
//   node test/cellgrid.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('cellgrid', said);
const browser = await launch();
const VIEW = '[data-view="busy"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('busy'));
  await page.waitForSelector(`${VIEW} .mg-cellgrid canvas`);
  await viewOpened(page, { letGo: true });
  const week = page.locator(`${VIEW} .mg-cellgrid`).first();
  const canvas = week.locator('canvas');
  const box = await canvas.boundingBox();
  const step = (box.width + 2) / 24;
  const middle = (row, column) => ({ x: box.x + (column + 0.5) * step - 1, y: box.y + (row + 0.5) * step - 1 });
  /** The colour of a cell's middle, and of the empty ground and the tone as the look has them. */
  const inks = (row, column) =>
    canvas.evaluate((one, [row, column]) => {
      const ratio = one.width / one.clientWidth;
      const step = (one.clientWidth + 2) / 24;
      const at = [...one.getContext('2d').getImageData(Math.round((column + 0.5) * step * ratio) - 1, Math.round((row + 0.5) * step * ratio) - 1, 1, 1).data].slice(0, 3);
      const read = (name) => { const probe = document.createElement('canvas').getContext('2d'); probe.fillStyle = getComputedStyle(one).getPropertyValue(name).trim(); probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      return { at, empty: read('--mg-cellgrid-empty'), tone: read('--mg-cat-1') };
    }, [row, column]);
  const far = (a, b) => Math.max(...a.map((one, n) => Math.abs(one - b[n])));
  const cars = await (week.locator('.mg-cellgrid-scale span').last().innerText());

  const closed = await inks(6, 12);
  const busy = await inks(0, 10);
  said(far(closed.at, closed.empty) < 3 && far(busy.at, busy.empty) > 60 && far(busy.at, busy.tone) < 130, `a closed hour is the empty ground, a busy one in the colour, up to ${cars} (${closed.at.join(' ')}; ${busy.at.join(' ')})`);
  await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
  const light = await inks(6, 12);
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  const dark = await inks(6, 12);
  said(far(light.at, light.empty) < 3 && far(light.at, closed.at) > 60 && far(dark.at, closed.at) < 3, `the look changed under it, it is drawn in the other's colours (${light.at.join(' ')})`);

  const tip = () => week.locator('.mg-cellgrid-tip').evaluateAll((all) => all.map((one) => one.textContent).join());
  await page.mouse.move(middle(1, 9).x, middle(1, 9).y);
  await week.locator('.mg-cellgrid-tip').waitFor();
  const pointed = await tip();
  const beside = await week.locator('.mg-cellgrid-tip').boundingBox();
  said(/^Tue, 9:00: \d+ cars$/.test(pointed) && beside.x >= middle(1, 9).x + step / 2 - 2, `a cell pointed at says what it is, beside it (${pointed})`);
  await page.mouse.click(middle(1, 9).x, middle(1, 9).y);
  const says = () => page.locator(`${VIEW} .demo-run-chosen`).innerText();
  said((await says()).startsWith('Tue at 9:00'), `a press chooses it (${await says()})`);
  await page.mouse.move(1400, 1080);

  await page.evaluate(() => document.activeElement.blur());
  await canvas.focus();
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
  const walked = await tip();
  await page.keyboard.press('End');
  const last = await tip();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  const read = await week.locator('.mg-cellgrid-said').innerText();
  said(walked.startsWith('Wed, 2:00') && last.startsWith('Wed, 23:00') && read === 'Wed, 0:00: closed' && (await says()).startsWith('Wed at 0:00'), `the arrows go from cell to cell and End to the row's last, each read out, and Enter chooses (${walked}; ${last}; ${read})`);
  await page.keyboard.press('Tab');
  said((await tip()) === '', 'left by Tab, nothing is pointed at');

  const names = await page.locator(`${VIEW} .mg-cellgrid`).nth(1).evaluate((one) => [...one.querySelectorAll('.mg-cellgrid-columns .mg-cellgrid-name')].map((each) => ({ name: each.textContent, left: each.getBoundingClientRect().left, right: each.getBoundingClientRect().right })));
  said(names.length >= 11 && names.every((one, n) => n === 0 || one.left >= names[n - 1].right), `a year's months are written where each stands clear of the last (${names.map((one) => one.name).join(' ')})`);
  await page.evaluate(() => document.activeElement.blur());
  await pictures.look(page, 'cell-grids', { clip: await page.locator(`${VIEW} .demo-busy`).boundingBox() });

  // A narrow room.
  const narrow = await page.locator(`${VIEW} .demo-busy`).evaluate(async (one) => {
    const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const grid = one.querySelector('.mg-cellgrid');
    const wide = grid.querySelector('canvas').clientWidth;
    one.style.width = '360px';
    await wait();
    const small = grid.querySelector('canvas').clientWidth;
    const room = grid.querySelector('.mg-cellgrid-box');
    const fits = room.scrollWidth <= room.clientWidth;
    one.style.width = '180px';
    await wait();
    const scrolls = room.scrollWidth > room.clientWidth;
    const out = grid.getBoundingClientRect().right - one.getBoundingClientRect().right;
    one.style.width = '';
    return { wide, small, fits, scrolls, out };
  });
  said(narrow.small < narrow.wide && narrow.fits && narrow.scrolls && narrow.out <= 0, `in a narrow room its cells are smaller, and past the least it scrolls by itself (${narrow.wide} then ${narrow.small} px)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('cellgrid'));
