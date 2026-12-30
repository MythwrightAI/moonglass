// The backdrop layer (decision 0010): one canvas over the whole viewport, behind the page's content, that the pointer
// passes through, with a scene drawn on it. The device comes from the ladder (`acquire`); the scene is stepped and
// drawn in the app's frame scheduler (its own where none is given), never a loop of its own, at no more than the
// pace's frame rate. It reads the page's manners as they change: the tier (`data-tier` on the root, or the app's own),
// calm motion (`data-motion="calm"`, or the system's reduced motion), whether the tab is hidden and whether the window
// has been left for a while. At flat it is off: hidden, drawing nothing and asking for no frame.
//
//   const layer = mountBackdrop({ scene: bubbles({ density: 1 }) });
//   layer.dispose();

import type { Pace } from '../core/backdrop.ts';
import { letGoNow, mayDraw, pixelsOf, paceOf, stateOf, waitOf } from '../core/backdrop.ts';
import type { LayerState, Manners } from '../core/backdrop.ts';
import { FrameScheduler } from '../core/frames.ts';
import type { Tier } from '../core/tiers.ts';
import { TIERS } from '../core/tiers.ts';
import { motionFrom } from '../core/presence.ts';
import { acquire } from '../gpu/acquire.ts';
import type { AcquireAsk } from '../gpu/acquire.ts';
import type { Rung } from '../gpu/rungs.ts';
import { RUNGS } from '../gpu/rungs.ts';
import type { Device } from '../gpu/types.ts';
import { keepWhole } from '../gpu/wholecanvas.ts';
import type { BackdropScene, SceneEngine, SceneSize, SceneStats } from './scene.ts';
import type { HudState } from './hud.ts';
import { mountHud } from './hud.ts';

export interface BackdropAsk {
  scene: BackdropScene;
  /** Where the canvas is put, first: the page's body where none is given. */
  into?: HTMLElement;
  /** The app's frame scheduler (`app.frames`); one of its own where none is given. */
  frames?: FrameScheduler;
  /** The tier drawn; the root's `data-tier` where none is given (`full` where it says none). */
  tier?: () => Tier;
  /** Whether motion is calm; the root's `data-motion="calm"` or the system's reduced motion where none is given. */
  calm?: () => boolean;
  /** The most frames a second, under the tier's own (30 at full, 24 at reduced, 4 when calm). */
  fps?: number;
  /** Milliseconds without the keyboard after which it rests (15 seconds where none is given). */
  restAfterBlur?: number;
  /** What the ladder is asked: `?gpu=` in the address forces a rung, as for every canvas. */
  ask?: AcquireAsk;
  /** Told the device once acquired, or null with why (none could be, or it was lost). */
  report?: (device: Device | null, why: string) => void;
  /** Measures the device's time each frame (a wait on the GPU): for a check, never for a page in use. */
  measure?: boolean;
  /**
   * The inspector (decision 0016): click (or tap) a bubble or petal and a targeting display reads it out until it is
   * dismissed (`click`, the default, or true); `hover` shows it while the pointer is over one; false turns it off. Only
   * ever at full: off on the reduced tier, at flat and with calm motion.
   */
  inspect?: boolean | 'click' | 'hover';
}

/** What the layer says of itself. */
export interface BackdropStats {
  scene: string;
  rung: Rung | 'opening' | 'none';
  reason: string;
  tier: Tier;
  calm: boolean;
  state: LayerState | 'opening';
  /** The frame rate allowed now. */
  fps: number;
  /** Frames drawn since it was mounted. */
  drawn: number;
  /** Frames drawn in the last second. */
  rate: number;
  /**
   * The mean script time of a frame (stepping and handing the device its work), in milliseconds, over the last 60; when
   * measuring, a measured frame's includes any wait the rung makes in script (WebGL2's and the 2D canvas's read).
   */
  cpuMs: number;
  /** The mean device time of a frame when measuring (`measure`), in milliseconds; null when not measured. */
  gpuMs: number | null;
  /** Frames not drawn since it was mounted because the GPU had not finished the last two it was given (`mayDraw`). */
  waited: number;
  /** The frames given to the GPU that it has not finished, as last told (never more than two while it draws). */
  inFlight: number;
  /** Drawn, with nothing in it that moves: no frame is asked for until something changes. */
  still: boolean;
  sceneStats: SceneStats | null;
}

