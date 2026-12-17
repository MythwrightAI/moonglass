// Runs canvas-mix (moonglass-11, -59 and -71, docs/canvas-mix.md): each way on each rung, at each count of frames, its
// page served from this folder on a port of its own, and writes what each phase said to results/<date><label>.json, with
// a table on the standard output.
//
//   node experiments/canvas-mix/run.mjs [--frames 50,100,250] [--ways a,b,c,ck,c+lazy+dom] [--rungs webgpu,webgl2,2d]
//       [--sizes mixed|small] [--dpr 2] [--label -rtx] [--cdp http://127.0.0.1:9222] [--page-host localhost]
//       [--memory '<command>'] [--caps] [--trace] [--seen] [--rich] [--fence] [--only phases]
//
// `ck` is way c with every picture kept once drawn (`keep=1`), the others' release as they leave the window. A way may
// carry flags after a `+` (moonglass-71): `lazy`, `dom` (dom=virtual), `previewN`, `levels`, `sliceN`, `budgetN` (a
// settle bounded by N ms, moonglass-137) with `costN` (a slice's fixed cost, ms), and on WebGL2
// `fixed` (with `targetN`, its size), `pool` or `bitmap` (gl=); `c+lazy+dom+preview512` is one way. `--trace` reads Chrome's own trace while each phase of steps
// runs: the frames the display compositor drew and swapped (`Display::DrawAndSwap`), and the compositor's frames dropped
// (`PipelineReporter`), between the page's marks. A gap of requestAnimationFrame's says when the page's own frame began,
// not whether what it drew reached the screen; a swap does. `--seen` hides the page (a tab in front of it, then its
// window minimized) for three seconds and says what came back; `--rich` exports a realistic frame and holds it to a
// screenshot (more.js); `--fence` says what a fence alone costs, on a page of its own (more.js). Without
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
const trace = argv.includes('--trace');
const seenToo = argv.includes('--seen');
const rich = argv.includes('--rich');
const fence = argv.includes('--fence');
const only = option('only', null)?.split(',');

/** A way as asked (`ck`, `c+lazy+dom+preview512`): its letter, kept or not, its flags and its page's address. */
function wayOf(spec) {
  const [head, ...flags] = spec.split('+');
  const keep = head.endsWith('k');
  const letter = keep ? head.slice(0, -1) : head;
  const query = new URLSearchParams({ way: letter, keep: keep ? '1' : '0' });
  for (const flag of flags) {
    if (flag === 'lazy') query.set('lazy', '1');
    else if (flag === 'dom') query.set('dom', 'virtual');
    else if (/^preview\d+$/.test(flag)) query.set('preview', flag.slice(7));
    else if (/^slice\d+$/.test(flag)) query.set('slice', flag.slice(5));
    else if (/^budget\d+$/.test(flag)) query.set('budget', flag.slice(6));
    else if (/^cost\d+$/.test(flag)) query.set('fixed', flag.slice(4));
    else if (flag === 'levels') query.set('levels', '1');
    else if (/^target\d+$/.test(flag)) query.set('target', flag.slice(6));
    else if (['fixed', 'pool', 'bitmap'].includes(flag)) query.set('gl', flag);
    else throw new Error(`The way ${spec} has a flag this does not know: ${flag}.`);
  }
  return { letter, keep, flags: flags.join('+'), query };
}

// What the trace is read for: the display compositor's swaps, the compositor's frames, the page's marks.
const TRACED = ['viz', 'disabled-by-default-devtools.timeline.frame', 'blink.user_timing'];
const KEPT = new Set(['Display::DrawAndSwap', 'PipelineReporter']);
const statOf = (list) => {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return { median: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), most: +sorted.at(-1).toFixed(2) };
};
/**
 * The frames presented between each pair of the page's marks (`mix-steps-*`, `mix-settle-*`): the gaps between the
 * display's swaps, the vsyncs that had none (a gap of two frames is one missed), and the compositor's frames dropped.
 */
function presented(events, interval) {
  const swaps = events.filter((one) => one.name === 'Display::DrawAndSwap').map((one) => one.ts / 1000).sort((a, b) => a - b);
  const reports = events.filter((one) => one.name === 'PipelineReporter' && one.ph === 'b');
  const marks = events.filter((one) => one.cat === 'blink.user_timing' && one.name.startsWith('mix-')).sort((a, b) => a.ts - b.ts);
  const out = {};
  for (const kind of ['steps', 'settle']) {
    const gaps = [];
    let [windows, count, missed, dropped] = [0, 0, 0, 0];
    for (let i = 0; i < marks.length; i += 1) {
      if (marks[i].name !== `mix-${kind}-begin`) continue;
      const end = marks.slice(i + 1).find((one) => one.name === `mix-${kind}-end`);
      if (!end) continue;
      const [from, to] = [marks[i].ts / 1000, end.ts / 1000];
      const inside = swaps.filter((at) => at >= from && at <= to);
      windows += 1;
      count += inside.length;
      for (let j = 1; j < inside.length; j += 1) {
        const gap = inside[j] - inside[j - 1];
        gaps.push(gap);
        missed += Math.max(0, Math.round(gap / interval) - 1);
      }
      dropped += reports.filter((one) => one.ts / 1000 >= from && one.ts / 1000 <= to && one.args?.frame_reporter?.state === 'STATE_DROPPED').length;
    }
    if (windows) out[kind] = { windows, swaps: count, gaps: statOf(gaps), missed, dropped };
  }
  return out;
}

