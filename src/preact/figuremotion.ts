// One transition per drawing. Keep the last painted samples so a fresh feed can interrupt a glide.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { calmOf } from '../core/presence.ts';
import type { Box } from '../core/charts.ts';
import { scaleOf } from '../core/charts.ts';

export interface FigureMotion {
  app?: MoonGlass;
  glide?: boolean;
  drawIn?: boolean;
  /** A rolling line, one sample per update when it has no labels. */
  follow?: boolean;
}

export function moving(app: MoonGlass): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement.dataset;
  return root.tier !== 'flat' && !calmOf(app.motion, matchMedia('(prefers-reduced-motion: reduce)').matches, root.motion === 'calm');
}

type Row = readonly (number | null)[];
type Rows = readonly Row[];
type Bounds = Map<number, [number, number]>;
interface Drawing {
  rows: Rows;
  positions: number[];
  bounds: Bounds;
}
interface Run {
  target: Rows;
  labels: readonly string[];
  start: Drawing;
  painted: Drawing;
  elapsed: number;
  leaving?: Row;
}
const same = (a: readonly unknown[], b: readonly unknown[]) => a === b || (a.length === b.length && a.every((v, i) => Object.is(v, b[i])));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const place = (i: number, count: number) => i / Math.max(1, count - 1);

export function useFigures(options: FigureMotion, rows: Rows, labels: readonly string[] = []) {
  const { app, glide, follow, drawIn } = options;
  const appeared = useRef(false);
  const state = useRef<Run | null>(null);
  const [, refresh] = useState(0);
  const count = Math.max(labels.length, ...rows.map(row => row.length));
  const last = state.current;
  if (!app || !(glide || follow || drawIn) || !count || rows.reduce((n, row) => n + row.length, 0) >= 100_000 || !moving(app)) {
    state.current = null;
  } else if (!last || !same(labels, last.labels) || rows.length !== last.target.length || rows.some((row, i) => !same(row, last.target[i]!))) {
    const previous = last?.painted;
    const before = previous?.positions.length ?? 0;
    const roll = follow && before === count;
    const byLabel = new Map(last?.labels.map((label, i) => [label, i]));
    const indices = Array.from({ length: count }, (_, i) => {
      if (labels[i] !== undefined && byLabel.size === last?.labels.length && byLabel.size) return byLabel.get(labels[i]!) ?? -1;
      return i + (roll ? 1 : 0);
    });
    const start: Drawing = {
      rows: rows.map((row, s) => row.map((v, i) => {
        const old = previous?.rows[s];
        const j = indices[i]!;
        const value = old?.[j] ?? (follow && (j < 0 || j >= before) ? old?.at(-1) : 0);
        return Number.isFinite(value) ? value! : v;
      })),
      positions: indices.map((j, i) => previous?.positions[j] ?? place(i, count)),
      bounds: previous?.bounds ?? new Map(),
    };
    const animate = previous ? glide || follow : drawIn && !appeared.current;
    const leaving = roll && indices[0] === 1 ? previous?.rows.map(row => row[0] ?? null) : undefined;
    state.current = { target: rows, labels, leaving, painted: start, start, elapsed: animate ? 0 : 1 };
  }
  if (count) appeared.current = true;
  const run = state.current;
  const active = run && run.elapsed < 1 ? run : null;
  useLayoutEffect(() => {
    if (!active || !app) return;
    const frames = app.frames;
    const stop = frames.onFrame(dt => {
      active.elapsed = moving(app) ? Math.min(1, active.elapsed + dt / (follow ? 0.16 : 0.32)) : 1;
      refresh(n => n + 1);
    });
    const rest = frames.keepGoing(() => active.elapsed < 1);
    return () => { stop(); rest(); };
  }, [active, app, follow]);

  const t = active ? 1 - (1 - active.elapsed) ** 2 : 1;
  const values = active ? rows.map((row, s) => row.map((v, i) =>
    v === null ? null : mix(active.start.rows[s]![i] ?? 0, v, t))) : rows;
  const positions = run ? Array.from({ length: count }, (_, i) => mix(run.start.positions[i]!, place(i, count), t)) : [];
  const bounds: Bounds = new Map();
  if (run) run.painted = { rows: values, positions, bounds };
  function range(panel: number, low: number, high: number): [number, number] {
    const old = active?.start.bounds.get(panel);
    const next: [number, number] = old ? [mix(old[0], low, t), mix(old[1], high, t)] : [low, high];
    bounds.set(panel, next);
    return next;
  }
  // As the oldest sample leaves a rolling window, keep its segment up to the left edge.
  function line(path: string, series: number, left: number, y: (value: number) => number) {
    const old = active?.leaving?.[series];
    const first = values[series]?.[0];
    if (!Number.isFinite(old) || !Number.isFinite(first) || !path) return path;
    return `M${left},${y(mix(old!, first!, t)).toFixed(1)}L${path.slice(1)}`;
  }
  return { values, range, line, positions: active ? positions : null };
}

export function figureScale(tween: ReturnType<typeof useFigures>, values: readonly number[], count: number, box: Box, headroom = 1.1) {
  const scale = scaleOf(values, count, box, headroom);
  const [floor, top] = tween.range(0, scale.floor, scale.top);
  if (!tween.positions) return scale;
  const { positions } = tween;
  return { floor, top, ticks: [floor, (floor + top) / 2, top],
    x: (i: number) => scale.x((positions[i] ?? place(i, count)) * (count - 1)),
    y: (v: number) => box.top + (1 - (v - floor) / (top - floor || 1)) * (box.height - box.top - box.bottom) };
}

// Close each continuous stretch independently, leaving missing samples empty.
export function areaPath(line: string, base: number): string {
  return line.split('M').slice(1).map(part => {
    const points = part.split('L');
    return `M${part}L${points.at(-1)!.split(',')[0]},${base}L${points[0]!.split(',')[0]},${base}Z`;
  }).join('');
}