export interface BackdropHandle {
  /** The layer's canvas: a new one where a rung failed and the one below was taken (a canvas takes one kind only). */
  readonly canvas: HTMLCanvasElement;
  /** A new scene, or the same one with new options (kept in place where it can be). */
  scene(next: BackdropScene): void;
  /** Reads the page's manners again (the layer also hears the root's attributes and the system's wish itself). */
  refresh(): void;
  /** The places kept clear moved or changed size (a new slide, a taller question): the scene reads them again now. */
  clearChanged(): void;
  /**
   * The page's content is animating for `ms` (a slide's crossfade): the places are read once it has come to rest, and
   * the bubbles morph round them there, rather than following every frame of the move.
   */
  holdClear(ms: number): void;
  /**
   * The view goes forward for a moment (empty space's, decision 0233; nothing in a scene that has none). Asked for while
   * the tab is hidden, the window left, the tier flat or motion reduced, it is dropped, never played later.
   */
  rush(): void;
  stats(): BackdropStats;
  /** The scene's model, for a check. */
  probe(): unknown;
  /** What the inspector shows now. */
  inspected(): HudState | null;
  dispose(): void;
}

const MEAN_OVER = 60;
const REST_AFTER_BLUR = 15_000;
/** How long a resting layer draws after the places kept clear change: eviction has things out within about a second. */
const CLEARING_MS = 1500;
/** A device lost this soon after it was had is one the system will not keep: the rung below is taken, not it again. */
const LOST_SOON_MS = 2000;
/** What the person does on the page that says they are here, though no `focus` came (a window that tells none). */
const HERE = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/** A device let go once the GPU has finished the frames it was given (`letGoNow`, decision 0051); a WebGL2 context is then
 * lost on purpose, not when the page's garbage is next collected, which would wait the same at a moment nobody chose. */
function letGo(device: Device): void {
  const from = performance.now();
  const go = () => {
    if (!letGoNow(device.inFlight(), performance.now() - from)) {
      setTimeout(go, 16);
      return;
    }
    const canvas = device.canvas;
    device.dispose();
    if (device.rung === 'webgl2') (canvas.getContext('webgl2') as WebGL2RenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
  };
  go();
}

/** The tier the root says, as `applyTier` puts it. */
function rootTier(): Tier {
  const said = document.documentElement.dataset.tier ?? '';
  return (TIERS as readonly string[]).includes(said) ? (said as Tier) : 'full';
}

/** The page's own background, the ground a scene floats over when it says none of its own. */
function pageGround(): string {
  for (const element of [document.body, document.documentElement]) {
    const said = getComputedStyle(element).backgroundColor;
    if (said && !/rgba\(.*,\s*0\)$/.test(said) && said !== 'transparent') return said;
  }
  return 'rgb(11, 13, 18)';
}

/** A canvas for the layer, behind everything and passed through by the pointer. */
function layerCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'mg-backdrop-layer';
  canvas.setAttribute('aria-hidden', 'true');
  // Inline, so it lies behind and lets the pointer through even where the kit's stylesheet is not loaded.
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 'var(--mg-backdrop-z, -1)', display: 'block' });
  return canvas;
}

