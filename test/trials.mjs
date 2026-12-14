// Charts batch 2 (moonglass-19, decision 0095) on the demo's Trials (from the palette): a chart filling its page's
// height and width and following it; its points coloured by a column, a key headed by it, the eighth value quiet; a
// scatter along a time ruled at whole hours and days and a point's time said in full; its own bar, hidden until
// pointed at, measured against Mythwright's; a box zoomed into along both axes, kept as the range the page holds it to
// and let go; zoom in, out and back by the keys and the zoom's box; a pan; points chosen by a box and let go by Esc;
// the points as CSV; the chart saved as a drawing and a picture; a log scale the page keeps; series shown and hidden; a
// narrow bar folded under More; bars by labels zoomed by whole places; and a group of a row said "not measured"
// across it; and a dialog as wide as the app gives it (gap 98). Its shot `chart-trials` is held to a baseline.
//
//   node test/trials.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('trials', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: trials');
  await page.keyboard.press('Enter');
  const view = '.mg-view:not([hidden]) .demo-trials';
  await page.waitForSelector(`${view} .mg-plot-panel`, { timeout: 10000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await frame();
  const plot = `${view} figure.mg-plot`;
  const panel = `${plot} .mg-plot-panel`;
  const level = () => page.inputValue(`${plot} .mg-plot-level`);
  const pageSaid = () => page.textContent(`${view} [data-trials-said]`);
  const ticks = () => page.$$eval(`${panel} .mg-plot-tick text`, (all) => all.map((one) => one.textContent));

  // Filling its page: the panel ends where the chart's room ends, and follows it as the window changes.
  const fit = () => page.evaluate((view) => {
    const room = document.querySelector(`${view} .demo-trials-chart`).getBoundingClientRect();
    const svg = document.querySelector(`${view} .mg-plot-panel`).getBoundingClientRect();
    return { room: room.height, gap: Math.abs(room.bottom - svg.bottom), wide: Math.abs(room.width - svg.width), tall: svg.height };
  }, view);
  const big = await fit();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForFunction((was) => Math.abs(document.querySelector('.mg-view:not([hidden]) .demo-trials .mg-plot-panel').getBoundingClientRect().height - was) > 50, big.tall);
  const small = await fit();
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.waitForFunction((was) => Math.abs(document.querySelector('.mg-view:not([hidden]) .demo-trials .mg-plot-panel').getBoundingClientRect().height - was) < 1, big.tall);
  said(big.gap <= 1 && big.wide <= 1 && small.gap <= 1 && small.tall < big.tall - 150, `a chart fills its page's height and width (${big.tall.toFixed(0)} px tall, then ${small.tall.toFixed(0)} as the page shrinks), ending within ${Math.max(big.gap, small.gap).toFixed(1)} px of its room`);

  await page.mouse.move(5, 5);
  await pictures.look(page, 'chart-trials', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Coloured by a column: a key headed by its name, each value its colour, past seven the quiet ink, never the orange.
  const key = await page.evaluate((plot) => {
    const root = document.querySelector(plot);
    const fill = (one) => getComputedStyle(one.querySelector('svg :is(circle, rect, path)')).fill;
    const keys = [...root.querySelectorAll('.mg-plot-key')];
    const probe = document.createElement('span');
    root.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const out = { head: root.querySelector('.mg-plot-legend-head')?.textContent, count: keys.length, fills: keys.map(fill), faint: ink('--mg-faint'), orange: ink('--mg-cat-2'), third: ink('--mg-cat-3'), label: root.querySelector('.mg-plot-legend').getAttribute('aria-label') };
    probe.remove();
    return out;
  }, plot);
  said(key.head === 'Station' && key.label === 'Coloured by Station' && key.count === 8 && key.fills[7] === key.faint && key.fills[1] === key.third && !key.fills.includes(key.orange), `points coloured by a column: a key headed "${key.head}", eight values, the eighth quiet, the orange left out`);

  // A scatter along a time: rulings at whole hours or days, and a point's time said in full.
  const along = await page.$$eval(`${panel} .mg-plot-labels text`, (all) => all.map((one) => one.textContent));
  const mark = await page.evaluate((panel) => {
    const svg = document.querySelector(panel);
    const one = svg.querySelector('circle:not(.mg-plot-tip circle)');
    const box = svg.getBoundingClientRect();
    return { x: box.left + +one.getAttribute('cx'), y: box.top + +one.getAttribute('cy') };
  }, panel);
  await page.mouse.move(mark.x, mark.y);
  await page.waitForSelector(`${panel} .mg-plot-tip text`);
  const tip = await page.textContent(`${panel} .mg-plot-tip text`);
  said(along.length >= 3 && along.every((one) => /^(\d{1,2} (AM|PM)|Dec \d{1,2})$/.test(one)) && /^Run \d+: Dec 1[234], 2026, \d{1,2}:\d\d (AM|PM), \d+ s$/.test(tip), `a scatter along a time is ruled at whole steps (${along.join(', ')}) and says a point's time in full (${tip})`);

  // Its own bar: hidden until the chart is pointed at, then shown, measured against Mythwright's.
  const shown = () => page.$eval(`${plot} .mg-plot-toolbar`, (one) => getComputedStyle(one).opacity);
  await page.mouse.move(5, 5);
  await page.waitForFunction((plot) => getComputedStyle(document.querySelector(`${plot} .mg-plot-toolbar`)).opacity === '0', plot);
  const away = await shown();
  await page.hover(`${plot} .mg-plot-title`);
  await page.waitForFunction((plot) => getComputedStyle(document.querySelector(`${plot} .mg-plot-toolbar`)).opacity === '1', plot);
  const sizes = await page.evaluate((plot) => {
    const root = document.querySelector(plot);
    const box = (one) => one.getBoundingClientRect();
    const tools = [...root.querySelectorAll('.mg-plot-toolbar > .mg-plot-tool')].map(box);
    const gap = root.querySelector('.mg-plot-gap');
    return { row: box(root.querySelector('.mg-plot-bar-row')).height, tool: [tools[0].width, tools[0].height], apart: tools[1].left - tools[0].right, level: box(root.querySelector('.mg-plot-level')).height, rule: [box(gap).width, box(gap).height], count: root.querySelectorAll('.mg-plot-toolbar .mg-plot-tool').length, middle: Math.abs((box(root.querySelector('.mg-plot-toolbar')).left + box(root.querySelector('.mg-plot-toolbar')).right) / 2 - (box(root).left + box(root).right) / 2) };
  }, plot);
  said(away === '0' && sizes.row === 28 && sizes.tool.join('x') === '26x26' && sizes.apart === 1 && sizes.level === 24 && sizes.rule.join('x') === '1x14' && sizes.middle < 1 && sizes.count === 15, `its bar shows only while pointed at, measured as Mythwright's: a ${sizes.row} px row, ${sizes.tool.join(' x ')} tools ${sizes.apart} px apart, a ${sizes.level} px zoom box, ${sizes.rule.join(' x ')} rules, ${sizes.count} tools in the middle`);

  // A box zoomed into along both axes, kept as the range the page holds it to, and let go.
  const area = await page.$eval(panel, (svg) => svg.getBoundingClientRect().toJSON());
  const dragBox = async (x0, y0, x1, y1) => {
    await page.mouse.move(area.x + x0, area.y + y0);
    await page.mouse.down();
    await page.mouse.move(area.x + x1, area.y + y1, { steps: 6 });
    await page.mouse.up();
    await frame();
  };
  const before = await ticks();
  await dragBox(area.width * 0.3, area.height * 0.3, area.width * 0.6, area.height * 0.8);
  const zoomedLevel = await level();
  const zoomedWords = await page.textContent(`${plot} .mg-plot-held`);
  const zoomedTicks = await ticks();
  await page.click(`${plot} .mg-plot-keep`);
  await frame();
  const kept = { said: await pageSaid(), words: await page.textContent(`${plot} .mg-plot-held`), ticks: await ticks(), keep: await page.locator(`${plot} .mg-plot-keep`).count() };
  await page.click(`${view} .demo-trials-let`);
  await frame();
  const letGo = await ticks();
  said(parseInt(zoomedLevel) > 150 && /^Zoomed: Time [\d.]+ to [\d.]+ · Started Dec \d+, 2026, .+ to Dec \d+, 2026, /.test(zoomedWords) && zoomedTicks[0] !== before[0] && /^Held: Time /.test(kept.words) && kept.said === 'Held to a kept range' && kept.keep === 0 && kept.ticks[0] === zoomedTicks[0] && letGo.join() === before.join(), `a box zooms both axes (${zoomedLevel}, "${zoomedWords.slice(0, 40)}…"), Keep range holds it in the page's view ("${kept.words.slice(0, 24)}…"), and letting go draws all again`);

  // Zoom in, out and back by the keys, and to a level typed.
  await page.focus(panel);
  await page.keyboard.press('=');
  await frame();
  const inByKey = await level();
  await page.keyboard.press('-');
  await frame();
  const outByKey = await level();
  await page.click(`${plot} .mg-plot-level`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('400');
  await page.keyboard.press('Enter');
  await frame();
  const typed = await level();
  await page.focus(panel);
  await page.keyboard.press('0');
  await frame();
  const back = await level();
  said(inByKey === '150%' && outByKey === '100%' && typed === '400%' && back === '100%', `zoom in and out by = and - (${inByKey}, ${outByKey}), to a level typed (${typed}), and back by 0 (${back})`);

  // A pan by a drag, along both axes, where it is zoomed.
  await page.keyboard.press('=');
  await page.keyboard.press('=');
  await page.keyboard.press('p');
  await frame();
  const panPressed = await page.getAttribute(`${plot} [data-tool="pan"]`, 'aria-pressed');
  const panFrom = await ticks();
  await dragBox(area.width * 0.5, area.height * 0.3, area.width * 0.3, area.height * 0.6);
  const panTo = await ticks();
  said(panPressed === 'true' && panTo.join() !== panFrom.join() && (await level()) === '225%', `P makes a drag pan (its tool pressed), and the chart moves along with it, its zoom kept (${panFrom[0]} to ${panTo[0]} up the side)`);
  await page.focus(panel);
  await page.keyboard.press('0');

  // Points chosen by a box, told to the page, and let go by Esc.
  await page.keyboard.press('s');
  await dragBox(area.width * 0.15, area.height * 0.05, area.width * 0.85, area.height * 0.9);
  const chose = { said: await pageSaid(), marked: await page.locator(`${plot}.has-chosen`).count(), count: await page.textContent(`${plot} .mg-plot-chosen`) };
  const faded = await page.evaluate((panel) => {
    const svg = document.querySelector(panel);
    const one = svg.querySelector('[fill]:not(.is-chosen):not(text)');
    const two = svg.querySelector('.is-chosen');
    return [getComputedStyle(one).opacity, getComputedStyle(two).opacity];
  }, panel);
  // The points in range as CSV: those chosen alone.
  await page.focus(panel);
  await page.keyboard.press('c');
  await page.waitForSelector(`${plot} .mg-plot-told`);
  const told = await page.textContent(`${plot} .mg-plot-told`);
  const csv = await page.evaluate(() => navigator.clipboard.readText());
  const lines = csv.split('\r\n').filter(Boolean);
  await page.keyboard.press('Escape');
  await frame();
  const released = { said: await pageSaid(), marked: await page.locator(`${plot}.has-chosen`).count() };
  const n = parseInt(chose.count);
  said(n > 10 && chose.said === `${n} runs chosen` && chose.marked === 1 && faded.join() === '0.28,1' && released.marked === 0 && /^Drag over/.test(released.said), `S makes a box choose points (${chose.count}, the rest faded), told to the page, let go by Esc`);
  said(told === `Copied ${n} points as CSV` && lines[0] === 'Name,Started,Time,Station' && lines.length === n + 1 && /^Run \d+,2026-12-1\dT\d\d:\d\d:00\.000Z,\d+,\w+$/.test(lines[1]), `C copies the points chosen as CSV ("${told}", "${lines[1]}")`);

  // The chart saved as a drawing and a picture.
  const [drawing] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('d')]);
  const [picture] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('i')]);
  const svgText = await (async () => {
    const chunks = [];
    for await (const chunk of await drawing.createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8');
  })();
  said(drawing.suggestedFilename() === 'Trial runs, by station.svg' && picture.suggestedFilename() === 'Trial runs, by station.png' && svgText.startsWith('<svg') && svgText.includes('Trial runs, by station') && (svgText.match(/<(circle|rect|path)/g) ?? []).length >= 120 && !svgText.includes('class='), `D and I save it as a drawing and a picture (${drawing.suggestedFilename()}, ${picture.suggestedFilename()})`);

  // A log scale the page keeps, and a series hidden from the bar's menu.
  await page.focus(panel);
  await page.keyboard.press('l');
  await frame();
  const logTicks = await ticks();
  await page.keyboard.press('l');
  await page.hover(`${plot} .mg-plot-title`);
  await page.click(`${plot} [data-tool="series"]`);
  await page.click(`${plot} .mg-plot-menu [role="menuitemcheckbox"]:has-text("Paint")`);
  const off = await page.getAttribute(`${plot} .mg-plot-key:has-text("Paint")`, 'aria-pressed');
  await page.keyboard.press('Escape');
  await page.click(`${plot} .mg-plot-key:has-text("Paint")`);
  said(logTicks.includes('10') && logTicks.includes('100') && off === 'false', `L draws the scale logarithmic, kept by the page (${logTicks.join(', ')}), and a series is hidden from the bar's menu`);

  // A dialog as wide as the app says (gap 98): Mythwright's forms are 600 px; within a narrow window, the window less 32.
  await page.click(`${view} .demo-trials-new`);
  await page.waitForSelector('.mg-dialog[aria-label="New trial"][data-presence="shown"]');
  const dialogWidth = () => page.$eval('.mg-dialog[aria-label="New trial"]', (one) => one.getBoundingClientRect().width);
  const wideDialog = await dialogWidth();
  await page.setViewportSize({ width: 560, height: 1200 });
  await page.waitForFunction(() => document.querySelector('.mg-dialog[aria-label="New trial"]').getBoundingClientRect().width < 600);
  const narrowDialog = await dialogWidth();
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog[aria-label="New trial"]', { state: 'detached' });
  said(wideDialog === 600 && narrowDialog === 528, `a dialog takes the width the app gives it (${wideDialog} px, as Mythwright's forms), within a narrow window (${narrowDialog} px)`);

  // Narrow, all but zooming folds under More.
  await page.setViewportSize({ width: 760, height: 1200 });
  await page.waitForFunction((plot) => document.querySelector(`${plot} [data-tool="more"]`), plot);
  await page.hover(`${plot} .mg-plot-title`);
  await page.click(`${plot} [data-tool="more"]`);
  const folded = await page.$$eval(`${plot} .mg-plot-menu > .mg-plot-line`, (all) => all.map((one) => one.textContent.replace('✓', '').trim()));
  await page.keyboard.press('Escape');
  const tools = await page.locator(`${plot} .mg-plot-toolbar > .mg-plot-tool`).count();
  await page.setViewportSize({ width: 1440, height: 1200 });
  said(tools === 3 && folded[0] === 'Drag to zoom into a box' && folded.includes('Save as a picture (PNG)'), `narrower than 560 px, the bar keeps zooming (${tools} tools and the box) and folds the rest under More (${folded.length} lines)`);

  // Bars by labels, zoomed by whole places.
  await page.click(`${view} .mg-segmented button:has-text("Runs an hour")`);
  await page.waitForSelector(`${plot} .mg-plot-bar`, { state: 'attached' });
  const labelsOf = () => page.$$eval(`${plot} .mg-plot-labels text`, (all) => all.map((one) => one.textContent));
  const allLabels = await labelsOf();
  await page.focus(`${plot} .mg-plot-panel`);
  await page.keyboard.press('x');
  await page.keyboard.press('=');
  await frame();
  const lessByOne = await level();
  const hoursArea = await page.$eval(`${plot} .mg-plot-panel`, (svg) => svg.getBoundingClientRect().toJSON());
  await page.keyboard.press('0');
  await page.mouse.move(hoursArea.x + hoursArea.width * 0.4, hoursArea.y + 60);
  await page.mouse.down();
  await page.mouse.move(hoursArea.x + hoursArea.width * 0.7, hoursArea.y + 70, { steps: 5 });
  await page.mouse.up();
  await frame();
  const stretch = await labelsOf();
  said(allLabels[0] === '00:00' && lessByOne === '104%' && stretch[0] !== '00:00' && parseInt(await level()) > 250, `bars by labels zoom by whole places (one press: ${lessByOne}) and a box along x alone (${stretch[0]} to ${stretch.at(-1)}, ${await level()})`);

  // A group of a row said in one cell across it.
  const across = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-figures td.is-across`)].map((one) => ({ text: one.textContent, span: one.colSpan, align: getComputedStyle(one).textAlign, edge: getComputedStyle(one).borderLeftWidth, cells: one.parentElement.children.length })), view);
  said(across.length === 2 && across.every((one) => one.text === 'not measured' && one.span === 2 && one.align === 'right' && one.edge === '1px' && one.cells === 4), `a way that never ran a station is said across its group (${across.length} rows, "${across[0]?.text}" over ${across[0]?.span} columns)`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('trials'));
