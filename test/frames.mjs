// A short frame check of the built demo in a headless Chromium: a paused line asks for no frame, a running one
// draws within its budget, each tier is drawn when chosen, a table of 10,000 rows keeps at most 200 in the page, keys
// typed straight after Ctrl+K reach the palette, and the three.js view rests while the line is paused.
//
//   node test/frames.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)
//
// Not part of ./check: it needs a browser. It borrows playwright-core from the node_modules ./build borrows, and
// runs the Chromium named by BROWSER, or else the newest headless shell in Playwright's cache. BROWSER_LIBS names
// directories of shared libraries the browser needs, colon-separated, where the system lacks them.

import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modules = process.env.MOONGLASS_NODE_MODULES ?? resolve(here, '../../mythwright-app/ui/node_modules');
const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);

async function browserPath() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = join(homedir(), '.cache/ms-playwright');
  const shells = (await readdir(cache).catch(() => [])).filter((name) => name.startsWith('chromium_headless_shell')).sort();
  if (!shells.length) throw new Error('no browser found: set BROWSER to a Chromium binary');
  return join(cache, shells.at(-1), 'chrome-headless-shell-linux64/chrome-headless-shell');
}

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const libs = (process.env.BROWSER_LIBS ?? '').split(':').filter(Boolean);
const env = libs.length ? { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env;
const browser = await chromium.launch({ executablePath: await browserPath(), env });
const failed = [];
const said = (ok, line) => {
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
  if (!ok) failed.push(line);
};

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.line-badge:not(:empty)');
  await page.waitForFunction(() => !document.querySelector('.line-badge').textContent.includes('opening'));
  const path = await page.locator('.line-badge').textContent();

  /** Frames asked for over `ms`, and the gaps between those drawn. */
  const frames = (ms) =>
    page.evaluate(
      (ms) =>
        new Promise((done) => {
          const real = window.requestAnimationFrame;
          let asked = 0;
          const times = [];
          window.requestAnimationFrame = (work) => {
            asked += 1;
            return real((t) => {
              times.push(t);
              work(t);
            });
          };
          setTimeout(() => {
            window.requestAnimationFrame = real;
            const gaps = times.slice(1).map((t, i) => t - times[i]);
            done({ asked, mean: gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length), worst: Math.max(0, ...gaps) });
          }, ms);
        }),
      ms,
    );

  for (const tier of ['full', 'reduced', 'flat']) {
    await page.click(`.mg-segments button:has-text("${tier}")`);
    const drawn = await page.evaluate(() => document.documentElement.dataset.tier);
    const run = await frames(1500);
    said(drawn === tier, `the ${tier} tier is set on the root when chosen (${drawn})`);
    // A headless browser draws in software at its own pace, on a machine shared with others: the figures are
    // reported, and held only to the line drawing at all and never stalling for a quarter of a second. The 60 and 120 Hz
    // budgets are for a real GPU, and are not checked here.
    said(run.asked > 5 && run.worst < 250, `running at ${tier} on ${path}: ${run.asked} frames in 1.5 s, mean gap ${run.mean.toFixed(1)} ms, worst ${run.worst.toFixed(1)} ms`);
  }

  await page.keyboard.press('p');
  await page.waitForTimeout(400);
  const still = await frames(1500);
  said(still.asked === 0, `a paused line asks for no frame (${still.asked} in 1.5 s)`);

  await page.click('[data-view="stations"] .mg-table');
  for (const key of ['PageDown', 'PageDown', 'End', 'Home', 'End']) await page.keyboard.press(key);
  await page.waitForTimeout(300);
  const rows = await page.locator('[data-view="stations"] .mg-row').count();
  const last = await page.locator('[data-view="stations"] .mg-row[aria-selected="true"] .mg-frozen').textContent();
  said(rows <= 200, `the table of 10,000 rows holds ${rows} in the page`);
  said(last === '10000', `End reaches the last row (${last})`);

  await page.keyboard.press('Control+k');
  await page.keyboard.type('stat');
  const typed = await page.locator('.mg-palette-field').inputValue();
  said(typed === 'stat', `keys typed straight after Ctrl+K reach the palette ("${typed}")`);
  await page.keyboard.press('Escape');

  // The three.js view, loaded only now, draws its warm-up frames and then rests while the line is paused.
  await page.click('[role="tab"]:has-text("Body line 3D")');
  await page.waitForFunction(() => /WebGPU|WebGL2|cannot draw/.test(document.querySelector('.mg-three-badge')?.textContent ?? ''), null, { timeout: 30000 });
  const threePath = await page.locator('.mg-three-badge').textContent();
  await page.waitForTimeout(1500);
  const threeStill = await frames(1500);
  said(threeStill.asked === 0, `the three.js view (${threePath}) asks for no frame while the line is paused (${threeStill.asked} in 1.5 s)`);
  await page.keyboard.press('p');
  const threeRun = await frames(1500);
  said(threeRun.asked > 5, `and draws while it runs: ${threeRun.asked} frames in 1.5 s, mean gap ${threeRun.mean.toFixed(1)} ms`);
  await page.keyboard.press('p');
} finally {
  await browser.close();
}
console.log(failed.length ? `frames failed: ${failed.length}` : 'frames passed');
process.exit(failed.length ? 1 : 0);
