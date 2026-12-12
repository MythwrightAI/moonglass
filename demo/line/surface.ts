// The assembly line's surface: a canvas on the first rung of the ladder that opens, the stations' names in HTML over
// it, and a badge in the corner saying which path and tier it got. It draws only while the line runs and is showing;
// paused, hidden or at speed 0 it asks for no frame at all, and draws once when something it shows changes.

import type { Surface } from '../../src/core/app.ts';
import { FrameCost } from '../../src/core/tiers.ts';
import type { Path, Tier } from '../../src/core/tiers.ts';
import type { Painter } from './paths.ts';
import { openPainter } from './paths.ts';
import { BACKGROUND, built, DrawList, drawLine, layoutOf, STATION_NAMES } from './scene.ts';
import type { StationKind } from './scene.ts';

/** What the line is told, and what it tells back. */
export interface LineModel {
  /** The line's time, kept by the model so a surface mounted again carries on where it was. */
  time(): number;
  advance(by: number): void;
  paused(): boolean;
  speed(): number;
  stations(): readonly StationKind[];
  tier(): Tier;
  /** Hears anything above change. */
  listen(heard: () => void): () => void;
  /** The path the canvas got, the cost of a frame in milliseconds and how many cars were built. */
  report(path: Path, detail: string, frameMs: number, headroom: number, cars: number): void;
}

/** Steps a second at speed 1. */
const RATE = 0.12;

export function lineSurface(model: LineModel): (into: HTMLElement) => Surface {
  return (into) => {
    const stage = document.createElement('div');
    stage.className = 'line-stage';
    const labels = document.createElement('div');
    labels.className = 'line-labels';
    const badge = document.createElement('div');
    badge.className = 'line-badge';
    badge.textContent = 'opening graphics…';
    const hud = document.createElement('div');
    hud.className = 'line-hud';
    hud.innerHTML = '<div class="line-hud-kicker">Assembly · live</div><div class="line-hud-title">Body line</div><div class="line-hud-count"><b>0</b><span>cars built</span></div>';
    const count = hud.querySelector('b')!;
    into.append(stage, labels, hud, badge);

    const list = new DrawList();
    const cost = new FrameCost();
    // The gaps between frames drawn one after another: what the page as a whole costs, glass and glows included,
    // which the line's own time does not show.
    const gaps = new FrameCost();
    let painter: Painter | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let size = { width: 0, height: 0, ratio: 1 };
    let shown = true;
    let frame: number | null = null;
    let last = 0;
    let told = 0;
    let gone = false;
    let laidFor = '';

    const asked = new URLSearchParams(location.search).get('path') as Path | null;
    void openPainter(() => {
      const made = document.createElement('canvas');
      made.className = 'line-canvas';
      stage.append(made);
      return made;
    }, asked).then((opened) => {
      if (gone) return opened.painter.dispose();
      painter = opened.painter;
      canvas = opened.canvas;
      if (opened.missed.length) console.info('moon glass demo: rungs missed on the way down:', opened.missed.join('; '));
      fit();
      wake();
    });

    const running = () => shown && !model.paused() && model.speed() > 0 && painter !== null;

    const fit = () => {
      if (!canvas) return;
      const w = Math.max(1, Math.round(size.width * size.ratio));
      const h = Math.max(1, Math.round(size.height * size.ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const placeLabels = () => {
      const kinds = model.stations();
      const key = `${size.width}x${size.height}:${kinds.join(',')}`;
      if (key === laidFor) return;
      laidFor = key;
      const at = layoutOf(size.width, size.height, kinds.length);
      labels.replaceChildren(
        ...kinds.map((kind, j) => {
          const label = document.createElement('div');
          label.className = 'line-label';
          label.textContent = STATION_NAMES[kind];
          label.style.width = `${Math.floor(at.slot)}px`;
          label.style.transform = `translate(${at.stations[j]! - at.slot / 2}px, ${at.belt + at.beltHeight * 0.5 + 14}px)`;
          return label;
        }),
      );
    };

    const draw = (now: number) => {
      if (!painter || !canvas || size.width === 0) return;
      const began = performance.now();
      const kinds = model.stations();
      const tier = model.tier();
      list.clear(size.ratio);
      drawLine(list, model.time(), layoutOf(size.width, size.height, kinds.length), kinds, tier);
      painter.draw(list, canvas.width, canvas.height, BACKGROUND);
      cost.add(performance.now() - began);
      placeLabels();
      if (now - told > 250) {
        told = now;
        badge.textContent = `${{ webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: 'Canvas 2D' }[painter.path]} · ${tier}`;
        badge.title = painter.detail;
        const cars = built(model.time());
        if (count.textContent !== String(cars)) count.textContent = String(cars);
        const missed = gaps.mean() ? Math.max(0, Math.min(1, 2 - gaps.mean() / (1000 / 60))) : 1;
        model.report(painter.path, painter.detail, cost.mean(), Math.min(cost.headroom(), missed), cars);
      }
    };

    const tick = (now: number) => {
      frame = null;
      if (last) gaps.add(now - last);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      model.advance(dt * model.speed() * RATE);
      draw(now);
      // A change heard while drawing may have asked for a frame already.
      if (running() && frame === null) frame = requestAnimationFrame(tick);
      else last = 0;
    };

    /** Asks for a frame: the next of a running line, or one to show a change on a still one. */
    const wake = () => {
      if (frame === null && !gone) frame = requestAnimationFrame(tick);
    };
    const unlisten = model.listen(wake);

    return {
      resize(width, height, ratio) {
        size = { width, height, ratio };
        fit();
        wake();
      },
      shown(now) {
        shown = now;
        if (now) wake();
      },
      dispose() {
        gone = true;
        unlisten();
        if (frame !== null) cancelAnimationFrame(frame);
        painter?.dispose();
        into.replaceChildren();
      },
    };
  };
}