// The page and its script, nothing else; anything else asked for is refused.
const served = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/mix.js': ['mix.js', 'text/javascript'], '/more.js': ['more.js', 'text/javascript'] };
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
async function run(browser, spec, rung, frames, { warm = false } = {}) {
  const way = wayOf(spec);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  const said = [];
  page.on('pageerror', (error) => said.push(`error: ${error.message}`));
  page.on('console', (line) => ['error', 'warning'].includes(line.type()) && said.push(`${line.type()}: ${line.text()}`));
  const record = { way: way.letter, keep: way.keep, flags: way.flags, rung, frames, sizes, dpr };
  // How busy the machine driving it was (a figure from Linux; none elsewhere).
  record.load = await readFile('/proc/loadavg', 'utf8').then((text) => Number(text.split(' ')[0]), () => null);
  const asked = (name, arg) => within(page.evaluate(([name, arg]) => window.phases[name](arg), [name, arg]), 300_000, name);
  // A phase of steps, read from the trace too where --trace asks.
  const phase = async (name, arg) => {
    if (!trace || ['interval', 'hit', 'export', 'state'].includes(name)) return asked(name, arg);
    const session = await context.newCDPSession(page);
    const events = [];
    session.on('Tracing.dataCollected', ({ value }) => events.push(...value.filter((one) => KEPT.has(one.name) || one.cat === 'blink.user_timing')));
    const complete = new Promise((done) => session.once('Tracing.tracingComplete', done));
    await session.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: TRACED } });
    let said;
    try {
      said = await asked(name, arg);
    } finally {
      await session.send('Tracing.end');
      await complete;
      await session.detach().catch(() => {});
    }
    return { ...said, presented: presented(events, record.interval ?? 1000 / 60) };
  };
  const wanted = (name) => !only || only.includes(name);
  try {
    if (!warm) record.memory = { before: await memory() };
    const began = Date.now();
    way.query.set('rung', rung);
    way.query.set('frames', frames);
    way.query.set('sizes', sizes);
    // WSL hands a port of its own on to Windows a moment after it is listened on: a refusal is asked again.
    for (let tries = 0; ; tries += 1) {
      try {
        await page.goto(`${address}/?${way.query}`);
        break;
      } catch (error) {
        if (tries > 8 || !/ERR_CONNECTION_REFUSED/.test(error.message)) throw error;
        await new Promise((done) => setTimeout(done, 1500));
      }
    }
    await page.waitForSelector('body[data-ready]', { timeout: 300_000 });
    if ((await page.getAttribute('body', 'data-ready')) !== 'yes') throw new Error(`the page could not open: ${await page.getAttribute('body', 'data-failed')}`);
    record.readyMs = Date.now() - began;
    record.openMs = Number(await page.getAttribute('body', 'data-open-ms'));
    if (!warm && memoryCommand) record.memory.ready = await memory();
    record.interval = await phase('interval');
    if (wanted('pan')) record.pan = await phase('pan');
    if (!warm && wanted('zoomLive')) record.zoomLive = await phase('zoomLive');
    if (wanted('gesture')) record.gesture = await phase('gesture');
    if (!warm && memoryCommand) record.memory.zoomed = await memory();
    if (!warm) {
      if (wanted('animate')) {
        record.animate = {};
        for (const n of [1, 10, 30]) record.animate[n] = await phase('animate', n);
        if (memoryCommand) record.memory.animated = await memory();
      }
      if (wanted('tour')) {
        record.tour = await phase('tour');
        if (memoryCommand) record.memory.toured = await memory();
      }
      if (wanted('hit')) record.hit = await phase('hit');
      if (wanted('export')) record.export = await phase('export');
      if (rich) record.rich = await richPhase(page, asked);
      if (seenToo) record.seen = await seenPhase(browser, context, page, asked);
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

/** The realistic export: the frame made rich, a screenshot of it, both exports held to it (more.js). */
async function richPhase(page, asked) {
  try {
    const box = await asked('richPrepare');
    const png = (await page.screenshot({ clip: { x: box.x, y: box.y, width: box.width, height: box.height } })).toString('base64');
    return await asked('richExport', png);
  } catch (error) {
    return { failed: error.message.split('\n')[0] };
  }
}

/**
 * The page hidden for three seconds and shown again, twice: a tab opened in front of it and closed, then its window
 * minimized and restored. What came back: whether it was hidden, contexts lost, the first frame after, whether the
 * pictures in sight still show (a screenshot read at a point of each) and how long drawing them all again takes.
 */
async function seenPhase(browser, context, page, asked) {
  const out = {};
  const shot = async (at) => asked('pixels', { png: (await page.screenshot()).toString('base64'), at });
  for (const how of ['tab', 'minimized']) {
    try {
      await asked('seenArm');
      let restore;
      const session = await browser.newBrowserCDPSession();
      const { targetInfo } = await (await context.newCDPSession(page)).send('Target.getTargetInfo');
      if (how === 'tab') {
        // A tab of the same window, in front of the page's.
        const { targetId } = await session.send('Target.createTarget', { url: 'about:blank', browserContextId: targetInfo.browserContextId, newWindow: false });
        await session.send('Target.activateTarget', { targetId });
        restore = async () => (await session.send('Target.closeTarget', { targetId }), await page.bringToFront());
      } else {
        const { windowId } = await session.send('Browser.getWindowForTarget', { targetId: targetInfo.targetId });
        await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
        restore = async () => (await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }), await page.bringToFront());
      }
      await new Promise((done) => setTimeout(done, 3000));
      const hiddenNow = await page.evaluate(() => document.visibilityState);
      await restore();
      await page.waitForFunction(() => document.visibilityState === 'visible', null, { timeout: 30_000 });
      const back = await asked('seenBack');
      const kept = await shot(back.points);
      const redraw = await asked('seenRedraw');
      const after = await shot(back.points);
      delete back.points;
      out[how] = { hiddenNow, ...back, kept, redraw, afterRedraw: after };
    } catch (error) {
      out[how] = { failed: error.message.split('\n')[0] };
    }
  }
  return out;
}

