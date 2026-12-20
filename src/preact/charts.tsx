// Small charts in SVG, cheap enough to draw again at every sample: a sparkline, and a line or bar chart with one
// axis, an optional dashed reference named at its end, and a crosshair with the value under the pointer. Their
// geometry is `core/charts.ts`.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { areaPath, figureScale, useFigures, type FigureMotion } from './figuremotion.ts';
import type { Box } from '../core/charts.ts';
import { barsOf, linePath, nearest } from '../core/charts.ts';

/**
 * A tiny line of how a figure has gone, to stand beside it in a row or a tile.
 * @also trend, small chart
 */
export function Sparkline({ values, width = 80, height = 18, label, ...motion }: FigureMotion & { values: readonly number[]; width?: number; height?: number; label: string }) {
  const tween = useFigures(motion, [values]);
  const scale = figureScale(tween, values, values.length, { width, height, left: 1, right: 1, top: 2, bottom: 2 }, 1);
  const last = values.at(-1);
  return (
    <svg class="mg-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}: ${last ?? 'no data'}`}>
      <path d={tween.line(linePath(tween.values[0] as number[], scale), 0, 1, scale.y)} />
    </svg>
  );
}

export interface ChartProps extends FigureMotion {
  title: string;
  values: readonly number[];
  /** What each sample is called under the crosshair (a time, a station). */
  labels?: readonly string[];
  /** A dashed line of reference, and its name. */
  reference?: { values: readonly number[]; name: string };
  unit?: string;
  kind?: 'line' | 'bars' | 'area';
  digits?: number;
  /** A CSS colour for the measure; the accent where none is given. */
  colour?: string;
  /** What it says with no samples. */
  empty?: string;
}

const BOX: Box = { width: 320, height: 104, left: 34, right: 46, top: 8, bottom: 16 };

/**
 * A small chart of one run of figures, as a line, area or bars, with a line to hold them against.
 * @also line chart, bar chart, graph, trend, dashboard
 * @not one run of figures; several, or zoomed, is `Plot`.
 */
export function Chart({ title, values, labels, reference, unit = '', kind = 'line', digits = 0, colour = 'var(--mg-accent)', empty = 'No samples yet', ...motion }: ChartProps) {
  const [at, setAt] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  // Its drawing grows and shrinks with its box, and its words with it: told how much, the sheet keeps them at the least
  // any words are and makes them no larger than that for it.
  useLayoutEffect(() => {
    const drawn = svg.current!;
    const measure = () => drawn.clientWidth && drawn.style.setProperty('--mg-chart-scale', String(Math.min(drawn.clientWidth / BOX.width, drawn.clientHeight / BOX.height)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(drawn);
    return () => watch.disconnect();
  }, []);
  const n = values.length;
  const tween = useFigures(motion, [values, reference?.values ?? []], labels);
  const shown = tween.values[0] as number[];
  const scale = figureScale(tween, [...values, ...(reference?.values ?? [])], n, BOX);
  const line = kind === 'bars' ? '' : tween.line(linePath(shown, scale), 0, BOX.left, scale.y);
  const fmt = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? v.toFixed(digits) : '—');
  const last = values.at(-1);
  const hover = (event: PointerEvent) => {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    setAt(nearest(((event.clientX - box.left) / box.width) * BOX.width, n, BOX));
  };
  const x = (i: number) => (kind === 'bars' && n > 0 ? BOX.left + ((i + 0.5) / n) * (BOX.width - BOX.left - BOX.right) : scale.x(i));
  return (
    <figure class="mg-chart">
      <figcaption>
        <span>{title}</span>
        <b>
          {fmt(last)} <small>{unit}</small>
        </b>
      </figcaption>
      <svg ref={svg} viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={`${title}: ${fmt(last)} ${unit}`} onPointerMove={hover} onPointerLeave={() => setAt(null)}>
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line class="mg-chart-grid" x1={BOX.left} x2={BOX.width - BOX.right} y1={scale.y(tick)} y2={scale.y(tick)} />
            <text class="mg-chart-tick" x={BOX.left - 4} y={scale.y(tick) + 3} text-anchor="end">
              {Math.round(tick * 10) / 10}
            </text>
          </g>
        ))}
        {kind === 'area' && <path d={areaPath(line, scale.y(0))} fill={colour} fill-opacity={0.2} />}
        {kind === 'bars'
          ? barsOf(shown, scale, BOX).map((bar, i) => <rect key={i} x={bar.x} y={bar.y} width={bar.width} height={bar.height} rx={0.5} fill={colour} />)
          : <path d={line} fill="none" stroke={colour} stroke-width={2} stroke-linejoin="round" />}
        {reference && (
          <>
            <path class="mg-chart-reference" d={linePath(tween.values[1] as number[], scale)} fill="none" />
            {Number.isFinite(reference.values.at(-1)) && (
              <text class="mg-chart-tick" x={BOX.width - BOX.right + 4} y={scale.y(tween.values[1]!.at(-1)!) + 3}>
                {reference.name}
              </text>
            )}
          </>
        )}
        {n === 0 && (
          <text class="mg-chart-tick" x={BOX.width / 2} y={BOX.height / 2} text-anchor="middle">
            {empty}
          </text>
        )}
        {at !== null && n > 0 && (
          <g>
            <line class="mg-chart-cross" x1={x(at)} x2={x(at)} y1={BOX.top} y2={BOX.height - BOX.bottom} />
            {Number.isFinite(values[at]) && <circle cx={x(at)} cy={scale.y(shown[at]!)} r={3.5} fill={colour} />}
          </g>
        )}
      </svg>
      <div class="mg-chart-tip" hidden={at === null || n === 0}>
        {at !== null && n > 0 && `${labels?.[at] ?? `#${at + 1}`} · ${fmt(values[at])} ${unit}${reference ? ` · ${reference.name} ${fmt(reference.values[at])}` : ''}`}
      </div>
    </figure>
  );
}
