// A device as a surface in the dock (decision 0008), the semi-opinionated default an app may take or write its own
// beside: a canvas acquired on the ladder, sized at the tier's detail, drawn in the app's frame scheduler and only
// when it was asked to be (`invalidate`, a new size, a new tier, a device acquired), with a badge saying the rung and
// the tier (`WebGPU · full`, the reason as its title). A lost device is told, acquired again on the same canvas once
// it may be, and the app's engine built again on it. Nothing here runs a loop of its own.

import type { Surface } from '../core/app.ts';
import type { FrameScheduler } from '../core/frames.ts';
import { detailOf } from '../core/tiers.ts';
import type { Tier } from '../core/tiers.ts';
import { acquire } from './acquire.ts';
import type { AcquireAsk } from './acquire.ts';
import { lineOf } from './rungs.ts';
import type { Rung } from './rungs.ts';
import type { Device } from './types.ts';
import { keepWhole } from './wholecanvas.ts';

/** What an app builds on a device: drawn in a frame, given the canvas's size in pixels; taken down with the device. */
export interface Engine {
  draw(width: number, height: number, tier: Tier, dt: number): void;
  dispose?(): void;
}

export interface GpuView {
  frames: FrameScheduler;
  /** The tier drawn on the rung the device got: the rung caps it unless the person chose (`tierOf` with the rung). */
  tier(rung: Rung): Tier;
  ask?: AcquireAsk;
  /** Builds the app's engine on a device: once acquired, and again after it was lost. */
  build(device: Device): Engine | Promise<Engine>;
  /** Keeps frames coming while it says so (something moving); a still view draws once and rests. */
  moving?(): boolean;
  /** Told the device once acquired (or `null` with why, where none could be, or while lost). */
  report?(device: Device | null, why: string): void;
  /** The badge in the corner; none where false. */
  badge?: boolean;
  /** The least share of full resolution drawn at, whatever the tier asks (half, as the demo's line keeps). */
  leastDetail?: number;
}

export interface GpuHandle {
  /** Asks for one frame of this surface: something it shows changed. */
  invalidate(): void;
  device(): Device | null;
}

export function gpuSurface(view: GpuView, handle?: (made: GpuHandle | null) => void): (into: HTMLElement) => Surface {
  return (into) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'mg-gpu-canvas';
    const badge = document.createElement('div');
    badge.className = 'mg-gpu-badge';
    badge.textContent = 'opening graphics…';
    into.append(canvas);
    if (view.badge !== false) into.append(badge);

    const { frames } = view;
    let device: Device | null = null;
    let engine: Engine | null = null;
    let size = { width: 0, height: 0, ratio: 1 };
    let shown = true;
    let gone = false;
    let dirty = true;
    let drawnTier: Tier | null = null;
    const invalidate = () => {
      dirty = true;
      frames.invalidate();
    };

    const open = async (): Promise<void> => {
      try {
        const got = await acquire(canvas, view.ask);
        if (gone) return got.dispose();
        device = got;
        // Set or taken away each time: a lost device may come back on another rung.
        keepWhole(canvas, got.rung === 'webgl2');
        engine = await view.build(got);
        if (gone) return;
        badge.dataset.rung = got.rung;
        badge.title = [got.reason, ...got.cannot].join('\n');
        view.report?.(got, got.reason);
        void got.lost.then(async (lost) => {
          if (gone || device !== got) return;
          engine?.dispose?.();
          engine = null;
          device = null;
          drawnTier = null;
          badge.textContent = 'graphics lost · acquiring again…';
          badge.dataset.rung = 'lost';
          view.report?.(null, lost.why);
          await lost.again;
          got.dispose();
          if (!gone) await open();
        });
        invalidate();
      } catch (error) {
        const why = (error as Error).message;
        badge.textContent = 'No graphics here: this view cannot draw';
        badge.dataset.rung = 'none';
        badge.title = why;
        view.report?.(null, why);
      }
    };

    const fit = (tier: Tier) => {
      if (!device || !size.width) return;
      const scale = size.ratio * Math.max(view.leastDetail ?? 0.5, detailOf(tier));
      device.size(Math.max(1, Math.round(size.width * scale)), Math.max(1, Math.round(size.height * scale)));
    };

    const unhear = frames.onFrame((dt) => {
      if (!shown || !device || !engine || gone) return;
      const tier = view.tier(device.rung);
      if (tier !== drawnTier) {
        drawnTier = tier;
        fit(tier);
        badge.textContent = lineOf(device.rung, tier);
        dirty = true;
      }
      if (!dirty && !view.moving?.()) return;
      dirty = false;
      engine.draw(device.canvas.width, device.canvas.height, tier, dt);
    });
    const unkeep = view.moving ? frames.keepGoing(() => shown && Boolean(view.moving?.())) : () => {};
    handle?.({ invalidate, device: () => device });
    void open();

    return {
      resize(width, height, ratio) {
        size = { width, height, ratio };
        if (drawnTier) fit(drawnTier);
        invalidate();
      },
      shown(now) {
        shown = now;
        if (now) invalidate();
      },
      dispose() {
        gone = true;
        unhear();
        unkeep();
        handle?.(null);
        engine?.dispose?.();
        device?.dispose();
        into.replaceChildren();
      },
    };
  };
}