export function mountBackdrop(ask: BackdropAsk): BackdropHandle {
  let canvas = layerCanvas();
  const into = ask.into ?? document.body;
  into.prepend(canvas);

  const frames = ask.frames ?? new FrameScheduler();
  const calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const tierNow = ask.tier ?? rootTier;
  const calmNow = ask.calm ?? (() => motionFrom(document.documentElement.dataset, Boolean(calmQuery?.matches)).calm);
  const restAfter = ask.restAfterBlur ?? REST_AFTER_BLUR;

  let scene = ask.scene;
  let device: Device | null = null;
  /** Where the ladder is climbed from once a rung failed here: the rung below it, on a canvas of its own. */
  let from: Rung | null = null;
  let engine: SceneEngine | null = null;
  let opening: Promise<void> | null = null;
  let gone = false;
  let reason = '';
  let rungSaid: BackdropStats['rung'] = 'opening';
  let manners: Manners = { tier: tierNow(), calm: calmNow() };
  let pace: Pace = paceOf(manners, ask.fps);
  let blurredAt: number | null = typeof document.hasFocus === 'function' && !document.hasFocus() ? performance.now() : null;
  let size: SceneSize = { width: 0, height: 0, ratio: 1, pixelWidth: 0, pixelHeight: 0 };
  let lastDrawn = 0;
  let pacer: ReturnType<typeof setTimeout> | null = null;
  let restTimer: ReturnType<typeof setTimeout> | null = null;
  let drawn = 0;
  let waited = 0;
  const drawnAt: number[] = [];
  const cpu: number[] = [];
  const gpu: number[] = [];
  let measuring = false;
  // The inspector is made below, after the frame's pacing it hooks into; until then there is none to tell.
  let hudNow: () => ReturnType<typeof mountHud> | null = () => null;

  // A window left rests, but content that changes meanwhile is still kept clear: the layer draws for a moment until
  // what came under the content has gone (0.19.1). A hidden tab draws nothing; it is kept clear as it comes back.
  let clearingUntil = 0;
  const seen = (): LayerState => stateOf({ pace, hidden: document.visibilityState === 'hidden', blurredFor: blurredAt === null ? null : performance.now() - blurredAt, restAfter });
  const state = (): LayerState => {
    const now = seen();
    return now === 'away' && performance.now() < clearingUntil ? 'running' : now;
  };
  /** Resting because the window was left (not hidden, not off): what a change of the places may wake. */
  const resting = () => seen() === 'away';
  let clearingTimer: ReturnType<typeof setTimeout> | null = null;
  const clearWhileAway = (ms: number) => {
    clearingUntil = Math.max(clearingUntil, performance.now() + ms);
    if (clearingTimer !== null) clearTimeout(clearingTimer);
    clearingTimer = setTimeout(() => ((clearingTimer = null), wake()), clearingUntil - performance.now() + 5);
    wake();
  };

  const fit = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    const pixels = pixelsOf(width, height, ratio, pace.detail || 1);
    size = { width, height, ratio: pixels.width / Math.max(1, width), pixelWidth: pixels.width, pixelHeight: pixels.height };
    if (device) device.size(pixels.width, pixels.height);
    engine?.resize(size, pace);
  };

  /**
   * The rung below `failed` is climbed from next, on a new canvas (one that took a kind of context takes no other);
   * whether there is a rung below.
   */
  const stepDown = (failed: Rung): boolean => {
    const below = RUNGS[RUNGS.indexOf(failed) + 1];
    if (!below) return false;
    from = below;
    const fresh = layerCanvas();
    canvas.replaceWith(fresh);
    canvas = fresh;
    return true;
  };

  const open = (): Promise<void> => {
    if (opening) return opening;
    opening = (async () => {
      let got: Device | null = null;
      try {
        got = await acquire(canvas, from ? { ...ask.ask, prefer: from, force: null } : ask.ask);
        if (gone) return got.dispose();
        // Built before it is kept: a device that cannot build the scene is let go, and the rung below tried.
        const built = scene.build(got, { ground: pageGround() });
        const had = got;
        const at = performance.now();
        device = had;
        engine = built;
        reason = had.reason;
        rungSaid = had.rung;
        canvas.dataset.rung = had.rung;
        keepWhole(canvas, had.rung === 'webgl2');
        fit();
        ask.report?.(had, had.reason);
        void had.lost.then(async (lost) => {
          if (gone || device !== had) return;
          engine?.dispose();
          engine = null;
          device = null;
          rungSaid = 'opening';
          reason = lost.why;
          ask.report?.(null, lost.why);
          // Lost at once (as a real GPU may lose one had just after another was let go), the rung below is taken
          // rather than this one asked for again and again; lost later, it is had again once it can be.
          const soon = performance.now() - at < LOST_SOON_MS;
          if (!(soon && stepDown(had.rung))) await lost.again;
          had.dispose();
          opening = null;
          if (!gone) await open();
        });
        wake();
      } catch (error) {
        got?.dispose();
        if (got && !gone && stepDown(got.rung)) {
          opening = null;
          return open();
        }
        reason = (error as Error).message;
        rungSaid = 'none';
        canvas.dataset.rung = 'none';
        ask.report?.(null, reason);
      }
    })();
    return opening;
  };

  // Drawn, and nothing in it moves: no frame is asked for until something changes.
  let settled = false;
  /** Asks for a frame when the next is due, if it draws at all; otherwise asks for none and hides the canvas. */
  const wake = () => {
    if (gone) return;
    settled = false;
    const now = state();
    canvas.dataset.state = now;
    canvas.style.visibility = now === 'off' ? 'hidden' : 'visible';
    if (pacer !== null) clearTimeout(pacer);
    pacer = null;
    if (now !== 'running') {
      // Resting or off: the inspector's display is taken away too (it draws nothing while inactive).
      hudNow()?.frame(performance.now());
      return;
    }
    if (!device) {
      void open();
      return;
    }
    const wait = waitOf(pace.fps, performance.now() - lastDrawn);
    if (wait <= 0) frames.invalidate();
    else pacer = setTimeout(() => ((pacer = null), frames.invalidate()), wait);
  };

  hudNow = () => hud;
  const hud =
    ask.inspect === false
      ? null
      : mountHud({
          after: canvas,
          inspect: (x, y) => engine?.inspect?.(x, y) ?? null,
          track: (id) => engine?.track?.(id) ?? null,
          clear: () => engine?.clearRects?.() ?? [],
          active: () => Boolean(engine?.inspect) && pace.breaks && state() === 'running',
          wake: () => frames.invalidate(),
          mode: ask.inspect === 'hover' ? 'hover' : 'click',
        });

  const unhear = frames.onFrame(() => {
    if (gone || !engine || settled || state() !== 'running') return;
    const now = performance.now();
    if (waitOf(pace.fps, now - lastDrawn) > 0) {
      wake();
      return;
    }
    // The GPU still on the frames before: this one is not given it, and the next frame asks again.
    if (!mayDraw(device?.inFlight() ?? 0)) {
      waited += 1;
      frames.invalidate();
      return;
    }
    // A frame after a rest counts as one frame's time, not the whole rest: nothing jumps on coming back.
    const dt = lastDrawn ? Math.min(0.1, (now - lastDrawn) / 1000) : 1 / pace.fps;
    lastDrawn = now;
    engine.step(dt, pace);
    if (ask.measure && engine.measure && !measuring) {
      // One frame at a time is waited for; the frames between are drawn as ever.
      measuring = true;
      void engine.measure(pace).then((ms) => {
        measuring = false;
        keep(gpu, ms);
      });
    } else engine.draw(pace);
    device?.fence();
    keep(cpu, performance.now() - now);
    hud?.frame(now);
    drawn += 1;
    drawnAt.push(now);
    while (drawnAt.length && now - (drawnAt[0] ?? now) > 1000) drawnAt.shift();
    if (engine.still?.(pace)) settled = true;
    else wake();
  });

  const keep = (into: number[], ms: number) => {
    into.push(ms);
    if (into.length > MEAN_OVER) into.shift();
  };
  const mean = (of: number[]) => (of.length ? of.reduce((a, b) => a + b, 0) / of.length : 0);

  const refresh = () => {
    const next: Manners = { tier: tierNow(), calm: calmNow() };
    const changed = next.tier !== manners.tier || next.calm !== manners.calm;
    manners = next;
    pace = paceOf(manners, ask.fps);
    if (changed) fit();
    wake();
  };

  let resizeAsked = false;
  const onResize = () => {
    if (resizeAsked) return;
    resizeAsked = true;
    requestAnimationFrame(() => {
      resizeAsked = false;
      fit();
      wake();
    });
  };
  const onVisibility = () => {
    lastDrawn = 0;
    wake();
  };
  const onBlur = () => {
    blurredAt = performance.now();
    if (restTimer !== null) clearTimeout(restTimer);
    restTimer = setTimeout(wake, restAfter + 5);
  };
  const onFocus = () => {
    blurredAt = null;
    if (restTimer !== null) clearTimeout(restTimer);
    restTimer = null;
    lastDrawn = 0;
    wake();
  };
  // A press, a key or a scroll on the page says the person is here, as `focus` would: a window that tells no focus
  // (an embedded view, a page that never had it as the layer was put up) does not leave the layer resting for good.
  const onHere = () => {
    if (blurredAt !== null) onFocus();
  };
  for (const one of HERE) window.addEventListener(one, onHere, { capture: true, passive: true });
  // The canvas lets the pointer through, so a scene that follows a mouse is told from the window. It asks for no frame.
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') engine?.point?.(event.clientX / Math.max(1, size.width) - 0.5, event.clientY / Math.max(1, size.height) - 0.5);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  calmQuery?.addEventListener('change', refresh);
  const watcher = typeof MutationObserver === 'function' ? new MutationObserver(refresh) : null;
  watcher?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tier', 'data-motion', 'data-motion-choice'] });
  if (blurredAt !== null) onBlur();

  fit();
  wake();

  return {
    get canvas() {
      return canvas;
    },
    scene(next) {
      if (next === scene) return;
      const was = scene;
      scene = next;
      if (!engine || !device) return;
      if (next.name === was.name && engine.configure?.(next)) {
        wake();
        return;
      }
      engine.dispose();
      engine = next.build(device, { ground: pageGround() });
      fit();
      wake();
    },
    refresh,
    clearChanged() {
      engine?.clearChanged?.();
      if (resting() && (engine?.clearInside?.() ?? true)) clearWhileAway(CLEARING_MS);
      else if (settled && engine?.redrawsCleared) wake();
    },
    holdClear(ms) {
      engine?.holdClear?.(ms);
      if (resting()) clearWhileAway(ms + CLEARING_MS);
      else if (settled && engine?.redrawsCleared) setTimeout(wake, ms);
    },
    rush() {
      // The manners read now, not as last heard: an app may ask in the same instant as it changes them.
      if (seen() === 'running' && tierNow() !== 'flat' && !calmNow()) engine?.rush?.();
    },
    stats() {
      return {
        scene: scene.name,
        rung: rungSaid,
        reason,
        tier: manners.tier,
        calm: manners.calm,
        state: device || state() !== 'running' ? state() : 'opening',
        fps: pace.fps,
        drawn,
        rate: drawnAt.length,
        cpuMs: mean(cpu),
        gpuMs: gpu.length ? mean(gpu) : null,
        waited,
        inFlight: device?.inFlight() ?? 0,
        still: settled,
        sceneStats: engine?.stats() ?? null,
      };
    },
    probe: () => engine?.probe?.() ?? null,
    inspected: () => hud?.state() ?? null,
    dispose() {
      gone = true;
      unhear();
      if (pacer !== null) clearTimeout(pacer);
      if (restTimer !== null) clearTimeout(restTimer);
      if (clearingTimer !== null) clearTimeout(clearingTimer);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      for (const one of HERE) window.removeEventListener(one, onHere, { capture: true });
      calmQuery?.removeEventListener('change', refresh);
      watcher?.disconnect();
      hud?.dispose();
      engine?.dispose();
      if (device) letGo(device);
      canvas.remove();
    },
  };
}
