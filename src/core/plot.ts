// Charts of several series (decision 0039), pure: series of values over the same labels, drawn as lines, bars side by
// side, bars stacked, or points scattered by two of their values; a scale linear or logarithmic with round ticks; a
// stretch of the labels zoomed to; the mark nearest the pointer for a tip; series in panels by their unit. Each series
// takes a colour of eight a look gives and a shape, so two series differ by more than colour. Drawn as SVG by
// `src/preact/plot.tsx`.

export type PlotKind = 'area' | 'line' | 'bars' | 'stacked' | 'scatter';
export type Shape = 'circle' | 'square' | 'triangle' | 'diamond';
export const SHAPES: readonly Shape[] = ['circle', 'square', 'triangle', 'diamond'];

export interface Series {
  name: string;
  /** A value for each label; null where there is none (a gap). */
  values: readonly (number | null)[];
  /** What its values are counted in ("ms", "cars"): series of different units go in panels of their own. */
  unit?: string;
  /** In a chart of bars, drawn as a dot over each label instead of a bar beside the others (gap 66). */
  draw?: 'dot';
}

/** A point scattered by two values. */
export interface Point {
  x: number;
  y: number;
  series: number;
  label?: string;
}

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Axis {
  min: number;
  max: number;
  log: boolean;
  ticks: number[];
  /** Where a value is, from 0 (the min) to 1 (the max). */
  at(value: number): number;
}

/** A round number near `value`: 1, 2 or 5 times a power of ten, at or above it (`up`) or at or below it. */
export function round(value: number, up = true): number {
  if (value === 0) return 0;
  const sign = Math.sign(value);
  const size = Math.abs(value);
  const power = 10 ** Math.floor(Math.log10(size));
  const steps = [1, 2, 5, 10];
  const pick = (sign > 0) === up ? steps.find((one) => one * power >= size - 1e-12)! : [...steps].reverse().find((one) => one * power <= size + 1e-12) ?? 1;
  return sign * pick * power;
}

/** An axis over `values`: from 0 (or below, for negatives) to a round top, or, logarithmic, between powers of ten. */
export function axisOf(values: readonly number[], log = false, ticks = 5): Axis {
  const finite = values.filter((one) => Number.isFinite(one) && (!log || one > 0));
  if (log) {
    const low = finite.length ? 10 ** Math.floor(Math.log10(Math.min(...finite))) : 1;
    const high = finite.length ? 10 ** Math.ceil(Math.log10(Math.max(...finite))) : 10;
    const top = high > low ? high : low * 10;
    const powers: number[] = [];
    for (let p = low; p <= top * 1.0001; p *= 10) powers.push(p);
    return { min: low, max: top, log: true, ticks: powers, at: (value) => (value > 0 ? (Math.log10(value) - Math.log10(low)) / (Math.log10(top) - Math.log10(low)) : 0) };
  }
  const most = Math.max(0, ...finite);
  const least = Math.min(0, ...finite);
  const max = most > 0 ? round(most) : least < 0 ? 0 : 1;
  const min = least < 0 ? -round(-least) : 0;
  // Round steps at or below an even share, so there are about as many ticks as asked and the top is one of them.
  const step = round((max - min) / (ticks - 1), false) || 1;
  const top = Math.ceil(max / step - 1e-9) * step;
  const marks: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= top + step * 1e-9; v += step) marks.push(Number(v.toPrecision(12)));
  return { min, max: top, log: false, ticks: marks, at: (value) => (value - min) / (top - min || 1) };
}

/** The axis with as many ticks as stand clear of one another up `height` px, each written `line` px tall: five or so where there is room. */
export function axisIn(values: readonly number[], log: boolean, height: number, line: number): Axis {
  for (let ticks = 5; ticks > 2; ticks -= 1) {
    const axis = axisOf(values, log, ticks);
    if (log || height / Math.max(1, axis.ticks.length - 1) >= line) return axis;
  }
  return axisOf(values, log, 2);
}

/** The sums a stack reaches at each label: what stacked bars are scaled to. */
export function stackTops(series: readonly Series[], count: number): number[] {
  return Array.from({ length: count }, (_, i) => series.reduce((sum, one) => sum + Math.max(0, one.values[i] ?? 0), 0));
}

export interface Bar {
  series: number;
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value: number;
}

/** Bars for each label: side by side, a series each, or stacked one on another (positive values). */
export function barsOf(series: readonly Series[], from: number, to: number, axis: Axis, area: Area, stacked: boolean, gap = 0.2): Bar[] {
  const count = Math.max(1, to - from);
  const slot = area.width / count;
  const inner = slot * (1 - gap);
  const out: Bar[] = [];
  const yOf = (value: number) => area.top + (1 - axis.at(value)) * area.height;
  for (let i = from; i < to; i += 1) {
    const left = area.left + (i - from) * slot + (slot - inner) / 2;
    let base = 0;
    series.forEach((one, s) => {
      const value = one.values[i];
      if (value === null || value === undefined || !Number.isFinite(value)) return;
      if (stacked) {
        const v = Math.max(0, value);
        const y0 = yOf(base);
        const y1 = yOf(base + v);
        out.push({ series: s, index: i, x: left, y: y1, width: inner, height: Math.max(0, y0 - y1), value });
        base += v;
      } else {
        const width = inner / series.length;
        const zero = yOf(Math.max(axis.min, 0));
        const y = yOf(value);
        out.push({ series: s, index: i, x: left + s * width, y: Math.min(y, zero), width: Math.max(1, width - 1), height: Math.abs(zero - y), value });
      }
    });
  }
  return out;
}

