// The charts batch on the demo's Measures (Alt+Shift+U): tiles on the panel's ground with their figure's size a token
// (gap 80); a trend the box's whole width with no head, its values in their unit at nothing, half and the top, its
// window's start and now under it and its lone values as dots (81); views each day as bars with how many looked as dots
// over them, whole numbers up the side and a key of words (66); a chart following its box as it is resized, its labels
// thinned, and a scatter along a time said as times with a row of settings over it (69); a table of figures with heads
// in small capitals, numbers at the right and a bar for each one's share (82); heads grouped over their columns (78).
// Its shot `chart-measures` is held to a baseline.
//
//   node test/measures.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { checkStripes } from './stripes.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('measures', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+U');
  const view = '.mg-view:not([hidden]) .demo-measures';
  await page.waitForSelector(`${view} .mg-plot-panel`, { timeout: 10000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await frame();
  const plot = (title) => `${view} figure.mg-plot[aria-label="${title}"]`;

  // Tiles on the panel's ground, their figure's size a token.
  const tile = () => page.evaluate((view) => {
    const one = document.querySelector(`${view} .mg-stat`);
    const css = getComputedStyle(one);
    return { ground: css.backgroundColor, border: css.borderTopWidth, figure: getComputedStyle(one.querySelector('.mg-stat-figure b')).fontSize };
  }, view);
  const usual = await tile();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stat-figure-size': 22 }));
  await frame();
  const set = await tile();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'stat-figure-size': 24 }));
  said(usual.ground === 'rgba(0, 0, 0, 0)' && usual.border === '1px' && usual.figure === '24px' && set.figure === '22px', `a tile on the panel's ground with a line round it (${usual.ground}, ${usual.border}), its figure ${usual.figure}, 22px by its token`);

  // The trend: the box's width, no head, its unit on its lines, the window's ends under it, lone values as dots.
  const trend = await page.evaluate((at) => {
    const figure = document.querySelector(at);
    const svg = figure.querySelector('svg.mg-plot-panel');
    return {
      head: figure.querySelector('figcaption') !== null,
      width: svg.getBoundingClientRect().width,
      box: figure.clientWidth,
      ticks: [...svg.querySelectorAll('.mg-plot-tick text')].map((one) => one.textContent),
      labels: [...svg.querySelectorAll('.mg-plot-labels text')].map((one) => one.textContent),
      dots: svg.querySelectorAll('circle').length,
      unit: svg.querySelector('.mg-plot-unit') !== null,
    };
  }, plot('Run time, average per run'));
  said(!trend.head && Math.abs(trend.width - trend.box) < 1 && trend.ticks.join(' ') === '0ms 25ms 50ms' && !trend.unit && trend.labels.join(' ') === '2:00 PM now' && trend.dots === 7, `a trend as wide as its box (${trend.width} of ${trend.box}), no head, ${trend.ticks.join(', ')} up its side, ${trend.labels.join(' … ')} under it, its ${trend.dots} lone values as dots`);

  // Views each day: bars, viewers as dots over each, whole numbers, a key of words, the first and last day.
  const days = await page.evaluate((at) => {
    const figure = document.querySelector(at);
    const svg = figure.querySelector('svg.mg-plot-panel');
    const bars = [...svg.querySelectorAll('rect.mg-plot-bar')].filter((one) => Number(one.getAttribute('height')) > 0);
    const dots = [...svg.querySelectorAll('circle.mg-plot-dot')];
    const centred = dots.every((dot) => bars.some((bar) => Math.abs(Number(bar.getAttribute('x')) + Number(bar.getAttribute('width')) / 2 - Number(dot.getAttribute('cx'))) < 0.01));
    return {
      bars: bars.length,
      dots: dots.length,
      centred,
      ticks: [...svg.querySelectorAll('.mg-plot-tick text')].map((one) => one.textContent),
      words: [...figure.querySelectorAll('.mg-plot-word')].map((one) => one.textContent),
      buttons: figure.querySelectorAll('.mg-plot-key').length,
      labels: [...svg.querySelectorAll('.mg-plot-labels text')].map((one) => one.textContent),
    };
  }, plot('Views per day'));
  said(days.bars >= 8 && days.dots === days.bars && days.centred && days.ticks.join(' ') === '0 3 6' && days.words.join(' ') === 'views viewers' && days.buttons === 0 && days.labels.join(' ') === '2026-11-14 2026-12-13', `views as ${days.bars} bars, viewers as ${days.dots} dots over their middles, ${days.ticks.join(', ')} up the side, a key of words (${days.words.join(', ')}), ${days.labels.join(' … ')} under it`);

  // A chart following its box as it is resized, its labels thinned to fit.
  const cars = (at) => page.evaluate((at) => {
    const figure = document.querySelector(at);
    const svg = figure.querySelector('svg.mg-plot-panel');
    return { width: Number(svg.getAttribute('width')), box: figure.clientWidth, labels: [...svg.querySelectorAll('.mg-plot-labels text')].map((one) => one.textContent) };
  }, at);
  const wide = await cars(plot('Cars a quarter hour'));
  await page.evaluate((view) => (document.querySelector(view).style.width = '560px'), view);
  // Drawn again at the box's new width, not only scaled to it.
  await page.waitForFunction((at) => Math.abs(Number(document.querySelector(at).querySelector('svg.mg-plot-panel').getAttribute('width')) - document.querySelector(at).clientWidth) < 1 && document.querySelector(at).clientWidth < 600, plot('Cars a quarter hour'), { timeout: 3000 }).catch(() => {});
  const narrow = await cars(plot('Cars a quarter hour'));
  await page.evaluate((view) => (document.querySelector(view).style.width = ''), view);
  await frame();
  const thinned = (one) => one.labels[0] === '06:00' && one.labels.at(-1) === '17:45' && one.labels.length <= Math.floor((one.width - 56) / 72) + 1;
  said(Math.abs(wide.width - wide.box) < 1 && Math.abs(narrow.width - narrow.box) < 1 && narrow.width < wide.width - 100 && thinned(wide) && thinned(narrow) && narrow.labels.length < wide.labels.length, `a chart follows its box (${Math.round(wide.width)} px, then ${Math.round(narrow.width)}), its labels thinned to fit (${wide.labels.length}, then ${narrow.labels.length}: ${narrow.labels.join(' ')})`);

  // A scatter along a time, said as times, with the app's settings in the row over it.
  const scatter = await page.evaluate((at) => {
    const figure = document.querySelector(at);
    return { labels: [...figure.querySelectorAll('.mg-plot-labels text')].map((one) => one.textContent), tools: figure.querySelector('.mg-plot-head .mg-plot-tools .mg-segmented') !== null, marks: figure.querySelectorAll('svg.mg-plot-panel circle, svg.mg-plot-panel rect:not(.mg-plot-drag)').length };
  }, plot('Cycle times through the day'));
  said(scatter.labels.length >= 3 && scatter.labels.every((one) => /^\d\d:\d\d$/.test(one)) && scatter.tools && scatter.marks >= 40, `a scatter along a time, said as times (${scatter.labels.join(' ')}), the app's settings in the row over it`);
  await page.locator(`${plot('Cycle times through the day')} .mg-segmented [role="radio"]`, { hasText: 'By line' }).click();
  said((await page.locator(`${plot('Cycle times through the day')} .mg-segmented [aria-checked="true"]`).textContent()) === 'By line', 'the settings in the row are the app\'s, answering a press');

  // A table of figures: heads in small capitals, numbers at the right, a bar for each one's share, "none" quiet.
  const figures = await page.evaluate((view) => {
    const table = document.querySelector(`${view} table.mg-figures[aria-label="Steps"]`);
    const head = table.querySelector('thead th');
    const cells = [...table.querySelectorAll('tbody tr:first-child td')];
    const bars = [...table.querySelectorAll('.mg-figures-bar span')].map((one) => one.style.width);
    return { caps: getComputedStyle(head).textTransform, right: getComputedStyle(cells[3]).textAlign, left: getComputedStyle(cells[0]).textAlign, bars, quiet: table.querySelector('td.is-quiet')?.textContent, tabular: getComputedStyle(cells[3]).fontVariantNumeric };
  }, view);
  said(figures.caps === 'uppercase' && figures.right === 'right' && (figures.left === 'left' || figures.left === 'start') && figures.tabular === 'tabular-nums' && figures.bars[0] === '100%' && figures.bars[1] === '42.9%' && figures.quiet === 'none', `a table of figures: heads in capitals, numbers at the right in figures of one width, bars for each share (${figures.bars.join(', ')}), "none" quiet`);

  // Heads grouped over their columns.
  const grouped = await page.evaluate((view) => {
    const table = document.querySelector(`${view} table.mg-figures[aria-label="The shifts compared"]`);
    return [...table.querySelectorAll('.mg-figures-groups th')].map((one) => `${one.textContent}:${one.colSpan}`);
  }, view);
  said(grouped.join(' ') === ':1 morning:3 evening:3', `heads grouped over the columns they span (${grouped.join(', ')})`);

  await page.evaluate((view) => (document.activeElement?.blur(), (document.querySelector(view).scrollTop = 0)), view);
  await page.mouse.move(700, 1190);
  await checkStripes(page, `${view} table.mg-figures[aria-label="Steps"] tbody tr`, said);
  await pictures.look(page, 'chart-measures', { mask: ['.mg-topbar .mg-spark'] });

  // Keep the window wide. The full report needs scrolling, even after wrapping.
  const panel = page.locator(`${view} .mg-boxed[aria-label="Steps"]`);
  const resize = async (width) => {
    await panel.evaluate((box, width) => (box.style.width = width + 'px'), width);
    await frame();
  };
  await resize(320);
  const edges = () => panel.locator('table').evaluate(({ parentElement: box }) => ({
    scroll: getComputedStyle(box).overflowX === 'auto' && box.scrollWidth > box.clientWidth,
    fade: getComputedStyle(box).maskImage !== 'none',
    left: box.hasAttribute('data-fade-left'),
    right: box.hasAttribute('data-fade-right'),
  }));
  const start = await edges();
  said(start.scroll && start.fade && start.right && !start.left, 'the full report scrolls inside its panel with a fade on the right');
  await panel.locator('table').evaluate(({ parentElement: box }) => (box.scrollLeft = box.scrollWidth));
  await frame();
  const finish = await edges();
  said(finish.fade && finish.left && !finish.right, 'at the end only the left edge fades');

  // A shorter report with multi-word headings, descriptions and spaced figures.
  await panel.locator('table').evaluate((table) => {
    for (const [i, row] of [...table.rows].entries()) {
      while (row.cells.length > 4) row.deleteCell(-1);
      row.deleteCell(2);
      row.cells[1].textContent = i ? 'Check the ' + row.cells[1].textContent + ' before the next shift' : 'Work to finish before the next shift';
      row.cells[2].textContent = i ? row.cells[2].textContent + ' 000 kg' : 'Total mass';
    }
  });
  for (const width of [240, 320, 480]) {
    await resize(width);
    const result = await panel.evaluate((box) => {
      const table = box.querySelector('table');
      const lines = (cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return [...range.getClientRects()];
      };
      const rows = [...table.tBodies[0].rows];
      const numbers = rows.map((row) => lines(row.cells[2]));
      return {
        width: table.offsetWidth,
        fits: box.scrollWidth === box.clientWidth && table.offsetWidth <= box.clientWidth,
        wraps: lines(table.rows[0].cells[1]).length > 1 && lines(rows[0].cells[1]).length > 1,
        aligned: numbers.every((rects) => rects.length === 1 && Math.abs(rects[0].right - numbers[0][0].right) < 0.5),
      };
    });
    said(result.fits && (width === 480 || result.wraps) && !(await edges()).fade, `the ${result.width}px table fits at ${width}px, wrapping words as needed without a fade`);
    said(result.aligned, `figures stay whole and aligned at ${width}px`);
  }

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('measures'));
