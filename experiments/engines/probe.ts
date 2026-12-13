// The page side of the engines experiment (docs/engines.md): put into every page the experiment serves, before the
// page's own script, it does nothing unless the address names a run (`eng_run`) and a scenario (`eng_scn`). Then it
// times the page's first paint and the moment it can be used, measures the gaps between frames while a scene runs or
// an editor plays, pans or zooms, reads which rung the graphics ladder took, tries what the engine offers, runs the
// effects' pixel table, and tells the experiment's server each in turn (POST /__engines/report). Where the launcher
// must do something before the page goes on (read the process tree's memory), the page waits for its word
// (GET /__engines/go).
//
// Bundled by run.py with the esbuild moon glass borrows; the pixel table is the kit's own (examples/effects/expect.ts).

import { EXPECTATIONS } from '../../examples/effects/expect.ts';

type Loose = any;
const w = window as Loose;
const address = new URLSearchParams(location.search);
const run = address.get('eng_run');
const scenario = address.get('eng_scn') ?? '';
/** The epoch of the page's time origin, read once: every time the page says is `origin + performance.now()`. */
const origin = Date.now() - performance.now();
const errors: string[] = [];
const paints: Record<string, number> = {};
let firstFrame: number | null = null;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const frame = () => new Promise<number>((done) => requestAnimationFrame(done));

function post(phase: string, data: Record<string, unknown> = {}): Promise<unknown> {
  const body = JSON.stringify({ run, scenario, phase, epoch: origin + performance.now(), now: performance.now(), origin, errors: errors.slice(0, 40), ...data });
  return fetch('/__engines/report', { method: 'POST', body, keepalive: body.length < 60000 }).catch(() => null);
}

/** Waits for the launcher's word that `step` may go on (it has read the memory), at most `most` ms. */
async function go(step: string, most = 30000): Promise<boolean> {
  const until = performance.now() + most;
  while (performance.now() < until) {
    const said = await fetch(`/__engines/go?run=${run}&step=${step}`).then((r) => r.text()).catch(() => '');
    if (said === 'go') return true;
    await wait(100);
  }
  return false;
}

async function until(test: () => boolean, most = 30000): Promise<boolean> {
  const end = performance.now() + most;
  while (performance.now() < end) {
    try {
      if (test()) return true;
    } catch {
      // not there yet
    }
    await wait(20);
  }
  return false;
}

const quantile = (sorted: number[], q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))]! : null);
const round = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);

/** The gaps between frames over `ms`, as the page's own frame loop sees them, with `each` run every frame. */
async function gaps(ms: number, each?: (t: number) => void): Promise<Record<string, unknown>> {
  const times: number[] = [];
  const end = performance.now() + ms;
  let hidden = 0;
  while (performance.now() < end) {
    const t = await frame();
    times.push(t);
    if (document.visibilityState !== 'visible') hidden += 1;
    each?.(t);
  }
  const between = times.slice(1).map((t, i) => t - times[i]!).sort((a, b) => a - b);
  return {
    frames: times.length,
    seconds: round((times.at(-1)! - times[0]!) / 1000),
    fps: round((times.length - 1) / ((times.at(-1)! - times[0]!) / 1000)),
    median: round(quantile(between, 0.5)),
    p95: round(quantile(between, 0.95)),
    p99: round(quantile(between, 0.99)),
    worst: round(between.at(-1) ?? null),
    over33: between.filter((g) => g > 33.4).length,
    hiddenFrames: hidden,
  };
}

/** The one moment both the paint timing and a frame can say: the first paint the engine reports, or the first frame. */
function painted() {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  return {
    firstPaint: round(paints['first-paint'] ?? null),
    firstContentfulPaint: round(paints['first-contentful-paint'] ?? null),
    firstFrame: round(firstFrame),
    responseEnd: round(nav?.responseEnd ?? null),
    domContentLoaded: round(nav?.domContentLoadedEventEnd ?? null),
    load: round(nav?.loadEventEnd ?? null),
    resources: resources.length,
    lastResourceEnd: round(resources.reduce((most, r) => Math.max(most, r.responseEnd), 0)),
    viewport: { width: innerWidth, height: innerHeight, ratio: devicePixelRatio },
    focused: document.hasFocus(),
    visibility: document.visibilityState,
    agent: navigator.userAgent,
  };
}

