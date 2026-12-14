// Runs canvas-mix (moonglass-11 and -59, docs/canvas-mix.md): each way on each rung, at each count of frames, its page
// served from this folder on a port of its own, and writes what each phase said to results/<date><label>.json, with a
// table on the standard output.
//
//   node experiments/canvas-mix/run.mjs [--frames 50,100,250] [--ways a,b,c,ck] [--rungs webgpu,webgl2,2d]
//       [--sizes mixed|small] [--dpr 2] [--label -rtx] [--cdp http://127.0.0.1:9222] [--page-host localhost]
//       [--memory '<command>'] [--caps]
//
// `ck` is way c with every picture kept once drawn (`keep=1`), the others' release as they leave the window. Without
// `--cdp` the browser is the one the kit's browser checks use (`src/check/browser.mjs`), headless, WebGPU on
// SwiftShader's Vulkan: in software, comparing the ways with each other and saying nothing of a machine with a GPU.
// With `--cdp` it drives a browser already running with its DevTools port open (a real GPU's), a context of its own a
// run. `--memory` names a command run before and after each run's phases, which prints one line of JSON (the GPU's
// memory as the machine says it); it is given the browser's GPU process id as GPU_PID. Every browser first opens a
// page it throws away, so no measured page is the first to bring up the GPU process (on the first run, way a's
// WebGL2 context was lost 30 ms into the first page as the GPU process fell back).

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, modules } from '../../src/check/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const at = argv.indexOf(`--${name}`);
  return at >= 0 ? argv[at + 1] : fallback;
};
const counts = option('frames', '50').split(',').map(Number);
const ways = option('ways', 'a,b,c').split(',');
const rungs = option('rungs', 'webgpu,webgl2,2d').split(',');
const sizes = option('sizes', 'mixed');
const dpr = Number(option('dpr', '1'));
const label = option('label', '');
const cdp = option('cdp', null);
const pageHost = option('page-host', '127.0.0.1');
const memoryCommand = option('memory', null);
const caps = argv.includes('--caps');

