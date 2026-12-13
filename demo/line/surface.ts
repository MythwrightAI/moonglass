// The assembly line's surface: a canvas on the first rung of the ladder that opens, the stations' names in HTML over
// it, and a badge in the corner saying which path and tier it got. It draws in the app's frame scheduler and only
// when a frame was asked for: while the line runs, or once when something it shows changes. It zooms and pans with
// the keys and gestures every surface has (`nav/controller.ts`), and a click picks a car or a station into the
// shared selection.

import { askedPath, PATH_NAMES } from '../../src/canvas/ladder.ts';
import type { MoonGlass, Surface } from '../../src/core/app.ts';
import type { FrameScheduler } from '../../src/core/frames.ts';
import type { View2D } from '../../src/core/navigate.ts';
import { panBy, toContent, toSurface, zoomAbout } from '../../src/core/navigate.ts';
import type { Selection } from '../../src/core/selection.ts';
import { Easing } from '../../src/core/easing.ts';
import { detailOf } from '../../src/core/tiers.ts';
import type { Path, Tier } from '../../src/core/tiers.ts';
import { navigate } from '../../src/nav/controller.ts';
import type { Painter } from './paths.ts';
import { openPainter } from './paths.ts';
import { built, DrawList, drawLine, layoutOf, pickAt, START, STATION_NAMES, stepped } from './scene.ts';
import type { Layout, LineExtras, Stage, StationKind } from './scene.ts';

/** What the line's surface is told, and what it tells back. */
export interface LineView {
  app: MoonGlass;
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

const WHOLE: View2D = { x: 0, y: 0, scale: 1 };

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
    // Never told yet: the first frame drawn says the path at once. Starting from nought, a page that drew its first
    // frame within a quarter second of loading (a quick machine) and then nothing more (paused) never said its path,
    // and the tier asked for in the address was held to what an unknown path allows.
    let told = -Infinity;
    let gone = false;
    let laidFor = '';
    // The view the picture is drawn through: the whole line fitted, until zoomed or panned. Fitting and framing the
    // selection glide there (the kit's easing keeps frames coming until they arrive); a zoom or a pan goes at once.
    const easing = new Easing(frames);
    const glide = { x: easing.value(0, 14, 0.05), y: easing.value(0, 14, 0.05), scale: easing.value(1, 14, 0.0005) };
    let seen: View2D = WHOLE;
    const look = (next: View2D, smooth = false) => {
      seen = next;
      for (const key of ['x', 'y', 'scale'] as const) {
        if (smooth) easing.to(glide[key], next[key]);
        else glide[key].set(next[key], true);
      }
      frames.invalidate();
    };
    const drawn = (): View2D => ({ x: glide.x.value, y: glide.y.value, scale: glide.scale.value });
    const layout = (): Layout => layoutOf(size.width, size.height, view.stations().length);
    /** Where a pick is on the picture, in its own pixels, for F. */
    const whereIs = (pick: string): number | null => {
      const at = layout();
      if (pick.startsWith('station:')) return at.stations[view.stations().indexOf(pick.slice(8) as StationKind)] ?? null;
      if (pick.startsWith('car:')) {
        const u = stepped(view.time() + START) - Number(pick.slice(4));
        return u >= -1 && u <= at.slots ? at.left + (u + 0.5) * at.slot : null;
      }
      return null;
    };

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
      const now = drawn();
      const key = `${size.width}x${size.height}:${kinds.join(',')}:${selected}:${now.x},${now.y},${now.scale}`;
      if (key === laidFor) return;
      laidFor = key;
      const at = layout();
      labels.replaceChildren(
        ...kinds.map((kind, j) => {
          const label = document.createElement('div');
          label.className = 'line-label';
          label.dataset.selected = String(selected === `station:${kind}`);
          label.textContent = STATION_NAMES[kind];
          const width = at.slot * now.scale;
          const place = toSurface(now, at.stations[j]! - at.slot / 2, at.belt + at.beltHeight * 0.5 + 14 / now.scale);
          label.style.width = `${Math.floor(width)}px`;
          label.style.transform = `translate(${place.x}px, ${place.y}px)`;
          return label;
        }),
      );
    };

    const draw = (_dt: number, now: number) => {
      if (!painter || !canvas || size.width === 0 || !shown || gone) return;
      const kinds = view.stations();
      const tier = view.tier();
      const stageNow = view.stage();
      fit();
      list.clear(canvas.width / size.width, drawn());
      drawLine(list, view.time(), layout(), kinds, tier, stageNow, { ...view.extras(), selected: view.selection.current });
      painter.draw(list, canvas.width, canvas.height, stageNow.background);
      placeLabels();
      const zoom = Math.abs(seen.scale - 1) < 1e-6 ? '' : ` · zoom ${Math.round(seen.scale * 100)}%`;
      const said = `${PATH_NAMES[painter.path]} · ${tier} · ${Math.round((canvas.width / Math.max(1, size.width * size.ratio)) * 100)}%${zoom}`;
      if (badge.textContent !== said) badge.textContent = said;
      if (now - told > 250) {
        told = now;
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

    // Zoom, pan and frame with the keys and gestures every surface has; a left drag pans the picture.
    const unnavigate = navigate(
      view.app,
      into,
      {
        zoomBy: (factor, at) => look(zoomAbout(seen, factor, at ?? { x: size.width / 2, y: size.height / 2 }, { min: 1, max: 8 })),
        panBy: (dx, dy) => look(panBy(seen, dx, dy)),
        fit: () => look(WHOLE, true),
        // At 100% the line is laid out to the surface, so 100% is the whole line.
        actualSize: () => look(WHOLE, true),
        frameSelection: () => {
          const pick = view.selection.current;
          const x = pick ? whereIs(pick) : null;
          if (x === null) return look(WHOLE, true);
          const k = 2.4;
          look({ x: x - size.width / 2 / k, y: layout().belt - size.height / 2 / k, scale: k }, true);
        },
      },
      { wheel: 'pan', leftPans: true },
    );

    // A click that did not pan picks what is under it.
    let pressedAt = { x: 0, y: 0 };
    const onDown = (event: PointerEvent) => (pressedAt = { x: event.clientX, y: event.clientY });
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > 4) return;
      const box = into.getBoundingClientRect();
      const at = toContent(drawn(), event.clientX - box.left, event.clientY - box.top);
      view.selection.select(pickAt(at.x, at.y, view.time(), layout(), view.stations()), 'line');
    };
    into.addEventListener('pointerdown', onDown);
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
        unnavigate();
        easing.dispose();
        into.removeEventListener('pointerdown', onDown);
        into.removeEventListener('click', onClick);
        painter?.dispose();
        into.replaceChildren();
      },
    };
  };
}