/** What the engine offers that moon glass uses or might: each a yes or no, or what it said. */
async function offered(): Promise<Record<string, unknown>> {
  const css = (p: string, v: string) => (typeof CSS !== 'undefined' && CSS.supports(p, v)) || false;
  const found: Record<string, unknown> = {
    'css backdrop-filter': css('backdrop-filter', 'blur(2px)'),
    'css -webkit-backdrop-filter only': !css('backdrop-filter', 'blur(2px)') && css('-webkit-backdrop-filter', 'blur(2px)'),
    'css :has()': typeof CSS !== 'undefined' && CSS.supports('selector(:has(a))'),
    'css color-mix()': css('color', 'color-mix(in srgb, red 50%, blue)'),
    'css oklch()': css('color', 'oklch(70% 0.1 200)'),
    'css container queries': css('container-type', 'inline-size'),
    'css @property': typeof (CSS as Loose)?.registerProperty === 'function',
    'css anchor positioning': css('anchor-name', '--a'),
    'css text-wrap balance': css('text-wrap', 'balance'),
    'css field-sizing': css('field-sizing', 'content'),
    'css nesting': (() => {
      const style = document.createElement('style');
      style.textContent = '.eng-x{&.eng-y{color:red}}';
      document.head.append(style);
      const ok = (style.sheet?.cssRules[0] as Loose)?.cssRules?.length === 1;
      style.remove();
      return ok;
    })(),
    'view transitions': typeof (document as Loose).startViewTransition === 'function',
    popover: 'popover' in HTMLElement.prototype,
    'dialog element': typeof HTMLDialogElement === 'function',
    requestIdleCallback: typeof w.requestIdleCallback === 'function',
    'scheduler.postTask': typeof w.scheduler?.postTask === 'function',
    OffscreenCanvas: typeof w.OffscreenCanvas === 'function',
    'OffscreenCanvas webgl2': (() => {
      try {
        return Boolean(new w.OffscreenCanvas(4, 4).getContext('webgl2'));
      } catch {
        return false;
      }
    })(),
    'File System Access pickers': typeof w.showOpenFilePicker === 'function',
    'WebCodecs VideoDecoder': typeof w.VideoDecoder === 'function',
    CompressionStream: typeof w.CompressionStream === 'function',
    'Intl.Segmenter': typeof (Intl as Loose).Segmenter === 'function',
    'pointer getCoalescedEvents': typeof (PointerEvent.prototype as Loose).getCoalescedEvents === 'function',
    'EyeDropper': typeof w.EyeDropper === 'function',
    'crossOriginIsolated': w.crossOriginIsolated === true,
    'clipboard API': typeof navigator.clipboard?.writeText === 'function',
    'long task timing': PerformanceObserver.supportedEntryTypes?.includes('longtask') ?? false,
    'paint timing': PerformanceObserver.supportedEntryTypes?.includes('paint') ?? false,
    'largest contentful paint': PerformanceObserver.supportedEntryTypes?.includes('largest-contentful-paint') ?? false,
    'performance.memory': Boolean((performance as Loose).memory),
  };
  found['module worker'] = await new Promise((done) => {
    try {
      const url = URL.createObjectURL(new Blob(['postMessage(1)'], { type: 'text/javascript' }));
      const worker = new Worker(url, { type: 'module' });
      const timer = setTimeout(() => (worker.terminate(), done(false)), 2000);
      worker.onmessage = () => (clearTimeout(timer), worker.terminate(), done(true));
      worker.onerror = () => (clearTimeout(timer), worker.terminate(), done(false));
    } catch {
      done(false);
    }
  });
  try {
    localStorage.setItem('eng-probe', '1');
    found.localStorage = localStorage.getItem('eng-probe') === '1';
  } catch {
    found.localStorage = false;
  }
  found.indexedDB = await new Promise((done) => {
    try {
      const open = indexedDB.open('eng-probe');
      open.onsuccess = () => (open.result.close(), done(true));
      open.onerror = () => done(false);
      setTimeout(() => done(false), 2000);
    } catch {
      done(false);
    }
  });
  return found;
}