// The page and its script, nothing else; anything else asked for is refused.
const served = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/mix.js': ['mix.js', 'text/javascript'] };
const server = createServer(async (request, response) => {
  const file = served[new URL(request.url, 'http://127.0.0.1').pathname];
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-store' }).end(await readFile(join(here, file[0])));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://${pageHost}:${server.address().port}`;

const timeout = (ms, what) => new Promise((_, refuse) => setTimeout(() => refuse(new Error(`${what} took longer than ${ms / 1000} s`)), ms));
const within = (promise, ms, what) => Promise.race([promise, timeout(ms, what)]);
let gpuPid = null;
const memory = () =>
  memoryCommand
    ? new Promise((done) =>
        execFile('sh', ['-c', memoryCommand], { env: { ...process.env, GPU_PID: String(gpuPid ?? '') }, timeout: 30_000 }, (error, out) => {
          try {
            done(JSON.parse(out.trim().split('\n').at(-1)));
          } catch {
            done({ failed: (error?.message ?? out).split('\n')[0] });
          }
        }),
      )
    : null;

async function open() {
  if (!cdp) return null;
  const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);
  const said = await (await fetch(`${cdp}/json/version`)).json();
  const browser = await chromium.connectOverCDP(said.webSocketDebuggerUrl);
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  gpuPid = processInfo.find((one) => one.type.toLowerCase() === 'gpu')?.id ?? null;
  const gpu = await session.send('SystemInfo.getInfo');
  return { browser, gpu: { devices: gpu.gpu.devices.map((one) => `${one.deviceString} ${one.driverVersion}`), features: gpu.gpu.featureStatus } };
}

/** One page of one way: its phases in order, each said; memory between, where a command says it. */
async function run(browser, way, rung, frames, { warm = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  const said = [];
  page.on('pageerror', (error) => said.push(`error: ${error.message}`));
  page.on('console', (line) => ['error', 'warning'].includes(line.type()) && said.push(`${line.type()}: ${line.text()}`));
  const keep = way === 'ck';
  const record = { way: keep ? 'c' : way, keep, rung, frames, sizes, dpr };
  // How busy the machine driving it was (a figure from Linux; none elsewhere).
  record.load = await readFile('/proc/loadavg', 'utf8').then((text) => Number(text.split(' ')[0]), () => null);
  const phase = (name, arg) => within(page.evaluate(([name, arg]) => window.phases[name](arg), [name, arg]), 300_000, name);
  try {
    if (!warm) record.memory = { before: await memory() };
    const began = Date.now();
    await page.goto(`${address}/?way=${keep ? 'c' : way}&keep=${keep ? 1 : 0}&rung=${rung}&frames=${frames}&sizes=${sizes}`);
    await page.waitForSelector('body[data-ready]', { timeout: 300_000 });
    if ((await page.getAttribute('body', 'data-ready')) !== 'yes') throw new Error(`the page could not open: ${await page.getAttribute('body', 'data-failed')}`);
    record.readyMs = Date.now() - began;
    record.openMs = Number(await page.getAttribute('body', 'data-open-ms'));
    if (!warm && memoryCommand) record.memory.ready = await memory();
    record.interval = await phase('interval');
    record.pan = await phase('pan');
    if (!warm) record.zoomLive = await phase('zoomLive');
    record.gesture = await phase('gesture');
    if (!warm && memoryCommand) record.memory.zoomed = await memory();
    if (!warm) {
      record.animate = {};
      for (const n of [1, 10, 30]) record.animate[n] = await phase('animate', n);
      if (memoryCommand) record.memory.animated = await memory();
      record.tour = await phase('tour');
      if (memoryCommand) record.memory.toured = await memory();
      record.hit = await phase('hit');
      record.export = await phase('export');
    }
    record.state = await phase('state');
    if (record.state.lost || record.state.lostNow) {
      const first = record.state.losses[0];
      record.failed = `${Math.max(record.state.lost, record.state.lostNow)} context(s) lost${first ? `, the first at ${first.at} ms (${first.what}: ${first.why})` : ''}`;
    }
  } catch (error) {
    record.failed = error.message.split('\n')[0];
  }
  record.console = said.slice(0, 10);
  await context.close();
  if (!warm && memoryCommand) record.memory.after = await memory();
  return record;
}

const results = { when: new Date().toISOString(), browser: null, gpu: null, runs: [], caps: [] };
const shared = await open();
for (const rung of rungs) {
  const browser = shared?.browser ?? (await launch({ webgpu: rung === 'webgpu' }));
  results.browser ??= browser.version();
  results.gpu ??= shared?.gpu ?? 'software (SwiftShader), headless';
  const warm = await run(browser, 'c', rung, 8, { warm: true });
  console.log(`warmed ${rung}${warm.failed ? `: ${warm.failed}` : ''}`);
  for (const frames of counts) {
    for (const way of ways) {
      const record = await run(browser, way, rung, frames);
      results.runs.push(record);
      console.log(JSON.stringify(record));
    }
  }
  // Where the cap on contexts bites: contexts made one by one on a page of their own.
  for (const how of caps ? (rung === 'webgpu' ? ['webgpu-each', 'webgpu-shared'] : [rung]) : []) {
    const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
    const page = await context.newPage();
    const cap = { how };
    try {
      await page.goto(`${address}/?way=d&rung=2d&frames=1&sizes=small`);
      await page.waitForSelector('body[data-ready="yes"]', { timeout: 60_000 });
      Object.assign(cap, await within(page.evaluate((how) => window.capProbe(how, 64), how), 180_000, 'capProbe'));
    } catch (error) {
      cap.failed = error.message.split('\n')[0];
    }
    results.caps.push(cap);
    console.log(JSON.stringify(cap));
    await context.close();
  }
  if (!shared) await browser.close();
}
// A browser connected to is left running: whoever started it stops it.
if (shared) await shared.browser.close().catch(() => {});
server.close();

await mkdir(join(here, 'results'), { recursive: true });
const out = join(here, 'results', `${results.when.slice(0, 10)}${label}.json`);
// A run of some ways, rungs or counts takes their places in the day's results, the rest kept.
const before = await readFile(out, 'utf8').then(JSON.parse, () => null);
const same = (a, b) => ['way', 'keep', 'rung', 'frames', 'sizes', 'dpr'].every((key) => a[key] === b[key]);
if (before?.runs) {
  results.runs = [...before.runs.filter((one) => !results.runs.some((now) => same(now, one))), ...results.runs];
  results.caps = [...(before.caps ?? []).filter((one) => !results.caps.some((now) => now.how === one.how)), ...results.caps];
}
await writeFile(out, `${JSON.stringify(results, null, 1)}\n`);

const cell = (value, width) => String(value ?? '—').padStart(width);
// The GPU process's memory at its most during the phases, less before the page opened (the machine's whole where no
// process figure is had).
const gpuGrew = (m) => {
  const key = m?.before?.processMB != null ? 'processMB' : 'nvidiaMB';
  const during = [m?.ready, m?.zoomed, m?.animated, m?.toured].map((one) => one?.[key]).filter((one) => one != null);
  return during.length && m.before?.[key] != null ? +(Math.max(...during) - m.before[key]).toFixed(1) : null;
};
console.log(`\nway rung    frames  open  pan p95 w/gap  zoom live w  move gap  settle w/hitch  anim1/10/30 w p95  peak MB  GPU MB  export  failed`);
for (const run of results.runs) {
  const g = run.gesture;
  const moveGap = g?.legs ? Math.max(...g.legs.map((leg) => leg.moving.gaps?.p95 ?? 0)) : null;
  const anim = run.animate ? [1, 10, 30].map((n) => run.animate[n]?.work?.p95 ?? '—').join('/') : '—';
  const gpuMb = gpuGrew(run.memory);
  console.log(
    `${run.way}${run.keep ? 'k' : ' '}  ${run.rung.padEnd(7)}${cell(run.frames, 6)}${cell(run.openMs, 6)}${cell(run.pan ? `${run.pan.work?.p95}/${run.pan.gaps?.p95}` : null, 15)}${cell(run.zoomLive?.work?.p95, 13)}${cell(moveGap, 10)}${cell(g?.settleWorst ? `${g.settleWorst.work}/${g.settleWorst.hitch}` : null, 16)}${cell(anim, 19)}${cell(run.state?.peakHeldMB, 9)}${cell(gpuMb, 8)}  ${run.export ? (run.export.ok ? 'yes' : 'no') : '—'}  ${run.failed ?? ''}`,
  );
}
console.log(`written to ${out}`);
