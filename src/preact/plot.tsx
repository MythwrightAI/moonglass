// A chart of several series (decisions 0039 and 0095): lines, bars side by side, stacked bars or a scatter, on a linear
// or a logarithmic scale, drawn as SVG. Each series takes one of the look's eight colours and a shape; its legend entry
// turns it off and on (by pointer or keys). The pointer near a mark shows a tip with its value; a drag across picks a
// stretch of the labels to zoom to, and Reset (or a double click) goes back; the arrows walk the labels when the chart
// has the keyboard, the tip following. Series of different units stand in panels of their own, sharing the labels.
//
// With `bar`, its own bar over the panels (`plotbar.tsx`): a drag zooms into a box along either axis or both, pans or
// chooses the points in it; zoom in, out, to a percentage and back; the points in range as CSV, the chart saved, full
// screen; each a command with keys where the app is given. A zoom may be kept as the range the app holds it to
// (`onKeep`, `held`). It may fill its page's height as well as its width, colour its series as the values of a column
// (`colourBy`), and scatter along a time (`xTime`).
//
//   <Plot title="Station times" labels={hours} series={[{ name: 'Frame', values, unit: 'min' }]} kind="line" />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Area, Axis, Point, Series } from '../core/plot.ts';
import { axisIn, axisOf, barsOf, cutTo, halvesAxis, labelsWritten, nearestMark, panelsOf, pathOf, rangeOf, SHAPES, stackTops, tickSaid, xOfLabel } from '../core/plot.ts';
import { areaPath, useFigures, type FigureMotion } from './figuremotion.ts';
import type { PlotKind, Shape } from '../core/plot.ts';
import { plotKeys } from '../core/plotkeys.ts';
import { momentSaid, timeAxis } from '../core/plottime.ts';
import type { Range } from '../core/plotzoom.ts';
import { csvOf, draggedAlong, fileNamed, heldAxis, keptNumber, levelOf, pannedBy, placesAround, placesAt, placesLevel, placesPanned, PRESSED, valueAt, valueTone, zoomedAround } from '../core/plotzoom.ts';
import { tooltip } from '../core/tooltip.ts';
import { PlotBar } from './plotbar.tsx';
import { leastWords } from './scale.ts';
import type { Axes, Dragging } from './plotbar.tsx';
import { chartSvg, pictureOf, saved } from './plotsave.ts';

/** A line a chart's values are held against, or a band they are to stay in (moonglass-165). */
export interface PlotLimit {
  /** Where the line is, up the side; with `to`, where the band begins. */
  at: number;
  to?: number;
  /** What it is, in a word or two, written by it. */
  says?: string;
  tone?: 'error' | 'warn' | 'good' | 'quiet';
  /** The unit of the panel it is in, where series of several stand in panels of their own; in each where none is said. */
  unit?: string;
}

export interface PlotProps extends FigureMotion {
  title: string;
  /** The labels along the bottom, one for each value of a series (not used by a scatter). */
  labels?: readonly string[];
  series: readonly Series[];
  kind?: PlotKind;
  /** A logarithmic scale up the side. */
  log?: boolean;
  /** Lines the values are held against and bands they are to stay in, each with its word, always inside the axis. */
  limits?: readonly PlotLimit[];
  /** For a scatter: the points, each of a series. */
  points?: readonly Point[];
  /** Pixels (560 where none is said), or `fill`: the box's whole width, following it as it is resized (gap 69). */
  width?: number | 'fill';
  /** Pixels of a panel, or `fill`: the box's height shared by its panels, following it (moonglass-19). */
  height?: number | 'fill';
  /** The row over it with its title and key; none where false, as a trend the page names itself (gap 81). */
  head?: boolean;
  /** Its key: buttons that turn a series off and on (the usual), or `words`, each name after its mark (gap 66). */
  legend?: 'buttons' | 'words';
  /** The lines up its side: as many as fit round numbers (the usual), or `halves`, at nothing, half and the top. */
  ticks?: 'auto' | 'halves';
  /** With `halves`, the top an even whole number, so every line says a whole number (counts of things). */
  whole?: boolean;
  /** Each line's number followed by the unit (`25ms`), the panel's unit not written apart. */
  tickUnit?: boolean;
  /** The labels written under it: the first, middle and last (the usual), the first and last, or as many as fit. */
  labelsAt?: 'three' | 'ends' | 'thinned';
  /** For a scatter along another measure: how an `x` is said, its lines along the bottom then written. */
  xSaid?: (x: number) => string;
  /** For a scatter along a time: each `x` a time (milliseconds), ruled at whole hours, days or months and said in full. */
  xTime?: boolean;
  /** What goes along and what goes up, as the CSV's heads and the zoom's words say them. */
  xName?: string;
  yName?: string;
  /** The column the series are the values of: the key headed by it, each value a colour of its own, past seven the quiet ink. */
  colourBy?: string;
  /** The app's own settings or tools, at the end of the row over it (gap 69). */
  tools?: ComponentChildren;
  /** The room round the drawing, where the usual (44, 12, 10, 24) is not wanted. */
  pad?: Partial<{ left: number; right: number; top: number; bottom: number }>;
  /** Its own bar over the panels: zooming, panning, choosing, CSV, saving, full screen (moonglass-19). */
  bar?: boolean;
  /** The app, for the bar's commands and keys. */
  app?: MoonGlass;
  /** Draws its y axis on a log scale or not, where the app keeps which: the bar then offers it. */
  onLog?: (on: boolean) => void;
  /** The range the app holds the chart to (a view's kept range): of a chart of labels, its y alone. */
  held?: { x?: Range; y?: Range };
  /** Keeps a zoom as the range the chart is held to: offered as Keep range while it is zoomed. */
  onKeep?: (range: { x?: Range; y?: Range }) => void;
  /** Told the marks chosen by a box (each its series and its label's or point's place), and nothing as they are let go. */
  onChoose?: (chosen: { series: number; index: number }[]) => void;
}

