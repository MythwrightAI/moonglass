// A chart's zoom, pure (moonglass-19, decision 0095): the range each axis of a `Plot` is drawn over, zoomed by a box, a
// press of its bar, a level typed or the wheel, panned by a drag, and held to a range an app keeps with its view.
// Measured against Mythwright's charts (`chartzoom.ts`, `chartlevel.ts`): an axis of numbers is zoomed by a factor round
// a share of the way along it, never narrower than a ten-thousandth of all it reaches; an axis of labels by whole
// places, never fewer than two; the zoom said as a percentage, all of it 100%. The points in range as CSV, and the
// colours of a column's values, are here too. Drawn by `src/preact/plot.tsx` and its bar, `src/preact/plotbar.tsx`.

import type { Axis } from './plot.ts';

/** A stretch of an axis: numbers (or times) from `lo` to `hi`; of labels, the places `lo` to `hi`, both drawn. */
export interface Range {
  lo: number;
  hi: number;
}

/** How much a press of zoom in or out changes an axis of numbers: a third in, or half again out. */
export const PRESSED = 1.5;
/** The least share of all an axis reaches that it is zoomed to. */
export const LEAST_SHARE = 1e-4;
/** How far a box is dragged along an axis, in pixels, for that axis to be zoomed: less is a press. */
export const DRAGGED = 8;
/** How many pixels of the wheel over the zoom's box are one press. */
export const LEVEL_NOTCH = 100;

const span = (range: Range) => range.hi - range.lo;
const logged = (range: Range): Range => ({ lo: Math.log10(range.lo), hi: Math.log10(range.hi) });
const unlogged = (range: Range): Range => ({ lo: 10 ** range.lo, hi: 10 ** range.hi });

/** `range` moved to lie within `bounds`, as wide as it was or as `bounds` where it is wider. */
function within(range: Range, bounds: Range): Range {
  const wide = Math.min(span(range), span(bounds));
  const lo = Math.max(bounds.lo, Math.min(bounds.hi - wide, range.lo));
  return { lo, hi: lo + wide };
}

/** Whether a range is as good as all of `bounds`: no zoom. */
const whole = (range: Range, bounds: Range) => range.lo <= bounds.lo + span(bounds) * 1e-9 && range.hi >= bounds.hi - span(bounds) * 1e-9;

/**
 * An axis drawn over `range`, of `bounds` in all, zoomed by `factor` (less than 1 is in) round the value `share` of the
 * way along it, which stays where it is: out as far as `bounds` is no zoom (`null`). On a log scale by powers of ten.
 */
export function zoomedAround(range: Range, bounds: Range, share: number, factor: number, log = false): Range | null {
  if (log && (range.lo <= 0 || bounds.lo <= 0)) return zoomedAround(range, bounds, share, factor);
  const [now, all] = log ? [logged(range), logged(bounds)] : [range, bounds];
  if (!(span(all) > 0) || !(span(now) > 0)) return null;
  const at = now.lo + Math.max(0, Math.min(1, share)) * span(now);
  const wide = Math.max(span(all) * LEAST_SHARE, Math.min(span(all), span(now) * factor));
  const next = within({ lo: at - share * wide, hi: at - share * wide + wide }, all);
  if (whole(next, all)) return null;
  return log ? unlogged(next) : next;
}

/** An axis drawn over `range` panned by `by` (its values; on a log scale, powers of ten), never past `bounds`; `null` where it is not zoomed. */
export function pannedBy(range: Range, bounds: Range, by: number, log = false): Range | null {
  if (log && (range.lo <= 0 || bounds.lo <= 0)) return pannedBy(range, bounds, by);
  const [now, all] = log ? [logged(range), logged(bounds)] : [range, bounds];
  if (whole(now, all)) return null;
  const next = within({ lo: now.lo + by, hi: now.hi + by }, all);
  return log ? unlogged(next) : next;
}

/**
 * The places of an axis of labels, `range` of `count`, zoomed by whole places round `share` of the way along: in by
 * `steps` places (out where less than nothing), never fewer than two, and all of them as no zoom (`null`).
 */
export function placesAround(range: Range, count: number, share: number, steps: number): Range | null {
  const all = range.lo <= 0 && range.hi >= count - 1;
  if (count < 2 || steps === 0) return all ? null : range;
  const places = range.hi - range.lo + 1;
  const wanted = Math.max(2, Math.min(count, places - steps));
  const fromLo = Math.round((places - wanted) * Math.max(0, Math.min(1, share)));
  const lo = Math.max(0, Math.min(count - wanted, range.lo + fromLo));
  const next = { lo, hi: lo + wanted - 1 };
  return next.lo === 0 && next.hi === count - 1 ? null : next;
}

/** The places of an axis of labels panned by `by` whole places, never past either end; `null` where it is all of them. */
export function placesPanned(range: Range, count: number, by: number): Range | null {
  if (range.lo <= 0 && range.hi >= count - 1) return null;
  const lo = Math.max(0, Math.min(count - 1 - (range.hi - range.lo), range.lo + Math.trunc(by)));
  return { lo, hi: lo + range.hi - range.lo };
}

/** The zoom of an axis drawn over `now` of `all` it reaches, as a percentage: 100 for all of it; by powers of ten on a log scale. */
export function levelOf(now: Range, all: Range, log = false): number {
  const [n, a] = log && now.lo > 0 && all.lo > 0 ? [Math.log10(now.hi) - Math.log10(now.lo), Math.log10(all.hi) - Math.log10(all.lo)] : [span(now), span(all)];
  if (!(n > 0) || !(a > 0)) return 100;
  return Math.max(100, (a / n) * 100);
}

