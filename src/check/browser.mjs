// Helpers for an app's browser check, in a headless Chromium: launching it on this kind of machine, counting the
// frames a page asks for (so a check holds "a still screen asks for none"), waiting for a viewport's badge, holding
// every command to having keys, and screenshots at given sizes. moon glass's own frame check uses them; an app
// imports them by path.
//
// playwright-core is borrowed from the node_modules the build borrows (MOONGLASS_NODE_MODULES, else Mythwright's
// client beside this repository). The browser is the Chromium BROWSER names, or the newest headless shell in
// Playwright's cache; BROWSER_LIBS names directories of shared libraries it needs, colon-separated. Without a GPU,
// Chromium draws WebGL2 in software (SwiftShader) at a fraction of a real machine's rate, and claims WebGPU only
// with a flag under which it then crashes: run it without the flag, and three.js falls back to WebGL2 cleanly.

import { mkdir, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** Where node's modules are borrowed from. */
export const modules = process.env.MOONGLASS_NODE_MODULES ?? resolve(here, '../../../mythwright-app/ui/node_modules');

async function browserPath() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = join(homedir(), '.cache/ms-playwright');
  const shells = (await readdir(cache).catch(() => [])).filter((name) => name.startsWith('chromium_headless_shell')).sort();
  if (!shells.length) throw new Error('No browser found: set BROWSER to a Chromium binary.');
  return join(cache, shells.at(-1), 'chrome-headless-shell-linux64/chrome-headless-shell');
}

/** A headless Chromium, with the libraries BROWSER_LIBS names. */
export async function launch() {
  const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);
  const libs = (process.env.BROWSER_LIBS ?? '').split(':').filter(Boolean);
  const env = libs.length ? { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env;
  return chromium.launch({ executablePath: await browserPath(), env });
}

/** A reporter: each check a line, and at the end how many failed. */
export function reporter() {
  const failed = [];
  return {
    said(ok, line) {
      console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
      if (!ok) failed.push(line);
    },
    failed,
    end(name) {
      console.log(failed.length ? `${name} failed: ${failed.length}` : `${name} passed`);
      return failed.length ? 1 : 0;
    },
  };
}

/** Frames the page asks for over `ms`, and the gaps between those drawn: { asked, mean, worst }. */
export function framesAsked(page, ms) {
  return page.evaluate(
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
}

/** Waits until the element `selector` says which graphics path it got (or that it cannot draw), and hands it back. */
export async function waitForBadge(page, selector, timeout = 30000) {
  await page.waitForFunction((selector) => /WebGPU|WebGL2|Canvas 2D|cannot draw/.test(document.querySelector(selector)?.textContent ?? ''), selector, { timeout });
  return page.locator(selector).textContent();
}

/** The commands no key reaches and not marked palette-only, read from the app the page exposes at `path`. */
export function unreachable(page, path = 'moonglassDemo.app') {
  return page.evaluate((path) => path.split('.').reduce((at, key) => at[key], window).unreachable().map((one) => `${one.id} (${one.name})`), path);
}

/** Screenshots of the page at each size, into `dir`, named `<name>-<width>x<height>.png`. */
export async function shots(page, dir, name, sizes = [[1440, 860]]) {
  await mkdir(dir, { recursive: true });
  const made = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    const path = join(dir, `${name}-${width}x${height}.png`);
    await page.screenshot({ path });
    made.push(path);
  }
  return made;
}