const NO_LIMITS: readonly PlotLimit[] = [];
const AREA_PAD = { left: 44, right: 12, top: 10, bottom: 24 };
const shapeOf = (series: number): Shape => SHAPES[series % SHAPES.length]!;
let made = 0;

/** Where a scatter along another measure writes its x: evenly from its first to its last, about 110 px apart. */
const xTicks = (low: number, high: number, width: number): number[] => {
  const count = Math.max(2, Math.floor(width / 110) + 1);
  return Array.from({ length: count }, (_, k) => low + ((high - low) * k) / (count - 1));
};

/** A mark's shape at (x, y), `r` across. */
function Mark({ shape, x, y, r, fill, chosen }: { shape: Shape; x: number; y: number; r: number; fill: string; chosen?: boolean }) {
  const cls = chosen ? 'is-chosen' : undefined;
  if (shape === 'square') return <rect class={cls} x={x - r} y={y - r} width={r * 2} height={r * 2} fill={fill} />;
  if (shape === 'triangle') return <path class={cls} d={`M${x},${y - r * 1.2}L${x + r * 1.1},${y + r * 0.8}L${x - r * 1.1},${y + r * 0.8}Z`} fill={fill} />;
  if (shape === 'diamond') return <path class={cls} d={`M${x},${y - r * 1.3}L${x + r * 1.3},${y}L${x},${y + r * 1.3}L${x - r * 1.3},${y}Z`} fill={fill} />;
  return <circle class={cls} cx={x} cy={y} r={r} fill={fill} />;
}

/** What a panel was drawn with, for the bar's zooming and the drag's ending. */
interface Drawn {
  area: Area;
  axis: Axis;
  yAll: Range;
  marks: { x: number; y: number; key: string }[];
}

/**
 * A chart of several series on two axes: lines, areas, bars or points, zoomed, panned, its series turned on and
 * off.
 * @panel
 * @also chart, graph, line chart, bar chart for each month, trend, over time, the week, two curves compared, axes,
 *   scatter, select a range, temperatures, limit line, threshold, target, safe band behind the lines
 * @not its points are not dragged.
 */