/** A line's path over labels `from` to `to`, a gap where a value is missing. */
export function pathOf(values: readonly (number | null)[], from: number, to: number, axis: Axis, area: Area, positions: number[] | null = null): string {
  const count = Math.max(1, to - from - 1);
  let path = '';
  let joined = false;
  for (let i = from; i < to; i += 1) {
    const value = values[i];
    if (value === null || value === undefined || !Number.isFinite(value) || (axis.log && value <= 0)) {
      joined = false;
      continue;
    }
    const x = area.left + (positions?.[i] ?? ((i - from) / count)) * area.width;
    const y = area.top + (1 - axis.at(value)) * area.height;
    path += `${joined ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    joined = true;
  }
  return path;
}

/** Where label `i` is across a line chart of labels `from` to `to`. */
export function xOfLabel(i: number, from: number, to: number, area: Area): number {
  return area.left + ((i - from) / Math.max(1, to - from - 1)) * area.width;
}

/** The labels a drag across a chart from `a` to `b` (pixels) covers: the stretch to zoom to, at least two labels. */
export function rangeOf(a: number, b: number, from: number, to: number, area: Area): { from: number; to: number } | null {
  const [left, right] = a <= b ? [a, b] : [b, a];
  if (right - left < 6) return null;
  const count = to - from;
  const at = (px: number) => from + Math.round(((Math.min(area.left + area.width, Math.max(area.left, px)) - area.left) / area.width) * (count - 1));
  const start = at(left);
  const end = at(right) + 1;
  return end - start >= 2 ? { from: start, to: end } : null;
}

/** The mark nearest a point (pixels), within `reach`: its place in `marks`, or null. */
export function nearestMark(marks: readonly { x: number; y: number }[], px: number, py: number, reach = 24): number | null {
  let best: number | null = null;
  let far = reach * reach;
  marks.forEach((one, i) => {
    const d = (one.x - px) ** 2 + (one.y - py) ** 2;
    if (d <= far) [best, far] = [i, d];
  });
  return best;
}

/** Series in panels by their unit, in the order units first come; series with none share a panel. */
export function panelsOf(series: readonly Series[]): { unit: string; series: number[] }[] {
  const panels: { unit: string; series: number[] }[] = [];
  series.forEach((one, i) => {
    const unit = one.unit ?? '';
    const panel = panels.find((each) => each.unit === unit);
    if (panel) panel.series.push(i);
    else panels.push({ unit, series: [i] });
  });
  return panels;
}

/** A number as a tick says it: 1.2k, 3.4M, 0.05; whole where it is. */
export function tickSaid(value: number): string {
  const size = Math.abs(value);
  if (size >= 1e9) return `${+(value / 1e9).toFixed(1)}G`;
  if (size >= 1e6) return `${+(value / 1e6).toFixed(1)}M`;
  if (size >= 1e3) return `${+(value / 1e3).toFixed(1)}k`;
  return `${+value.toPrecision(3)}`;
}

/**
 * An axis of three lines, at nothing, half and the top (gap 66, as Mythwright's days chart and trends draw theirs): the
 * top a round number at or over the most, and with `whole`, an even whole number, at least 2, so the line halfway up
 * says a whole number too.
 */
export function halvesAxis(values: readonly number[], whole = false): Axis {
  const most = Math.max(0, ...values.filter((one) => Number.isFinite(one)));
  const top = whole ? Math.max(2, Math.ceil(most / 2) * 2) : most > 0 ? round(most) : 1;
  return { min: 0, max: top, log: false, ticks: [0, top / 2, top], at: (value) => value / top };
}

/** Words cut to a room of so many pixels, at `each` a letter (10 px of the code's type), ending in `…`; whole where they fit. */
export function cutTo(words: string, room: number, each = 6.1): string {
  const most = Math.max(1, Math.floor(room / each));
  return words.length <= most ? words : `${words.slice(0, Math.max(1, most - 1)).trimEnd()}…`;
}

/**
 * Which labels are written under a chart of `count` (gap 69): the first, the middle and the last (`three`, the usual);
 * the first and the last (`ends`); or as many as fit `width` pixels at `each` apart, evenly, the first and last among
 * them (`thinned`).
 */
export function labelsWritten(count: number, how: 'three' | 'ends' | 'thinned', width = 0, each = 72): number[] {
  if (count <= 0) return [];
  if (how === 'ends') return count === 1 ? [0] : [0, count - 1];
  if (how === 'three') return [0, Math.floor((count - 1) / 2), count - 1].filter((one, i, all) => all.indexOf(one) === i);
  const room = Math.max(2, Math.floor(width / each) + 1);
  if (count <= room) return Array.from({ length: count }, (_, i) => i);
  const step = Math.ceil((count - 1) / (room - 1));
  const out: number[] = [];
  for (let i = 0; i < count - 1; i += step) out.push(i);
  // The last always, the one before it let go where they would crowd.
  if (out.length && count - 1 - out.at(-1)! < step / 2) out.pop();
  out.push(count - 1);
  return out;
}
