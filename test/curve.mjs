// Curves with points to drag (moonglass-165), on the demo's Curves: a point dragged by the pointer, drawn as it moves and the app
// told once as it is let go; one dragged past the point beside it kept after it, and Esc putting it back; a double press adding a
// point and another taking it away; by the keys alone the arrows, Shift, + and Delete, each said, and Tab along the points and out;
// the shape chosen; the ends of a curve that holds them kept; a narrow room.
//
//   node test/curve.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('curve', said);
const browser = await launch();
const VIEW = '[data-view="curves"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('curves'));
  await page.waitForSelector(`${VIEW} .mg-curve .mg-curve-point`);
  await viewOpened(page, { letGo: true });
  const heat = page.locator(`${VIEW} .mg-curve`).first();
  const points = heat.locator('.mg-curve-point');
  /** Where a value is on the page, from where the axis' own words stand: the hours along, the degrees up. */
  const scale = await heat.evaluate((one) => {
    const middle = (text, axis) => {
      const tick = [...one.querySelectorAll(`.mg-curve-tick[data-axis="${axis}"]`)].find((each) => each.textContent === text).getBoundingClientRect();
      return axis === 'x' ? tick.left + tick.width / 2 : tick.top + tick.height / 2;
    };
    return { x0: middle('0:00', 'x'), x24: middle('24:00', 'x'), y10: middle('10 °C', 'y'), y30: middle('30 °C', 'y') };
  });
  const on = (hour, degrees) => ({ x: scale.x0 + ((scale.x24 - scale.x0) * hour) / 24, y: scale.y10 + ((scale.y30 - scale.y10) * (degrees - 10)) / 20 });
  const middleOf = async (n) => {
    const box = await points.nth(n).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const told = () => page.locator(`${VIEW} .demo-curves-done`).getAttribute('data-told').then(Number);
  const done = () => page.locator(`${VIEW} .demo-curves-done`).innerText();
  const labels = () => points.evaluateAll((all) => all.map((one) => one.getAttribute('aria-label').replace(/^Point \d+ of \d+: /, '')));
  const tip = () => heat.locator('.mg-curve-tip').evaluateAll((all) => all.map((one) => one.textContent).join());

  // A point dragged: drawn as it moves, the app told once, as it is let go.
  const start = await middleOf(1);
  const first = on(6, 21);
  said(Math.abs(start.x - first.x) < 1.5 && Math.abs(start.y - first.y) < 1.5, `each point stands at its value, 6:00 and 21 °C where the axis says them (${start.x.toFixed(1)}, ${start.y.toFixed(1)})`);
  await page.mouse.move(start.x + 2, start.y + 1);
  await heat.locator('.mg-curve-tip').waitFor();
  said((await tip()) === '6:00, 21 °C', `a point pointed at says what it is (${await tip()})`);
  await page.mouse.down();
  const to = on(7, 23);
  for (let step = 1; step <= 6; step += 1) await page.mouse.move(start.x + 2 + ((to.x - start.x) * step) / 6, start.y + 1 + ((to.y - start.y) * step) / 6);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-curve [data-dragged]`)?.getAttribute('aria-label').endsWith('7:00, 23 °C'), VIEW);
  const during = await told();
  const held = await middleOf(1);
  await page.mouse.up();
  said(during === 0 && Math.abs(held.x - to.x) < 1.5 && Math.abs(held.y - to.y) < 1.5, `as it is dragged it is drawn where it is held, on its steps, and the app is told nothing (${during} times)`);
  said((await told()) === 1 && (await done()) === 'Moved the point at 6:00, 21 °C to 7:00, 23 °C', `let go, the app is told once, in words (${await done()})`);

  // Past the point beside it, it stays after it; Esc puts it back and tells nothing.
  const nine = await middleOf(2);
  await page.mouse.move(nine.x, nine.y);
  await page.mouse.down();
  for (let step = 1; step <= 5; step += 1) await page.mouse.move(nine.x - step * 80, nine.y - step * 4);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-curve [data-dragged]`)?.getAttribute('aria-label').includes('7:15'), VIEW);
  const kept = await tip();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  said(kept.startsWith('7:15,') && (await labels())[2] === '9:00, 18 °C' && (await told()) === 1, `dragged past the point before it, it stays a step after it (${kept}), and Esc puts it back with nothing told`);

  // A double press on the curve's ground adds a point; one on a point takes it away.
  const noon = on(12, 25);
  await page.mouse.dblclick(noon.x, noon.y);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-curve`).querySelectorAll('.mg-curve-point').length === 6, VIEW);
  said((await done()) === 'Added a point at 12:00, 25 °C' && (await labels())[3] === '12:00, 25 °C', `a double press adds a point in its order (${await done()})`);
  const added = await middleOf(3);
  await page.mouse.dblclick(added.x, added.y);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-curve`).querySelectorAll('.mg-curve-point').length === 5, VIEW);
  said((await done()) === 'Took away the point at 12:00, 25 °C', `a double press on a point takes it away (${await done()})`);
  await page.mouse.move(1400, 980);

  // By the keys alone.
  await page.evaluate(() => document.activeElement.blur());
  await points.first().focus();
  await page.keyboard.press('Tab');
  const status = () => heat.locator('.mg-curve-said').innerText();
  await page.keyboard.press('ArrowUp');
  const up = await status();
  await page.keyboard.press('Shift+ArrowRight');
  const far = await status();
  await page.keyboard.press('Shift+ArrowRight');
  const stops = await status();
  said(up === 'Moved to 7:00, 23.5 °C' && far === 'Moved to 8:45, 23.5 °C' && stops === '8:45, 23.5 °C, as far as it goes', `the arrows move a point a step, Shift ten, and never past the next, each said (${up}; ${far}; ${stops})`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('+');
  const after = await status();
  const focused = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await page.keyboard.press('Delete');
  const gone = await status();
  const back = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  said(/^Added a point at 13:00, /.test(after) && focused.startsWith('Point 4 of 6') && gone.startsWith('Took away the point at 13:00') && back === 'Point 3 of 5: 9:00, 18 °C', `the next by Tab, + adds a point after it with the keyboard on it, and Delete takes it away with the keyboard back on the one before (${after}; ${back})`);
  for (let n = 0; n < 3; n += 1) await page.keyboard.press('Tab');
  const out = await page.evaluate(() => !document.activeElement.closest('.mg-curve') || document.activeElement.closest('.mg-curve') !== document.querySelector('.mg-curve'));
  said(out, 'Tab goes from point to point and out past the last');

  // The shape: straight lines, steps or smooth; the app reads the curve where it likes.
  const path = () => heat.locator('.mg-curve-line').getAttribute('d');
  const at = () => page.locator(`${VIEW} .demo-curves-at`).innerText();
  const smooth = [await path(), await at()];
  await page.locator(`${VIEW} .mg-segmented button:has-text("Steps")`).click();
  const steps = [await path(), await at()];
  said(smooth[0].includes('C') && !/[C]/.test(steps[0]) && steps[1] !== smooth[1], `smooth it is curves through the points, in steps lines held to the next (${smooth[1]} then ${steps[1]})`);
  await page.locator(`${VIEW} .mg-segmented button:has-text("Smooth")`).click();

  // A curve whose ends are held.
  const press = page.locator(`${VIEW} .mg-curve`).nth(1);
  const end = await press.locator('.mg-curve-point').first().boundingBox();
  await page.mouse.move(end.x + 5, end.y + 5);
  await page.mouse.down();
  for (let step = 1; step <= 4; step += 1) await page.mouse.move(end.x + 5 + step * 30, end.y + 5 - step * 10);
  await page.mouse.up();
  const ends = await press.locator('.mg-curve-point').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
  await press.locator('.mg-curve-point').first().focus();
  await page.keyboard.press('Delete');
  const refused = await press.locator('.mg-curve-said').innerText();
  said(/^Point 1 of 4: 0 mm, \d+%$/.test(ends[0]) && ends[0] !== 'Point 1 of 4: 0 mm, 0%' && refused === 'The ends stay where they are.', `a held end moves up and down only, and is not taken away (${ends[0]}; ${refused})`);

  await page.evaluate(() => document.activeElement.blur());
  await page.mouse.move(1400, 980);
  await pictures.look(page, 'curve-editor', { clip: await page.locator(`${VIEW} .demo-curves`).boundingBox() });

  // A narrow room: narrower, its points still on it.
  const narrow = await page.locator(`${VIEW} .demo-curves`).evaluate(async (one) => {
    const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const curve = one.querySelector('.mg-curve');
    const wide = curve.querySelector('svg').getBoundingClientRect().width;
    one.style.width = '360px';
    await wait();
    const box = curve.getBoundingClientRect();
    const small = curve.querySelector('svg').getBoundingClientRect().width;
    const inside = [...curve.querySelectorAll('.mg-curve-point')].every((point) => { const at = point.getBoundingClientRect(); return at.left >= box.left && at.right <= box.right; });
    one.style.width = '';
    return { wide, small, inside };
  });
  said(narrow.small < narrow.wide && narrow.inside, `in a narrow room it is narrower with its points on it (${narrow.wide} then ${narrow.small} px)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('curve'));
