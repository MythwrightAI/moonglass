// Runs canvas-mix (moonglass-11, docs/canvas-mix.md): each way on each rung in a headless Chromium, its page served
// from this folder on a port of its own on 127.0.0.1 (a secure page, so WebGPU is offered), and writes what each probe
// said to results/<date>.json, with a table on the standard output.
//
//   node experiments/canvas-mix/run.mjs [--frames 50] [--ways a,b,c,d] [--rungs webgpu,webgl2,2d]
//
// The browser is the one the kit's browser checks use (`src/check/browser.mjs`); WebGPU runs on SwiftShader's Vulkan,
// in software, so the figures compare the ways with each other here and say nothing of a machine with a GPU.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../../src/check/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const at = argv.indexOf(`--${name}`);
  return at >= 0 ? argv[at + 1] : fallback;
};
const frames = Number(option('frames', '50'));
const ways = option('ways', 'a,b,c,d').split(',');
const rungs = option('rungs', 'webgpu,webgl2,2d').split(',');

// The page and its script, nothing else; anything else asked for is refused.
const served = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/mix.js': ['mix.js', 'text/javascript'] };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname;
  const file = served[path];
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-store' }).end(await readFile(join(here, file[0])));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://127.0.0.1:${server.address().port}`;

const results = { frames, when: new Date().toISOString(), browser: null, runs: [], caps: [] };
const timeout = (ms, what) => new Promise((_, refuse) => setTimeout(() => refuse(new Error(`${what} took longer than ${ms / 1000} s`)), ms));

for (const rung of rungs) {
  const browser = await launch({ webgpu: rung === 'webgpu' });
  results.browser ??= browser.version();
  for (const way of ways) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (line) => line.type() === 'error' && errors.push(line.text()));
    const run = { way, rung };
    try {
      const began = Date.now();
      await page.goto(`${address}/?way=${way}&rung=${rung}&frames=${frames}`);
      await page.waitForSelector('body[data-ready="yes"]', { timeout: 120_000 });
      run.readyMs = Date.now() - began;
      run.bench = await Promise.race([page.evaluate(() => window.bench()), timeout(180_000, 'bench')]);
      run.hit = await Promise.race([page.evaluate(() => window.hitProbe()), timeout(60_000, 'hit')]);
      run.export = await Promise.race([page.evaluate(() => window.exportProbe()), timeout(60_000, 'export')]);
    } catch (error) {
      run.failed = error.message.split('\n')[0];
    }
    run.errors = errors.slice(0, 5);
    results.runs.push(run);
    console.log(JSON.stringify(run));
    await page.close();
  }
  // Where the cap on contexts bites: contexts made one by one on a page of their own.
  for (const how of rung === 'webgpu' ? ['webgpu-each', 'webgpu-shared'] : [rung]) {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const cap = { how };
    try {
      await page.goto(`${address}/?way=d&rung=2d&frames=1`);
      await page.waitForSelector('body[data-ready="yes"]', { timeout: 60_000 });
      Object.assign(cap, await Promise.race([page.evaluate((how) => window.capProbe(how, 64), how), timeout(180_000, 'capProbe')]));
    } catch (error) {
      cap.failed = error.message.split('\n')[0];
    }
    results.caps.push(cap);
    console.log(JSON.stringify(cap));
    await page.close();
  }
  await browser.close();
}
server.close();

await mkdir(join(here, 'results'), { recursive: true });
const out = join(here, 'results', `${results.when.slice(0, 10)}.json`);
// A run of some ways or rungs takes their places in the day's results, the rest kept.
const before = await readFile(out, 'utf8').then(JSON.parse, () => null);
if (before && before.frames === results.frames) {
  const runs = before.runs.filter((one) => !results.runs.some((now) => now.way === one.way && now.rung === one.rung));
  const caps = before.caps.filter((one) => !results.caps.some((now) => now.how === one.how));
  results.runs = [...runs, ...results.runs];
  results.caps = [...caps, ...results.caps];
}
await writeFile(out, `${JSON.stringify(results, null, 1)}\n`);
console.log(`\nway rung    ready  pan work p95  pan gap p95  zoom work p95  zoom gap p95  lost  hit web/art  export`);
for (const run of results.runs) {
  const b = run.bench;
  const cell = (value, width) => String(value ?? '—').padStart(width);
  console.log(`${run.way}   ${run.rung.padEnd(7)}${cell(run.readyMs, 6)}${cell(b?.pan.work.p95, 14)}${cell(b?.pan.gaps.p95, 13)}${cell(b?.zoom.work.p95, 15)}${cell(b?.zoom.gaps.p95, 14)}${cell(b?.lost, 6)}  ${run.hit ? `${run.hit.web}/${run.hit.art}` : '—'}  ${run.export ? (run.export.ok ? `${run.export.ms} ms` : run.export.why) : run.failed ?? '—'}`);
}
console.log(`written to ${out}`);
