// Charts of several series (decision 0039), on the demo's Charts (Alt+C): series of different units in panels of
// their own; a series turned off and on from its legend; a tip near the pointer; the labels walked by the keys, the
// values said; a stretch dragged across zoomed to, and Reset; bars stacked one on another; a scatter on a logarithmic
// scale and a linear one. Its shot is held to a baseline.
//
//   node test/charts.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('charts', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+c');
  await page.waitForSelector('.mg-plot');
  await page.waitForTimeout(300);
  const first = page.locator('.mg-plot').nth(0);

  // Series of different units stand in panels of their own.
  const panels = await first.locator('.mg-plot-panel').count();
  const units = await first.locator('.mg-plot-unit').allTextContents();
  said(panels === 2 && units.join(',') === 'min,cars', `series of different units stand in panels of their own (${units.join(', ')})`);
  await pictures.look(page, 'charts', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // A series off and on from its legend.
  const lines = () => first.locator('.mg-plot-line').count();
  const all = await lines();
  await first.locator('.mg-plot-key:has-text("Body")').click();
  const less = await lines();
  const pressed = await first.locator('.mg-plot-key:has-text("Body")').getAttribute('aria-pressed');
  await first.locator('.mg-plot-key:has-text("Body")').click();
  said(all === 4 && less === 3 && pressed === 'false' && (await lines()) === 4, `a series is turned off and on from its legend (${all}, then ${less})`);

  // A tip near the pointer.
  const box = await first.locator('.mg-plot-panel').first().boundingBox();
  const mark = await first.locator('.mg-plot-panel').first().evaluate((svg) => {
    const path = svg.querySelector('.mg-plot-line');
    const point = path.getPointAtLength(path.getTotalLength() / 2);
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    return { x: point.x * scale, y: point.y * scale };
  });
  await page.mouse.move(box.x + mark.x, box.y + mark.y);
  await page.waitForTimeout(100);
  const tip = await first.locator('.mg-plot-tip text').textContent().catch(() => null);
  said(/^(Frame|Drivetrain|Body), \d\d:00: [\d.]+ min$/.test(tip ?? ''), `the pointer near a mark shows its value (${tip})`);
  await page.mouse.move(box.x - 30, box.y - 30);

  // The keys walk the labels, the values said.
  await first.locator('.mg-plot-panel').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const walked = await first.locator('.mg-plot-said').textContent();
  await page.keyboard.press('End');
  const last = await first.locator('.mg-plot-said').textContent();
  said(/^01:00: Frame [\d.]+ min, Drivetrain/.test(walked ?? '') && /^23:00: /.test(last ?? ''), `the arrows walk the labels, their values said (${walked?.slice(0, 40)}…)`);
  await page.keyboard.press('Escape');

  // A drag across zooms to a stretch; Reset goes back.
  await page.mouse.move(box.x + 200, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 80, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const zoomed = await first.locator('.mg-plot-labels text').allTextContents();
  const reset = await first.locator('.mg-plot-reset').count();
  await first.locator('.mg-plot-reset').click();
  const back = await first.locator('.mg-plot-labels text').allTextContents();
  said(reset === 1 && zoomed[0] !== '00:00' && back[0] === '00:00' && back.at(-1) === '23:00', `a drag across zooms to a stretch (${zoomed[0]} to ${zoomed.at(-1)}), Reset goes back`);

  // Stacked bars: each sits on the one under it.
  const stacked = await page.locator('.mg-plot').nth(1).evaluate((plot) => {
    const bars = [...plot.querySelectorAll('.mg-plot-bar')].map((one) => ({ x: +one.getAttribute('x'), y: +one.getAttribute('y'), h: +one.getAttribute('height') }));
    const atNoon = bars.filter((one) => Math.abs(one.x - bars.find((b) => b.h > 0).x) < 0.01).sort((a, b) => b.y - a.y);
    return { count: bars.length, sits: atNoon.every((one, i) => i === 0 || Math.abs(atNoon[i - 1].y - (one.y + one.h)) < 0.01), high: atNoon.length };
  });
  said(stacked.count > 40 && stacked.sits && stacked.high >= 2, `stacked bars sit one on another (${stacked.high} in a column)`);

  // A scatter on a logarithmic scale, and linear.
  const scatter = page.locator('.mg-plot').nth(2);
  const logTicks = await scatter.locator('.mg-plot-tick text').allTextContents();
  await page.uncheck('.demo-charts-log input');
  const linear = await scatter.locator('.mg-plot-tick text').allTextContents();
  const marks = await scatter.locator('.mg-plot-panel circle, .mg-plot-panel rect:not(.mg-plot-drag), .mg-plot-panel path:not(.mg-plot-line)').count();
  said(logTicks.join(',') === '1,10,100,1k,10k' && linear[0] === '0' && marks === 60, `a scatter of 60 on a logarithmic scale (${logTicks.join(', ')}) and a linear one (${linear.join(', ')})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('charts'));
