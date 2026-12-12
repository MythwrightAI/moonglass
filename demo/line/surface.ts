// The assembly line's surface: a canvas on the first rung of the ladder that opens, the stations' names in HTML over
// it, and a badge in the corner saying which path and tier it got. It draws in the app's frame scheduler and only
// when a frame was asked for: while the line runs, or once when something it shows changes. A click picks a car or
// a station into the shared selection.

import { askedPath, PATH_NAMES } from '../../src/canvas/ladder.ts';
import type { Surface } from '../../src/core/app.ts';
import type { FrameScheduler } from '../../src/core/frames.ts';
import type { Selection } from '../../src/core/selection.ts';
import { detailOf } from '../../src/core/tiers.ts';
import type { Path, Tier } from '../../src/core/tiers.ts';
import type { Painter } from './paths.ts';
import { openPainter } from './paths.ts';
import { built, DrawList, drawLine, layoutOf, pickAt, STATION_NAMES } from './scene.ts';
import type { LineExtras, Stage, StationKind } from './scene.ts';

/** What the line's surface is told, and what it tells back. */
export interface LineView {
  frames: FrameScheduler;
  selection: Selection;
  /** The line's time, kept by the model so a surface mounted again carries on where it was. */
  time(): number;
  stations(): readonly StationKind[];
  tier(): Tier;
  stage(): Stage;
  extras(): LineExtras;
  /** Hears anything it shows change, so a frame is asked for. */
  listen(heard: () => void): () => void;
  /** The path the canvas got, the cost of a frame in milliseconds, the headroom and how many cars were built. */
  report(path: Path, detail: string, frameMs: number, headroom: number, cars: number): void;
}

export function lineSurface(view: LineView): (into: HTMLElement) => Surface {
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

    const { frames } = view;
    const list = new DrawList();
    let painter: Painter | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let size = { width: 0, height: 0, ratio: 1 };
    let shown = true;
    let told = 0;
    let gone = false;
    let laidFor = '';

    void openPainter(() => {
      const made = document.createElement('canvas');
      made.className = 'line-canvas';
      stage.append(made);
      return made;
    }, askedPath(location.search)).then((opened) => {
      if (gone) return opened.painter.dispose();
      painter = opened.painter;
      canvas = opened.canvas;
      if (opened.missed.length) console.info('moon glass demo: rungs missed on the way down:', opened.missed.join('; '));
      fit();
      frames.invalidate();
    });

    /** Device pixels per CSS pixel the canvas is drawn at: the screen's, times the detail the tier asks (at least half). */
    const scale = () => size.ratio * Math.max(0.5, detailOf(view.tier()));
    const fit = () => {
      if (!canvas) return;
      const w = Math.max(1, Math.round(size.width * scale()));
      const h = Math.max(1, Math.round(size.height * scale()));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const placeLabels = () => {
      const kinds = view.stations();
      const selected = view.selection.current;
      const key = `${size.width}x${size.height}:${kinds.join(',')}:${selected}`;
      if (key === laidFor) return;
      laidFor = key;
      const at = layoutOf(size.width, size.height, kinds.length);
      labels.replaceChildren(
        ...kinds.map((kind, j) => {
          const label = document.createElement('div');
          label.className = 'line-label';
          label.dataset.selected = String(selected === `station:${kind}`);
          label.textContent = STATION_NAMES[kind];
          label.style.width = `${Math.floor(at.slot)}px`;
          label.style.transform = `translate(${at.stations[j]! - at.slot / 2}px, ${at.belt + at.beltHeight * 0.5 + 14}px)`;
          return label;
        }),
      );
    };

    const draw = (_dt: number, now: number) => {
      if (!painter || !canvas || size.width === 0 || !shown || gone) return;
      const kinds = view.stations();
      const tier = view.tier();
      const look = view.stage();
      fit();
      list.clear(canvas.width / size.width);
      drawLine(list, view.time(), layoutOf(size.width, size.height, kinds.length), kinds, tier, look, { ...view.extras(), selected: view.selection.current });
      painter.draw(list, canvas.width, canvas.height, look.background);
      placeLabels();
      if (now - told > 250) {
        told = now;
        badge.textContent = `${PATH_NAMES[painter.path]} · ${tier} · ${Math.round((canvas.width / Math.max(1, size.width * size.ratio)) * 100)}%`;
        badge.title = painter.detail;
        const cars = built(view.time());
        if (count.textContent !== String(cars)) count.textContent = String(cars);
        // The first frames, drawn while the page is still being laid out, say nothing of what it costs at rest.
        const cost = frames.cost;
        view.report(painter.path, painter.detail, cost.mean(), cost.gapsKept() >= 30 ? cost.headroom() : 1, cars);
      }
    };
    const unhear = frames.onFrame(draw);
    const unlisten = view.listen(frames.invalidate);
    const unselect = view.selection.listen(frames.invalidate);

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const box = into.getBoundingClientRect();
      const kinds = view.stations();
      view.selection.select(pickAt(event.clientX - box.left, event.clientY - box.top, view.time(), layoutOf(size.width, size.height, kinds.length), kinds), 'line');
    };
    into.addEventListener('click', onClick);

    return {
      resize(width, height, ratio) {
        size = { width, height, ratio };
        fit();
        frames.invalidate();
      },
      shown(now) {
        shown = now;
        if (now) frames.invalidate();
      },
      dispose() {
        gone = true;
        unhear();
        unlisten();
        unselect();
        into.removeEventListener('click', onClick);
        painter?.dispose();
        into.replaceChildren();
      },
    };
  };
}
