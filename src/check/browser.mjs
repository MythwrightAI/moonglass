// Helpers for an app's browser check, in a headless Chromium: launching it on this kind of machine, counting the
// frames a page asks for (so a check holds "a still screen asks for none"), waiting for a viewport's badge, holding
// every command to having keys, and screenshots at given sizes. moon glass's own frame check uses them; an app
// imports them by path.
//
// playwright-core is read from the node_modules the build reads (MOONGLASS_NODE_MODULES, else this repository's own,
// declared in package.json). The browser is the Chromium BROWSER names, or the newest headless shell in
// Playwright's cache; BROWSER_LIBS names directories of shared libraries it needs, colon-separated. Without a GPU,
// Chromium draws WebGL2 in software (SwiftShader) at a fraction of a real machine's rate. It offers WebGPU only with
// `--enable-unsafe-webgpu` and only to a secure page (127.0.0.1 is one); with that flag alone a device opens but is
// destroyed the moment it presents to a canvas ("A valid external Instance reference no longer exists"). With
// SwiftShader's Vulkan, which the headless shell carries, asked for whole (`WEBGPU_FLAGS`), it presents and reads
// back: `launch({ webgpu: true })` passes them. three.js is run without them, and falls back to WebGL2 cleanly;
// `src/gpu` is run both ways (test/effects.mjs).

import { mkdir, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** Where node's modules are read from: this repository's own (moonglass-180), or the folder MOONGLASS_NODE_MODULES names. */
export const modules = process.env.MOONGLASS_NODE_MODULES ?? resolve(here, '../../node_modules');

async function browserPath() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = join(homedir(), '.cache/ms-playwright');
  const shells = (await readdir(cache).catch(() => [])).filter((name) => name.startsWith('chromium_headless_shell')).sort();
  if (!shells.length) throw new Error('No browser found: set BROWSER to a Chromium binary.');
  return join(cache, shells.at(-1), 'chrome-headless-shell-linux64/chrome-headless-shell');
}

/** The flags under which the headless shell offers WebGPU here, on SwiftShader's Vulkan, presenting to a canvas. */
export const WEBGPU_FLAGS = ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'];

/** A headless Chromium, with the libraries BROWSER_LIBS names; `webgpu` offers WebGPU, `args` adds flags, `scrollbars` keeps bars visible. */
export async function launch({ webgpu = false, args = [], server = false, scrollbars = false } = {}) {
  const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);
  const libs = (process.env.BROWSER_LIBS ?? '').split(':').filter(Boolean);
  const env = libs.length ? { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env;
  return chromium[server ? 'launchServer' : 'launch']({ ignoreDefaultArgs: scrollbars ? ['--hide-scrollbars'] : undefined, executablePath: await browserPath(), env, args: [...(webgpu ? WEBGPU_FLAGS : []), ...args] });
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

/**
 * A view opened is given the keyboard in the frame after it is drawn (`openView`'s `focusLater`, decision 0056), which a
 * busy machine may hold back past what a check does next. Waits two frames, by which that frame has passed (frames run
 * what was asked of them in turn), so the keyboard is wherever the view gave it before the check presses, reads or lets
 * go of it; with `letGo`, then lets go of it, so what is measured and shot is the view at rest (moonglass-130).
 */
export async function viewOpened(page, { letGo = false } = {}) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (letGo) await page.evaluate(() => document.activeElement?.blur());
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
