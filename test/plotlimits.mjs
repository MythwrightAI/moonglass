// Limits on a chart (moonglass-165), on the demo's Recipe: a band and a line stand at their values by the axis's own lines,
// behind the series, with their words in sight, and the axis has the highest of them in it.
//
//   node test/plotlimits.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('plotlimits', said);
const browser = await launch();
const PLOT = '[data-view="recipe"] .mg-plot';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('recipe'));
  await page.waitForSelector(`${PLOT} .mg-plot-limit`);
  await viewOpened(page, { letGo: true });
  await page.locator(PLOT).scrollIntoViewIfNeeded();
  const drawn = () =>
    page.evaluate((plot) => {
      const svg = document.querySelector(`${plot} .mg-plot-panel`);
      const ticks = [...svg.querySelectorAll('.mg-plot-tick')].map((one) => [Number(one.querySelector('text').textContent.replace(/[^\d.]/g, '')), Number(one.querySelector('line').getAttribute('y1'))]);
      const [[v0, y0], [v1, y1]] = [ticks[0], ticks.at(-1)];
      const value = (y) => v0 + ((y - y0) / (y1 - y0)) * (v1 - v0);
      const band = svg.querySelector('.mg-plot-limit rect');
      const line = svg.querySelector('.mg-plot-limit line');
      const all = [...svg.querySelectorAll('.mg-plot-limit, .mg-plot-line')];
      return {
        band: band && [value(Number(band.getAttribute('y')) + Number(band.getAttribute('height'))), value(Number(band.getAttribute('y')))].map(Math.round),
        line: line && Math.round(value(Number(line.getAttribute('y1')))),
        top: Math.max(v0, v1),
        behind: all.findIndex((one) => one.matches('.mg-plot-line')) > all.findLastIndex((one) => one.matches('.mg-plot-limit')),
        words: [...svg.querySelectorAll('.mg-plot-limit-says')].map((one) => one.textContent),
        said: svg.getAttribute('aria-label'),
      };
    }, PLOT);
  const now = await drawn();
  said(now.band.join() === '130,150' && now.line === 165 && now.behind && now.top >= 171, `the band is from ${now.band?.join(' to ')} and the line at ${now.line}, behind the series`);
  said(now.words.join() === 'Dries a coat,The most' && /Dries a coat at 130 to 150, The most at 165/.test(now.said), `each has its word, and a screen reader is told of them ("${now.said.slice(0, 90)}…")`);
  await page.mouse.move(1400, 980);
  await pictures.look(page, 'plot-limits', { clip: await page.locator(PLOT).boundingBox() });
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('plotlimits'));