const results = { when: new Date().toISOString(), browser: null, gpu: null, runs: [], caps: [], fence: null };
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
  if (fence && !results.fence) {
    const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
    const page = await context.newPage();
    try {
      await page.goto(`${address}/?way=d&rung=2d&frames=1&sizes=small`);
      await page.waitForSelector('body[data-ready="yes"]', { timeout: 60_000 });
      results.fence = await within(page.evaluate(() => window.fenceProbe()), 180_000, 'fenceProbe');
    } catch (error) {
      results.fence = { failed: error.message.split('\n')[0] };
    }
    console.log(JSON.stringify({ fence: results.fence }));
    await context.close();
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
const same = (a, b) => ['way', 'keep', 'rung', 'frames', 'sizes', 'dpr'].every((key) => a[key] === b[key]) && (a.flags ?? '') === (b.flags ?? '');
if (before?.runs) {
  results.runs = [...before.runs.filter((one) => !results.runs.some((now) => same(now, one))), ...results.runs];
  results.caps = [...(before.caps ?? []).filter((one) => !results.caps.some((now) => now.how === one.how)), ...results.caps];
  results.fence ??= before.fence ?? null;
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
console.log(`\nway rung    frames  open  pan p95 w/gap  zoom live w  move gap  settle w/hitch  anim1/10/30 w p95  peak MB  GPU MB  export  missed  settle missed  failed`);
for (const run of results.runs) {
  const g = run.gesture;
  const moveGap = g?.legs ? Math.max(...g.legs.map((leg) => leg.moving.gaps?.p95 ?? 0)) : null;
  const anim = run.animate ? [1, 10, 30].map((n) => run.animate[n]?.work?.p95 ?? '—').join('/') : '—';
  const gpuMb = gpuGrew(run.memory);
  // Vsyncs with no swap over every phase of steps, where the trace was read.
  const missed = [run.pan, run.zoomLive, run.gesture, ...Object.values(run.animate ?? {}), run.tour].reduce((sum, one) => sum + (one?.presented?.steps?.missed ?? 0), 0);
  // And over every settle apart (moonglass-137): a settle in one frame, as the WebGL2 rung is recommended, shows its
  // misses here, not among the steps'.
  const settleMissed = g?.presented?.settle?.missed ?? null;
  console.log(
    `${run.way}${run.keep ? 'k' : ' '}${run.flags ? `+${run.flags}` : ''}  ${run.rung.padEnd(7)}${cell(run.frames, 6)}${cell(run.openMs, 6)}${cell(run.pan ? `${run.pan.work?.p95}/${run.pan.gaps?.p95}` : null, 15)}${cell(run.zoomLive?.work?.p95, 13)}${cell(moveGap, 10)}${cell(g?.settleWorst ? `${g.settleWorst.work}/${g.settleWorst.hitch}` : null, 16)}${cell(anim, 19)}${cell(run.state?.peakHeldMB, 9)}${cell(gpuMb, 8)}  ${run.export ? (run.export.ok ? 'yes' : 'no') : '—'}  ${cell(trace ? missed : null, 6)}  ${cell(trace ? settleMissed : null, 13)}  ${run.failed ?? ''}`,
  );
}
console.log(`written to ${out}`);
