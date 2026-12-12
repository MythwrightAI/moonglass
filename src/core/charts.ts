// Small charts' geometry, pure: a scale over samples, a line's path, bars, a sparkline. Drawn as SVG by the binding
// (`preact/charts.tsx`), cheap enough to draw again at every sample.

export interface Box {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Scale {
  /** The value at the top of the plot. */
  top: number;
  /** The value at the bottom (0, or below where values go negative). */
  floor: number;
  x(index: number): number;
  y(value: number): number;
  /** Values for the axis's ticks: the floor, the middle and the top. */
  ticks: number[];
}

/** A round number at or above `value`: 1, 2 or 5 times a power of ten. */
export function niceTop(value: number): number {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * power >= value) return step * power;
  return 10 * power;
}

/** A scale for `count` samples whose values are `values`, in `box`. */
export function scaleOf(values: readonly number[], count: number, box: Box, headroom = 1.1): Scale {
  const finite = values.filter(Number.isFinite);
  const most = Math.max(0, ...finite);
  const least = Math.min(0, ...finite);
  const top = niceTop(most * headroom);
  const floor = least < 0 ? -niceTop(-least * headroom) : 0;
  const plotW = box.width - box.left - box.right;
  const plotH = box.height - box.top - box.bottom;
  return {
    top,
    floor,
    x: (index) => box.left + (count <= 1 ? plotW / 2 : (index / (count - 1)) * plotW),
    y: (value) => box.top + (1 - (Math.max(floor, Math.min(top, value)) - floor) / (top - floor || 1)) * plotH,
    ticks: [floor, (floor + top) / 2, top],
  };
}

/** An SVG path through the samples; a gap where a value is not a number. */
export function linePath(values: readonly number[], scale: Scale): string {
  let path = '';
  let joined = false;
  values.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      joined = false;
      return;
    }
    path += `${joined ? 'L' : 'M'}${scale.x(index).toFixed(1)},${scale.y(value).toFixed(1)}`;
    joined = true;
  });
  return path;
}

/** Bars for the samples, each centred on its sample, from the floor (or zero) to its value. */
export function barsOf(values: readonly number[], scale: Scale, box: Box, gap = 1): { x: number; y: number; width: number; height: number; value: number }[] {
  const plotW = box.width - box.left - box.right;
  const width = values.length ? Math.max(1, plotW / values.length - gap) : 0;
  const zero = scale.y(Math.max(scale.floor, 0));
  return values.flatMap((value, index) => {
    if (!Number.isFinite(value) || value === 0) return [];
    const y = scale.y(value);
    const x = values.length === 1 ? box.left + plotW / 2 : box.left + ((index + 0.5) / values.length) * plotW;
    return [{ x: x - width / 2, y: Math.min(y, zero), width, height: Math.abs(zero - y), value }];
  });
}

/** The sample nearest a pointer `px` across the plot. */
export function nearest(px: number, count: number, box: Box): number | null {
  if (count === 0) return null;
  const plotW = box.width - box.left - box.right;
  const index = Math.round(((px - box.left) / (plotW || 1)) * (count - 1));
  return Math.max(0, Math.min(count - 1, index));
}

/** A sparkline's path, filling `width` by `height` with no axis. */
export function sparkPath(values: readonly number[], width: number, height: number): string {
  return linePath(values, scaleOf(values, values.length, { width, height, left: 1, right: 1, top: 2, bottom: 2 }, 1));
}