/** What the engine says of its graphics: WebGPU's adapter, WebGL2's renderer. */
async function graphics(): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = { navigatorGpu: Boolean(w.navigator.gpu) };
  if (w.navigator.gpu) {
    try {
      const adapter = await Promise.race([w.navigator.gpu.requestAdapter(), wait(5000).then(() => 'timed out')]);
      if (adapter === 'timed out') out.adapter = 'timed out';
      else if (!adapter) out.adapter = null;
      else {
        const info = adapter.info ?? (await adapter.requestAdapterInfo?.());
        out.adapter = { vendor: info?.vendor, architecture: info?.architecture, description: info?.description, fallback: adapter.isFallbackAdapter ?? info?.isFallbackAdapter ?? null };
      }
    } catch (err) {
      out.adapter = `threw: ${(err as Error).message}`;
    }
  }
  try {
    const gl = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null;
    if (gl) {
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      out.webgl2 = { renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } else out.webgl2 = null;
  } catch (err) {
    out.webgl2 = `threw: ${(err as Error).message}`;
  }
  return out;
}

const textOf = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? null;
const badgeSays = (selector: string) => /WebGPU|WebGL2|Canvas 2D|cannot draw/.test(textOf(selector) ?? '');

function key(name: string, extra: KeyboardEventInit = {}) {
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name === ' ' ? 'Space' : undefined, bubbles: true, cancelable: true, ...extra }));
  target.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, ...extra }));
}

/** The demo: at rest for the memory, then the smoke, the effects' table and what the engine offers. */
async function demo(forced: string | null) {
  const ready = await until(() => badgeSays('.line-badge'));
  await frame();
  await frame();
  await post('ready', { ready, ...painted(), line: textOf('.line-badge') });
  await wait(5000);
  await post('rest', {});
  await go('rest');
  const smoke: Record<string, unknown> = {};
  const app = w.moonglassDemo?.app;
  smoke['every command has keys'] = app ? app.unreachable().length === 0 : 'no app';
  // The effects tab, then its badge and the pixel table.
  const tab = [...document.querySelectorAll('[role="tab"]')].find((one) => one.textContent?.includes('Effects')) as HTMLElement | undefined;
  tab?.click();
  const effectsUp = await until(() => badgeSays('.mg-gpu-badge'), 20000);
  const effects = w.moonglassDemo?.effects;
  const info = effectsUp ? effects?.info() : null;
  const table: { name: string; ok: boolean; said: string }[] = [];
  if (effectsUp && effects) {
    const source = await effects.source();
    for (const row of EXPECTATIONS) {
      try {
        const out = await effects.render(row.params, row.tier);
        const verdict = row.check(source, out);
        table.push({ name: row.name, ok: verdict.ok, said: verdict.said });
      } catch (err) {
        table.push({ name: row.name, ok: false, said: `threw: ${(err as Error).message}` });
      }
    }
  }
  // The palette by its command and closed by a key as the page hears one.
  app?.run('palette.open');
  smoke['the palette opens'] = await until(() => Boolean(document.querySelector('.mg-palette')), 3000);
  key('Escape');
  smoke['Escape closes the palette'] = await until(() => !document.querySelector('.mg-palette'), 3000);
  // Ctrl+K as the page hears it.
  key('k', { ctrlKey: true });
  smoke['Ctrl+K opens the palette'] = await until(() => Boolean(document.querySelector('.mg-palette')), 3000);
  key('Escape');
  await until(() => !document.querySelector('.mg-palette'), 3000);
  await post('effects', { forced, badge: textOf('.mg-gpu-badge'), info: info ? { rung: info.rung, reason: info.reason, tier: info.tier, cannot: info.cannot } : null, table, smoke });
  if (!forced) await post('offered', { offered: await offered(), graphics: await graphics() });
  await post('done');
}

/** Only what the engine offers and its graphics, for a window that cannot be seen (where nothing draws a frame). */
async function features() {
  await wait(1500);
  await post('offered', { offered: await offered(), graphics: await graphics(), ...painted() });
  await post('done');
}

/** A backdrop scene: its rung, then the frames while it runs, then held for the memory. */
async function backdrop() {
  const stats = () => w.moonglassBubbles?.stats();
  const ready = await until(() => stats() && stats().rung !== 'opening' && stats().drawn > 0);
  await frame();
  await frame();
  await post('ready', { ready, ...painted(), rung: stats()?.rung, reason: stats()?.reason });
  await wait(2000);
  const measured = await gaps(6000);
  const s = stats();
  await post('frames', { gaps: measured, layer: s ? { rung: s.rung, reason: s.reason, tier: s.tier, state: s.state, fps: s.fps, rate: s.rate, cpuMs: round(s.cpuMs), waited: s.waited, things: s.sceneStats?.things } : null });
  await post('hold');
  await go('mem');
  await post('done');
}