export function Plot(props: PlotProps) {
  const { title, labels = [], series, kind = 'line', log = false, limits: limitsGiven = NO_LIMITS, points = [], width: asked = 560, height: tall = 200, head = true, legend = 'buttons', ticks = 'auto', whole = false, tickUnit = false, labelsAt = 'three', xSaid, xTime = false, xName, yName, colourBy, tools, pad: padGiven, bar = false, app, onLog, held, onKeep, onChoose } = props;
  const figure = useRef<HTMLElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [full, setFull] = useState(false);
  const fills = asked === 'fill' || tall === 'fill' || full;
  // The box's size, followed as it is resized, where the chart fills it.
  useLayoutEffect(() => {
    if (!fills || !holder.current) return;
    const element = holder.current;
    const measure = () => setBox({ width: Math.floor(element.clientWidth), height: Math.floor(element.clientHeight) });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [fills]);
  const AREA = { ...AREA_PAD, ...padGiven };
  // A label's letter, in the code's type at its size or the least there is.
  const letter = typeof document === 'undefined' ? 6.1 : Math.max(10, leastWords()) * 0.61;
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [xZoom, setXZoom] = useState<Range | null>(null);
  const [yZoom, setYZoom] = useState<Readonly<Record<number, Range>>>({});
  const [chosen, setChosen] = useState<ReadonlySet<string> | null>(null);
  const [dragging, setDragging] = useState<Dragging>('zoom');
  const [axes, setAxes] = useState<Axes>(bar ? 'xy' : 'x');
  const [told, setTold] = useState<string | null>(null);
  const [hover, setTip] = useState<{ panel: number; key: string } | null>(null);
  const [drag, setDrag] = useState<{ panel: number; x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [clip] = useState(() => `mg-plot-clip-${(made += 1)}`);
  const drawn = useRef<Drawn[]>([]);
  const panStart = useRef<{ range: typeof range; xZoom: Range | null; yZoom: Readonly<Record<number, Range>> } | null>(null);

  const scatter = kind === 'scatter';
  const animatePoints = scatter && props.app && (props.glide || props.drawIn) && points.length < 100_000;
  const tween = useFigures(props, scatter ? (animatePoints ? [points.map(one => one.y)] : []) : series.map(one => one.values),
    animatePoints ? points.map(one => `${one.series}:${one.x}`) : labels);
  const painted = (s: number) => ({ ...series[s]!, values: tween.values[s]! });
  const positions = !range ? tween.positions : null;
  const count = labels.length || Math.max(0, ...series.map((one) => one.values.length));
  const from = range?.from ?? 0;
  const to = range?.to ?? count;
  const shown = series.map((_, i) => i).filter((i) => !off.has(i));
  const panels = scatter ? [{ unit: series[0]?.unit ?? '', series: series.map((_, i) => i) }] : panelsOf(series);
  const width = asked === 'fill' || full ? box.width : asked;
  const panelHeight = tall === 'fill' || full ? Math.floor(box.height / Math.max(1, panels.length)) : tall;
  const area: Area = { left: AREA.left, top: AREA.top, width: Math.max(1, width - AREA.left - AREA.right), height: Math.max(1, panelHeight - AREA.top - AREA.bottom) };
  const colourOf = (i: number) => (colourBy ? valueTone(i) : `var(--mg-cat-${(i % 8) + 1})`);
  const toggle = (i: number) => setOff((was) => (was.has(i) ? new Set([...was].filter((one) => one !== i)) : new Set([...was, i])));

  // A scatter's x: all it reaches, and what it is drawn over (a zoom, or the range it is held to).
  const xs = points.filter((one) => !off.has(one.series)).map((one) => one.x);
  const [xLow, xHigh] = xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 1];
  const xAuto: Axis = xTime ? timeAxis(xLow, xHigh) : xSaid ? { min: xLow, max: xHigh, log: false, ticks: [], at: (x) => (x - xLow) / (xHigh - xLow || 1) } : axisOf(xs);
  const xAll: Range = { lo: Math.min(xAuto.min, held?.x?.lo ?? Infinity), hi: Math.max(xAuto.max, held?.x?.hi ?? -Infinity) };
  const xNow = scatter ? (xZoom ?? held?.x ?? null) : null;
  const xAxis: Axis = xNow ? (xTime ? timeAxis(xNow.lo, xNow.hi, 5, false) : xSaid ? { min: xNow.lo, max: xNow.hi, log: false, ticks: [], at: (x) => (x - xNow.lo) / (xNow.hi - xNow.lo || 1) } : heldAxis(xNow.lo, xNow.hi)) : xAuto;
  const xSaidOf = (x: number) => (xTime ? momentSaid(x) : xSaid ? xSaid(x) : tickSaid(x));
  const zoomed = range !== null || xZoom !== null || Object.keys(yZoom).length > 0;

  const level = (which: 'x' | 'y') => {
    if (which === 'y') {
      const first = drawn.current[0];
      return first ? levelOf({ lo: first.axis.min, hi: first.axis.max }, first.yAll, first.axis.log) : 100;
    }
    return scatter ? (xNow ? levelOf(xNow, xAll) : 100) : placesLevel(to - from, count);
  };
  /** Zoomed by `factor` (labels by `steps` whole places) round the middle along the axes the bar zooms. */
  const zoomBy = (factor: number, steps: number, along: Axes = axes) => {
    if (along !== 'y') {
      if (scatter) setXZoom(zoomedAround(xNow ?? xAll, xAll, 0.5, factor));
      else if (count >= 2) {
        const next = placesAround({ lo: from, hi: to - 1 }, count, 0.5, steps);
        setRange(next ? { from: next.lo, to: next.hi + 1 } : null);
      }
    }
    if (along !== 'x') {
      const next: Record<number, Range> = {};
      drawn.current.forEach((one, p) => {
        const zoom = zoomedAround({ lo: one.axis.min, hi: one.axis.max }, one.yAll, 0.5, factor, one.axis.log);
        if (zoom) next[p] = zoom;
      });
      setYZoom(next);
    }
  };
  const reset = () => {
    setRange(null);
    setXZoom(null);
    setYZoom({});
    setAt(null);
    if (chosen) (setChosen(null), onChoose?.([]));
  };
  const panX = (way: number) => {
    if (scatter) return xNow && xZoom ? (setXZoom(pannedBy(xZoom, xAll, way * 0.1 * (xZoom.hi - xZoom.lo))), true) : false;
    if (!range) return false;
    const next = placesPanned({ lo: from, hi: to - 1 }, count, way * Math.max(1, Math.round((to - from) / 10)));
    setRange(next ? { from: next.lo, to: next.hi + 1 } : null);
    return true;
  };
  /** The points drawn within the range (those chosen, where some are), as CSV. */
  const csv = (): { text: string; lines: number } => {
    if (scatter) {
      const rows = points.flatMap((one, k) => (!off.has(one.series) && one.x >= xAxis.min && one.x <= xAxis.max && (!chosen || chosen.has(`${one.series}:${k}`)) ? [[one.label ?? '', xTime ? new Date(one.x).toISOString() : xSaid ? xSaid(one.x) : String(one.x), String(one.y), series[one.series]?.name ?? '']] : []));
      return { text: csvOf([['Name', xName ?? 'X', yName ?? 'Y', colourBy ?? 'Series'], ...rows]), lines: rows.length };
    }
    const rows: string[][] = [];
    for (let i = from; i < to; i += 1) {
      if (chosen && !shown.some((s) => chosen.has(`${s}:${i}`))) continue;
      rows.push([labels[i] ?? String(i + 1), ...shown.map((s) => (series[s]!.values[i] ?? '') + '')]);
    }
    return { text: csvOf([[xName ?? 'Label', ...shown.map((s) => series[s]!.name + (series[s]!.unit ? ` (${series[s]!.unit})` : ''))], ...rows]), lines: rows.length };
  };
  const copy = async () => {
    const { text, lines } = csv();
    try {
      await navigator.clipboard.writeText(text);
      setTold(`Copied ${lines === 1 ? 'one point' : `${lines} points`} as CSV`);
    } catch {
      setTold('The browser would not let the points be copied: allow this page to use the clipboard and copy again.');
    }
  };
  const save = async (as: 'png' | 'svg') => {
    if (!figure.current) return;
    const { svg, width: wide, height: high } = chartSvg(figure.current);
    try {
      saved(as === 'svg' ? new Blob([svg], { type: 'image/svg+xml' }) : await pictureOf(svg, wide, high), fileNamed(title, as));
      setTold(`Saved as ${fileNamed(title, as)}`);
    } catch (error) {
      setTold(error instanceof Error ? error.message : String(error));
    }
  };
  const fulls = typeof document !== 'undefined' && document.fullscreenEnabled;
  const act = (id: string): boolean => {
    const doing: Partial<Record<string, () => void>> = {
      'plot.zoom-in': () => zoomBy(1 / PRESSED, 1),
      'plot.zoom-out': () => zoomBy(PRESSED, -1),
      'plot.reset': reset,
      'plot.drag-zoom': () => setDragging('zoom'),
      'plot.drag-pan': () => setDragging('pan'),
      'plot.drag-choose': () => setDragging('choose'),
      'plot.axis-x': () => setAxes('x'),
      'plot.axis-y': () => setAxes('y'),
      'plot.axis-both': () => setAxes('xy'),
      'plot.copy': () => void copy(),
      'plot.png': () => void save('png'),
      'plot.svg': () => void save('svg'),
      ...(onLog && kind !== 'stacked' ? { 'plot.log': () => onLog(!log) } : {}),
      ...(fulls ? { 'plot.full': () => void (document.fullscreenElement === figure.current ? document.exitFullscreen() : figure.current?.requestFullscreen()) } : {}),
    };
    if (id === 'plot.pan-left' || id === 'plot.pan-right') return panX(id === 'plot.pan-left' ? -1 : 1);
    const one = doing[id];
    if (!one) return false;
    one();
    return true;
  };
  const acting = useRef(act);
  acting.current = act;
  useEffect(() => (app && bar && figure.current ? plotKeys(app, figure.current, (id) => acting.current(id)) : undefined), [app, bar]);
  useEffect(() => {
    if (!bar) return;
    const heard = () => setFull(document.fullscreenElement === figure.current);
    document.addEventListener('fullscreenchange', heard);
    return () => document.removeEventListener('fullscreenchange', heard);
  }, [bar]);
  /** A level typed: the axis the bar zooms brought to it about its middle. */
  const toLevel = (wanted: number) => {
    const along = axes === 'y' ? 'y' : 'x';
    const factor = level(along) / wanted;
    if (scatter || along === 'y') return zoomBy(factor, 0, axes);
    const steps = to - from - placesAt(wanted, count);
    zoomBy(factor, steps, axes);
  };

  /** What a drag over panel `p` comes to as it is let go: a box zoomed into, or the marks in it chosen. */
  const ended = (p: number, box: { x0: number; y0: number; x1: number; y1: number }) => {
    const one = drawn.current[p];
    if (!one) return;
    const { area: a, axis } = one;
    if (dragging === 'choose') {
      const [l, r, t, b] = [Math.min(box.x0, box.x1), Math.max(box.x0, box.x1), Math.min(box.y0, box.y1), Math.max(box.y0, box.y1)];
      const keys = new Set(one.marks.filter((m) => m.x >= l && m.x <= r && m.y >= t && m.y <= b).map((m) => m.key));
      const next = keys.size ? keys : null;
      setChosen(next);
      onChoose?.([...(next ?? [])].map((key) => ({ series: Number(key.split(':')[0]), index: Number(key.split(':')[1]) })));
      return;
    }
    if (axes !== 'y') {
      if (scatter) {
        const next = draggedAlong(box.x0 - a.left, box.x1 - a.left, a.width, (share) => valueAt(xAxis, share));
        if (next) setXZoom(next);
      } else {
        const next = rangeOf(box.x0, box.x1, from, to, a);
        if (next) setRange(next);
      }
    }
    if (axes !== 'x') {
      const bottom = a.top + a.height;
      const next = draggedAlong(bottom - box.y0, bottom - box.y1, a.height, (share) => valueAt(axis, share));
      if (next) setYZoom((was) => ({ ...was, [p]: next }));
    }
  };
  /** A pan by a drag from where it began: labels by whole places, numbers by their values. */
  const panned = (p: number, dx: number, dy: number) => {
    const start = panStart.current;
    const one = drawn.current[p];
    if (!start || !one) return;
    if (scatter && start.xZoom) setXZoom(pannedBy(start.xZoom, xAll, (-dx / one.area.width) * (start.xZoom.hi - start.xZoom.lo)));
    if (!scatter && start.range) {
      const places = start.range.to - start.range.from;
      const next = placesPanned({ lo: start.range.from, hi: start.range.to - 1 }, count, Math.round((-dx / one.area.width) * places));
      setRange(next ? { from: next.lo, to: next.hi + 1 } : null);
    }
    const y = start.yZoom[p];
    if (y) setYZoom((was) => ({ ...was, [p]: pannedBy(y, one.yAll, (dy / one.area.height) * (y.hi - y.lo), one.axis.log) ?? y }));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && (zoomed || at !== null || chosen)) {
      reset();
      event.preventDefault();
      return;
    }
    if (scatter || event.shiftKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') setAt((was) => Math.max(from, Math.min(to - 1, (was ?? (event.key === 'ArrowRight' ? from - 1 : to)) + (event.key === 'ArrowRight' ? 1 : -1))));
    else if (event.key === 'Home') setAt(from);
    else if (event.key === 'End') setAt(to - 1);
    else return;
    event.preventDefault();
  };
  const atSaid = at === null ? '' : `${labels[at] ?? at + 1}: ${shown.map((i) => `${series[i]!.name} ${series[i]!.values[at] ?? '—'}${series[i]!.unit ? ` ${series[i]!.unit}` : ''}`).join(', ')}`;

  // What the chart is zoomed or held to, in words; the marks chosen; Keep range and Reset.
  const firstY = yZoom[0] ?? held?.y;
  const rangeWords = [
    ...(firstY ? [`${yName ?? 'y'} ${tickSaid(firstY.lo)} to ${tickSaid(firstY.hi)}`] : []),
    ...(scatter && xNow ? [`${xName ?? 'x'} ${xSaidOf(xNow.lo)} to ${xSaidOf(xNow.hi)}`] : []),
    ...(!scatter && range ? [`${xName ?? 'x'} ${labels[from] ?? from + 1} to ${labels[to - 1] ?? to}`] : []),
  ];
  const keeps = onKeep && (yZoom[0] || (scatter && xZoom));
  const keep = () => {
    const tidied = (one: Range) => ({ lo: keptNumber(one.lo), hi: keptNumber(one.hi) });
    onKeep!({ ...(scatter && xZoom ? { x: xTime ? xZoom : tidied(xZoom) } : {}), ...(yZoom[0] ? { y: tidied(yZoom[0]) } : {}) });
    setXZoom(null);
    setYZoom({});
  };
  const state = (bar || zoomed || chosen) && (rangeWords.length > 0 || chosen || zoomed) ? (
    <span class="mg-plot-state">
      {bar && rangeWords.length > 0 && <span class="mg-plot-held">{zoomed ? 'Zoomed' : 'Held'}: {rangeWords.join(' · ')}</span>}
      {chosen && <span class="mg-plot-chosen">{chosen.size} chosen</span>}
      {keeps && (
        <button type="button" class="mg-plot-keep" onClick={keep} {...tooltip('Hold the chart to this range, so that it opens so')}>
          Keep range
        </button>
      )}
      {(zoomed || chosen) && (
        <button type="button" class="mg-plot-reset" onClick={reset}>
          Reset zoom
        </button>
      )}
    </span>
  ) : null;

  return (
    <figure ref={figure} class={`mg-plot${asked === 'fill' ? ' is-fill' : ''}${tall === 'fill' ? ' is-fill-height' : ''}${chosen ? ' has-chosen' : ''}`} aria-label={title}>
      {head && (
        <figcaption class="mg-plot-head">
          <span class="mg-plot-title">{title}</span>
          {legend === 'words' ? (
            <span class="mg-plot-legend mg-plot-words">
              {series.map((one, i) => (
                <span key={one.name} class="mg-plot-word">
                  <svg width="10" height="10" aria-hidden="true">
                    <Mark shape={one.draw === 'dot' ? 'circle' : 'square'} x={5} y={5} r={one.draw === 'dot' ? 3.5 : 4} fill={colourOf(i)} />
                  </svg>
                  {one.name}
                </span>
              ))}
            </span>
          ) : (
            <span class="mg-plot-legend" role="group" aria-label={colourBy ? `Coloured by ${colourBy}` : 'Series'}>
              {colourBy && <span class="mg-plot-legend-head">{colourBy}</span>}
              {series.map((one, i) => (
                <button key={one.name} type="button" class="mg-plot-key" aria-pressed={!off.has(i)} onClick={() => toggle(i)}>
                  <svg width="12" height="12" aria-hidden="true">
                    <Mark shape={shapeOf(i)} x={6} y={6} r={4} fill={colourOf(i)} />
                  </svg>
                  {one.name}
                </button>
              ))}
            </span>
          )}
          {state}
          {tools && <span class="mg-plot-tools">{tools}</span>}
        </figcaption>
      )}
      {bar && (
        <PlotBar
          app={app}
          width={width}
          level={level(axes === 'y' ? 'y' : 'x')}
          dragging={dragging}
          axes={axes}
          log={log}
          logs={Boolean(onLog) && kind !== 'stacked'}
          full={full}
          fulls={fulls}
          series={series.map((one, i) => ({ name: one.name, on: !off.has(i) }))}
          told={told}
          start={head ? undefined : state}
          act={(id) => void act(id)}
          onLevel={toLevel}
          onToggle={toggle}
        />
      )}
      <p class="mg-plot-said" role="status" aria-live="polite">
        {atSaid}
      </p>
      <div ref={holder} class="mg-plot-panels">
        {width > 0 && panelHeight > 0 && panels.map((panel, p) => {
          const height = panelHeight;
          const inPanel = panel.series.filter((i) => !off.has(i));
          const barred = kind === 'bars' ? inPanel.filter((i) => series[i]!.draw !== 'dot') : inPanel;
          const dotted = kind === 'bars' ? inPanel.filter((i) => series[i]!.draw === 'dot') : [];
          const own = kind === 'stacked' ? stackTops(inPanel.map((i) => series[i]!), count).slice(from, to) : scatter ? points.filter((one) => inPanel.includes(one.series)).map((one) => one.y) : inPanel.flatMap((i) => series[i]!.values.slice(from, to).filter((v): v is number => v !== null));
          // The limits of a panel are of its unit, or of none where they say none, and stand inside the axis.
          const limits = limitsGiven.filter((one) => one.unit === undefined || one.unit === panel.unit);
          const values = [...own, ...limits.flatMap((one) => (one.to === undefined ? [one.at] : [one.at, one.to]))];
          const auto = ticks === 'halves' && !log ? halvesAxis(values, whole) : axisIn(values, log, area.height, (letter / 0.61) * 1.25);
          const yAll: Range = { lo: Math.min(auto.min, held?.y?.lo ?? Infinity), hi: Math.max(auto.max, held?.y?.hi ?? -Infinity) };
          const yNow = yZoom[p] ?? held?.y ?? null;
          const [low, high] = tween.range(p, auto.min, auto.max);
          const axis = yNow ? heldAxis(yNow.lo, yNow.hi, log) : low === auto.min && high === auto.max ? auto : heldAxis(low, high, log);
          const clipped = yNow !== null || xNow !== null;
          const unitOf = (i: number) => (series[i]!.unit ? ` ${series[i]!.unit}` : '');
          const yOf = (value: number) => area.top + (1 - axis.at(value)) * area.height;
          const marks: { x: number; y: number; said: string; key: string }[] = [];
          const has = (key: string) => chosen?.has(key) ?? false;
          let body: preact.JSX.Element[] = [];
          if (kind === 'bars' || kind === 'stacked') {
            const bars = barsOf(barred.map(painted), from, to, axis, area, kind === 'stacked');
            body = bars.map((one) => {
              const s = barred[one.series]!;
              const key = `${s}:${one.index}`;
              marks.push({ x: one.x + one.width / 2, y: one.y, key, said: `${series[s]!.name}, ${labels[one.index] ?? one.index + 1}: ${tickSaid(series[s]!.values[one.index]!)}${unitOf(s)}` });
              return <rect key={key} class={`mg-plot-bar${has(key) ? ' is-chosen' : ''}`} x={one.x} y={one.y} width={one.width} height={one.height} fill={colourOf(s)} />;
            });
            // A series drawn as dots stands over the middle of each label's bars (gap 66).
            for (const s of dotted) {
              for (let i = from; i < to; i += 1) {
                const value = tween.values[s]![i];
                if (value === null || value === undefined || value <= 0) continue;
                // The middle of the bars drawn, each a pixel narrower than its share of the slot.
                const x = area.left + ((i - from + 0.5) / Math.max(1, to - from)) * area.width - (barred.length ? 0.5 : 0);
                marks.push({ x, y: yOf(value), key: `${s}:${i}`, said: `${series[s]!.name}, ${labels[i] ?? i + 1}: ${tickSaid(series[s]!.values[i]!)}${unitOf(s)}` });
                body.push(<circle key={`${s}-${i}`} class={`mg-plot-dot${has(`${s}:${i}`) ? ' is-chosen' : ''}`} cx={x} cy={yOf(value)} r={3.5} fill={colourOf(s)} />);
              }
            }
          } else if (scatter) {
            body = points.flatMap((one, k) => {
              if (!inPanel.includes(one.series) || (xNow && (one.x < xAxis.min || one.x > xAxis.max)) || (yNow && (one.y < axis.min || one.y > axis.max))) return [];
              const x = area.left + xAxis.at(one.x) * area.width;
              const y = yOf(tween.values[0]?.[k] ?? one.y);
              const key = `${one.series}:${k}`;
              marks.push({ x, y, key, said: `${one.label ?? series[one.series]!.name}: ${xSaidOf(one.x)}, ${tickSaid(one.y)}${unitOf(one.series)}` });
              return [<Mark key={k} shape={shapeOf(one.series)} x={x} y={y} r={3.5} fill={colourOf(one.series)} chosen={has(key)} />];
            });
          } else {
            body = inPanel.flatMap((s) => {
              const values = tween.values[s]!;
              const dots: preact.JSX.Element[] = [];
              for (let i = from; i < to; i += 1) {
                const value = values[i];
                if (value === null || value === undefined || (log && value <= 0)) continue;
                const x = positions ? area.left + positions[i]! * area.width : xOfLabel(i, from, to, area);
                marks.push({ x, y: yOf(value), key: `${s}:${i}`, said: `${series[s]!.name}, ${labels[i] ?? i + 1}: ${tickSaid(series[s]!.values[i]!)}${unitOf(s)}` });
                // A value with none beside it is a dot however many labels there are: no line reaches it (a sparse trend).
                const alone = (values[i - 1] ?? null) === null && (values[i + 1] ?? null) === null;
                if (to - from <= 40 || alone || has(`${s}:${i}`)) dots.push(<Mark key={`${s}-${i}`} shape={shapeOf(s)} x={x} y={yOf(value)} r={2.5} fill={colourOf(s)} chosen={has(`${s}:${i}`)} />);
              }
              const path = pathOf(values, from, to, axis, area, positions);
              const line = range || log ? path : tween.line(path, s, area.left, yOf);
              const fill = kind === 'area' ? [<path key={`area-${s}`} d={areaPath(line, yOf(Math.max(0,axis.min)))} fill={colourOf(s)} fill-opacity={0.2} />] : [];
              return [...fill, <path key={`line-${s}`} class="mg-plot-line" d={line} stroke={colourOf(s)} />, ...dots];
            });
          }
          const tip = hover?.panel === p ? marks.find(mark => mark.key === hover.key) : undefined;
          drawn.current[p] = { area, axis, yAll, marks };
          // Zoomed past it, a limit is out of sight, and a band is cut at the edge.
          const limitsAt = limits
            .map((one) => {
              const [top, low] = [yOf(Math.max(one.at, one.to ?? one.at)), yOf(Math.min(one.at, one.to ?? one.at))];
              return { one, from: Math.max(area.top, top), to: Math.min(area.top + area.height, low) };
            })
            .filter(({ from, to }) => to >= from);
          const lineAt = at !== null && !scatter ? (kind === 'line' || kind === 'area' ? xOfLabel(at, from, to, area) : area.left + ((at - from + 0.5) / Math.max(1, to - from)) * area.width) : null;
          const pointAt = (event: PointerEvent) => {
            const bounds = (event.currentTarget as SVGElement).getBoundingClientRect();
            return { px: ((event.clientX - bounds.left) / bounds.width) * width, py: ((event.clientY - bounds.top) / bounds.height) * height };
          };
          // The box as a drag draws it: across the whole plot along an axis it does not zoom.
          const shownBox = drag && drag.panel === p && dragging !== 'pan' ? (dragging === 'zoom' && axes === 'x' ? { x: Math.min(drag.x0, drag.x1), y: area.top, w: Math.abs(drag.x1 - drag.x0), h: area.height } : dragging === 'zoom' && axes === 'y' ? { x: area.left, y: Math.min(drag.y0, drag.y1), w: area.width, h: Math.abs(drag.y1 - drag.y0) } : { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) }) : null;
          const xLabels = scatter && (xSaid || xTime) && points.length > 0;
          return (
            <svg
              key={panel.unit || p}
              class="mg-plot-panel"
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              tabindex={p === 0 ? 0 : -1}
              data-dragging={bar ? dragging : undefined}
              aria-label={`${title}${panel.unit ? `, in ${panel.unit}` : ''}${limits.map((one) => `, ${one.says ?? 'a limit'} at ${tickSaid(one.at)}${one.to === undefined ? '' : ` to ${tickSaid(one.to)}`}`).join('')}: ${scatter ? 'a drag zooms' : 'the arrows walk the labels, a drag zooms'}`}
              onKeyDown={onKeyDown}
              onPointerMove={(event) => {
                const { px, py } = pointAt(event);
                if (drag && drag.panel === p) {
                  setDrag({ ...drag, x1: px, y1: py });
                  if (dragging === 'pan') panned(p, px - drag.x0, py - drag.y0);
                }
                const near = nearestMark(marks, px, py);
                setTip(near === null ? null : { panel: p, key: marks[near]!.key });
              }}
              onPointerLeave={() => setTip(null)}
              onPointerDown={(event) => {
                if (scatter && !bar) return;
                const { px, py } = pointAt(event);
                panStart.current = { range, xZoom, yZoom };
                setDrag({ panel: p, x0: px, y0: py, x1: px, y1: py });
                (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
              }}
              onPointerUp={() => {
                if (drag && dragging !== 'pan') ended(drag.panel, drag);
                setDrag(null);
                panStart.current = null;
              }}
              onDblClick={reset}
            >
              {clipped && (
                <defs>
                  <clipPath id={`${clip}-${p}`}>
                    <rect x={area.left} y={area.top - 4} width={area.width} height={area.height + 8} />
                  </clipPath>
                </defs>
              )}
              {axis.ticks.map((tick) => (
                <g key={tick} class="mg-plot-tick">
                  <line x1={area.left} x2={area.left + area.width} y1={yOf(tick)} y2={yOf(tick)} />
                  <text x={area.left - 6} y={yOf(tick)} text-anchor="end" dominant-baseline="middle">
                    {tickSaid(tick)}
                    {tickUnit ? panel.unit : ''}
                  </text>
                </g>
              ))}
              {limitsAt.map(({ one, from, to }, k) => (
                <g key={`limit-${k}`} class="mg-plot-limit" data-tone={one.tone ?? 'quiet'} data-band={one.to === undefined ? undefined : ''}>
                  {one.to === undefined ? <line x1={area.left} x2={area.left + area.width} y1={from} y2={from} /> : <rect x={area.left} y={from} width={area.width} height={to - from} />}
                </g>
              ))}
              {panel.unit && !tickUnit && (
                <text class="mg-plot-unit" x={area.left + 6} y={area.top + 12}>
                  {panel.unit}
                </text>
              )}
              {xLabels && (
                <g class="mg-plot-labels">
                  {xTime
                    ? xAxis.ticks.map((x, k) => (
                        <text key={x} x={area.left + xAxis.at(x) * area.width} y={height - 6} text-anchor="middle">
                          {(xAxis as ReturnType<typeof timeAxis>).said[k]}
                        </text>
                      ))
                    : xTicks(xAxis.min, xAxis.max, area.width).map((x, k, all) => (
                        <text key={k} x={area.left + xAxis.at(x) * area.width} y={height - 6} text-anchor={k === 0 ? 'start' : k === all.length - 1 ? 'end' : 'middle'}>
                          {xSaid!(x)}
                        </text>
                      ))}
                </g>
              )}
              {!scatter && to - from > 0 && (
                <g class="mg-plot-labels">
                  {labelsWritten(to - from, labelsAt, area.width).map((n) => n + from).map((i, k, all) => {
                    // Each has an even share of the width; one too long for its own is cut, its tip saying it whole. Under
                    // bars with every label written, each stands in the middle of its own.
                    const own = kind !== 'line' && kind !== 'area' && all.length === to - from;
                    const whole = String(labels[i] ?? i + 1);
                    const said = all.length > 1 ? cutTo(whole, area.width / all.length - 8, letter) : whole;
                    return (
                      <text key={i} x={kind === 'line' || kind === 'area' ? xOfLabel(i, from, to, area) : area.left + ((i - from + 0.5) / (to - from)) * area.width} y={height - 6} text-anchor={all.length > 1 && k === 0 && !own ? 'start' : all.length > 1 && k === all.length - 1 && !own ? 'end' : 'middle'} {...(said === whole ? {} : tooltip(whole))}>
                        {said}
                      </text>
                    );
                  })}
                </g>
              )}
              {clipped ? <g clip-path={`url(#${clip}-${p})`}>{body}</g> : body}
              {/* Their words over what is drawn, with the ground round them, so that no line runs through a letter. */}
              {limitsAt.map(
                ({ one, from }, k) =>
                  one.says && (
                    <text key={`limit-says-${k}`} class="mg-plot-limit-says" data-tone={one.tone ?? 'quiet'} x={area.left + area.width - 4} y={from - 4 < area.top + 10 || one.to !== undefined ? from + 12 : from - 4} text-anchor="end">
                      {one.says}
                    </text>
                  ),
              )}
              {lineAt !== null && <line class="mg-plot-at" x1={lineAt} x2={lineAt} y1={area.top} y2={area.top + area.height} />}
              {shownBox && <rect class="mg-plot-drag" x={shownBox.x} y={shownBox.y} width={shownBox.w} height={shownBox.h} />}
              {tip && (
                <g class="mg-plot-tip" pointer-events="none">
                  <circle cx={tip.x} cy={tip.y} r={5} />
                  <text x={Math.min(tip.x + 8, width - 8)} y={Math.max(14, tip.y - 8)} text-anchor={tip.x > width * 0.7 ? 'end' : 'start'}>
                    {tip.said}
                  </text>
                </g>
              )}
            </svg>
          );
        })}
      </div>
    </figure>
  );
}