/** The zoom of an axis of labels, `places` of `count` drawn. */
export const placesLevel = (places: number, count: number) => (places > 0 && count > 0 ? Math.max(100, (count / places) * 100) : 100);

/** How many places of `count` are drawn at `level`: never fewer than two, never more than all. */
export const placesAt = (level: number, count: number) => Math.max(Math.min(2, count), Math.min(count, Math.round((count * 100) / level)));

/** A zoom typed into its box: a number more than nothing, with or without %, grouped by commas or not; null where it is none. */
export function levelTyped(typed: string): number | null {
  const text = typed.trim().replace(/%$/, '').trim().replace(/,(?=\d{3}\b)/g, '');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const level = Number(text);
  return level > 0 ? level : null;
}

/** A zoom as its box says it: a whole percentage, grouped. */
export const levelSaid = (level: number) => `${Math.round(level).toLocaleString('en-US')}%`;

/** How many presses of zoom in (more than nothing) or out a wheel's turn over the box comes to, and what is kept towards the next. */
export function levelTurned(kept: number, pixels: number): { presses: number; kept: number } {
  const turned = kept + pixels;
  const presses = Math.trunc(turned / LEVEL_NOTCH);
  return { presses: -presses, kept: turned - presses * LEVEL_NOTCH };
}

/** Digits grouped by a round step. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const share = raw / power;
  return (share <= 1 ? 1 : share <= 2 ? 2 : share <= 5 ? 5 : 10) * power;
}

/** A number as a step of `step` writes it, with no float's dust. */
const rounded = (value: number, step: number) => Number(value.toFixed(Math.max(0, Math.min(12, -Math.floor(Math.log10(step)) + 1))));

/**
 * An axis held from `lo` to `hi`, as a zoom or a kept range holds it: it starts and ends there, ruled at its ends and at
 * the round values between them no nearer an end than `clear` of its length; on a log scale at the powers of ten between.
 */
export function heldAxis(lo: number, hi: number, log = false, count = 4, clear = 0.08): Axis {
  const [min, max] = lo < hi ? [lo, hi] : lo > hi ? [hi, lo] : [lo - 0.5, hi + 0.5];
  if (log && min > 0) {
    const inner: number[] = [];
    for (let power = Math.ceil(Math.log10(min)); 10 ** power < max; power++) inner.push(10 ** power);
    const length = Math.log10(max) - Math.log10(min);
    const apart = inner.filter((tick) => (Math.log10(tick) - Math.log10(min)) / length > clear && (Math.log10(max) - Math.log10(tick)) / length > clear);
    return { min, max, log: true, ticks: [min, ...apart, max], at: (value) => (value > 0 ? (Math.log10(value) - Math.log10(min)) / length : 0) };
  }
  const step = niceStep((max - min) / count);
  const inner: number[] = [];
  for (let at = Math.ceil(min / step - 1e-9) * step; at < max - 1e-9 * step; at += step) inner.push(rounded(at, step));
  const apart = inner.filter((tick) => (tick - min) / (max - min) > clear && (max - tick) / (max - min) > clear);
  return { min, max, log: false, ticks: [min, ...apart, max], at: (value) => (value - min) / (max - min) };
}

/** The value `share` of the way along an axis, from 0 at its start to 1 at its end: where a pixel of a box is. */
export function valueAt(axis: Pick<Axis, 'min' | 'max' | 'log'>, share: number): number {
  if (axis.log && axis.min > 0) return 10 ** (Math.log10(axis.min) + share * (Math.log10(axis.max) - Math.log10(axis.min)));
  return axis.min + share * (axis.max - axis.min);
}

/** A box dragged from one pixel to another along an axis `size` long, as what it zooms to: nothing under `DRAGGED`. */
export function draggedAlong(from: number, to: number, size: number, at: (share: number) => number): Range | null {
  if (Math.abs(to - from) < DRAGGED || size <= 0) return null;
  const clamp = (pixel: number) => Math.max(0, Math.min(1, pixel / size));
  const [a, b] = [at(clamp(Math.min(from, to))), at(clamp(Math.max(from, to)))];
  return a === b ? null : { lo: Math.min(a, b), hi: Math.max(a, b) };
}

/** A number kept as an end of a range: four figures, so a dragged box keeps no float's dust. */
export function keptNumber(value: number): number {
  if (value === 0 || !Number.isFinite(value)) return 0;
  const step = 10 ** (Math.floor(Math.log10(Math.abs(value))) - 3);
  return Number((Math.round(value / step) * step).toPrecision(4));
}

/** A cell of CSV: quoted where it holds a comma, a quote, a line's end or a space at an end. */
export const csvCell = (text: string) => (/[",\r\n]/.test(text) || /^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** Rows as CSV, each line ended as spreadsheets read best. */
export const csvOf = (rows: readonly (readonly string[])[]) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';

/** A name for a file of a chart: its words, with nothing a file's name may not hold. */
export function fileNamed(title: string, ending: string): string {
  const plain = title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${plain || 'Chart'}.${ending}`;
}

/**
 * The colours of a column's values a chart is coloured by, in order (Mythwright's `chartmarks.tsx`): the look's eight
 * but its second, an orange near the page's accent that would read as chosen; past seven, the rest are the quiet ink.
 */
export const VALUE_TONES = [1, 3, 7, 5, 8, 6, 4];

/** The colour of the `nth` value of a column a chart is coloured by: a look's categorical colour, or the faint ink for the rest. */
export const valueTone = (nth: number) => (nth < VALUE_TONES.length ? `var(--mg-cat-${VALUE_TONES[nth]})` : 'var(--mg-faint)');