/** The video editor playing: the frames while it plays, and whether Space (as the page hears it) plays. */
async function video() {
  const ready = await until(() => Boolean(w.moonglassTemplate && document.querySelector('.tpl') && document.querySelector('[data-timecode]')));
  await frame();
  await frame();
  await post('ready', { ready, ...painted() });
  await wait(1000);
  const app = w.moonglassTemplate.app;
  const before = textOf('[data-timecode]');
  (document.activeElement as HTMLElement | null)?.blur?.();
  key(' ');
  await wait(600);
  const spacePlays = textOf('[data-timecode]') !== before;
  if (!spacePlays) app.run('video.play');
  await wait(1000);
  const from = textOf('[data-timecode]');
  const measured = await gaps(6000);
  const to = textOf('[data-timecode]');
  const cost = app.frames?.cost?.mean?.();
  app.run('video.play');
  await post('frames', { gaps: measured, spacePlays, timecode: { from, to }, appFrameMs: round(cost ?? null) });
  await post('done');
}

/** The image editor panned and zoomed by the wheel, a frame at a time. */
async function image() {
  const ready = await until(() => Boolean(w.moonglassTemplate && document.querySelector('.ic-host') && document.querySelector('[data-zoom]')));
  await frame();
  await frame();
  await post('ready', { ready, ...painted() });
  await wait(1000);
  const host = document.querySelector('.ic-host') as HTMLElement;
  const box = host.getBoundingClientRect();
  const [cx, cy] = [box.left + box.width / 2, box.top + box.height / 2];
  const target = document.elementFromPoint(cx, cy) ?? host;
  const zooms = new Set<string>();
  const start = performance.now();
  const app = w.moonglassTemplate.app;
  const zoomBefore = textOf('[data-zoom]');
  const measured = await gaps(6000, (t) => {
    const phase = Math.floor((t - start) / 750) % 4;
    const [dx, dy, ctrl] = phase === 0 ? [12, 8, false] : phase === 1 ? [0, -30, true] : phase === 2 ? [-12, -8, false] : [0, 30, true];
    target.dispatchEvent(new WheelEvent('wheel', { deltaX: dx, deltaY: dy, deltaMode: 0, ctrlKey: ctrl, clientX: cx, clientY: cy, bubbles: true, cancelable: true }));
    zooms.add(textOf('[data-zoom]') ?? '');
  });
  await post('frames', { gaps: measured, zoomBefore, zoomsSeen: zooms.size, appFrameMs: round(app.frames?.cost?.mean?.() ?? null) });
  await post('done');
}

if (run) {
  addEventListener('error', (event) => errors.push(`error: ${event.message}`));
  addEventListener('unhandledrejection', (event) => errors.push(`rejection: ${String((event as PromiseRejectionEvent).reason?.message ?? (event as PromiseRejectionEvent).reason)}`));
  const said = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(`console: ${args.map(String).join(' ').slice(0, 300)}`);
    said.apply(console, args);
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) paints[entry.name] = entry.startTime;
    }).observe({ type: 'paint', buffered: true });
  } catch {
    // no paint timing in this engine: the first frame stands in
  }
  requestAnimationFrame((t) => (firstFrame = t));
  // A window opened unseen (moonglass-window --probe) asks its page once the page has loaded: an image the server
  // answers late (a frame's page) holds the load, so the page is measured before the window asks and closes.
  const hold = Number(address.get('eng_hold'));
  if (hold > 0) {
    const late = document.createElement('iframe');
    late.src = `/__engines/late?ms=${hold}`;
    late.style.display = 'none';
    document.documentElement.append(late);
  }
  const begin = () => {
    const forced = address.get('gpu');
    const work = scenario === 'features' ? features() : scenario === 'demo' ? demo(forced) : scenario === 'bubbles' || scenario === 'flowers' ? backdrop() : scenario === 'video' ? video() : scenario === 'image' ? image() : Promise.resolve();
    work.catch((err) => post('failed', { why: String(err?.stack ?? err) }));
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', begin);
  else begin();
}
