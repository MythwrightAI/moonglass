// No words under 12 px, as an app comes (decision 0184): every view of the demo with the token as it comes, the starter, the
// pages of the backdrops, the templates' page and every template are gone through, and each run of words on them measured as it
// is drawn, a drawing's words by the scale it is drawn at. So a part added later is in it by itself. And the numbers up a
// chart's side stand clear of one another, however low it is.
//
//   node test/least.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();

/** What is drawn under the least, and what numbers of a chart overlap: each as its element and its words. */
const small = (page) =>
  page.evaluate(() => {
    const name = (one) => `${one.tagName.toLowerCase()}.${String(one.className?.baseVal ?? one.className).split(' ').join('.')} "${one.textContent.trim().slice(0, 24)}"`;
    const under = new Set();
    for (const one of document.querySelectorAll('body *')) {
      if (![...one.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()) || !one.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      // The targeting display is a picture of one, and no words to be read; a mark of one letter is an icon.
      if (one.closest('.mg-hud, [aria-hidden="true"] svg, style, script')) continue;
      // The demo's own drawings have sizes of their own, in its own sheets.
      if (/(^| )(demo|line|floor|motion)-/.test(String(one.className?.baseVal ?? one.className))) continue;
      const scale = one.ownerSVGElement ? one.getScreenCTM().a : 1;
      const px = parseFloat(getComputedStyle(one).fontSize) * scale;
      if (px < 11.95) under.add(`${name(one)} ${px.toFixed(1)} px`);
    }
    const over = new Set();
    for (const chart of document.querySelectorAll('.mg-plot-panel, .mg-chart svg')) {
      if (!chart.checkVisibility({ visibilityProperty: true }) || chart.getBoundingClientRect().height < 2) continue;
      const ticks = [...chart.querySelectorAll('text[text-anchor="end"]')].filter((one) => /^[-\d.,kM%]+$/.test(one.textContent)).map((one) => one.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      ticks.forEach((one, n) => n && Math.abs(one.right - ticks[n - 1].right) < 2 && one.top + one.height / 2 - ticks[n - 1].top - ticks[n - 1].height / 2 < 11 && over.add(`the numbers of ${name(chart.closest('[aria-label]') ?? chart).slice(0, 60)}`));
    }
    return { under: [...under], over: [...over] };
  });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const found = new Map();
  const crowded = new Set();
  const look = async (where) => {
    const { under, over } = await small(page);
    for (const one of under) if (!found.has(one)) found.set(one, where);
    for (const one of over) crowded.add(`${where}: ${one}`);
  };
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassDemo?.app);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({}, { whole: true }));
  const views = await page.evaluate(() => window.moonglassDemo.app.views.list().map((one) => one.id));
  for (const id of views) {
    await page.evaluate((id) => window.moonglassDemo.app.openView(id), id);
    await viewOpened(page);
    await look(id);
  }
  const demo = found.size;
  for (const path of ['/starter/', '/bubbles/', '/flowers/', '/templates/', ...['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging', 'messaging&options=%7B%22first%22%3Afalse%2C%22pace%22%3A0%7D'].map((id) => `/templates/?t=${id}&keep=0`)]) {
    await page.goto(`${address}${path}`);
    await page.waitForFunction(() => document.body.innerText.trim().length > 10);
    await viewOpened(page);
    await look(path);
  }
  const all = [...found].map(([one, where]) => `${where}: ${one}`);
  said(views.length > 100 && all.length === 0, `no words are drawn under 12 px in ${views.length} views, the starter, the pages and the templates${all.length ? `: ${all.length} are (${demo} in the demo)\n         ${all.join('\n         ')}` : ''}`);
  said(crowded.size === 0, `the numbers up a chart's side stand clear of one another${crowded.size ? `: not in\n         ${[...crowded].join('\n         ')}` : ''}`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('least'));
