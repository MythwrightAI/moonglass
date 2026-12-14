// A chart of several series (decision 0039): lines, bars side by side, stacked bars or a scatter, on a linear or a
// logarithmic scale, drawn as SVG. Each series takes one of the look's eight colours and a shape; its legend entry
// turns it off and on (by pointer or keys). The pointer near a mark shows a tip with its value; a drag across picks a
// stretch of the labels to zoom to, and Reset (or a double click) goes back; the arrows walk the labels when the chart
// has the keyboard, the tip following. Series of different units stand in panels of their own, sharing the labels.
//
//   <Plot title="Station times" labels={hours} series={[{ name: 'Frame', values, unit: 'min' }]} kind="line" />

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Area, Point, Series } from '../core/plot.ts';
import { axisOf, barsOf, halvesAxis, labelsWritten, nearestMark, panelsOf, pathOf, rangeOf, SHAPES, stackTops, tickSaid, xOfLabel } from '../core/plot.ts';
import type { PlotKind, Shape } from '../core/plot.ts';

export interface PlotProps {
  title: string;
  /** The labels along the bottom, one for each value of a series (not used by a scatter). */
  labels?: readonly string[];
  series: readonly Series[];
  kind?: PlotKind;
  /** A logarithmic scale up the side. */
  log?: boolean;
  /** For a scatter: the points, each of a series. */
  points?: readonly Point[];
  /** Pixels (560 where none is said), or `fill`: the box's whole width, following it as it is resized (gap 69). */
  width?: number | 'fill';
  /** Pixels of a panel. */
  height?: number;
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
  /** For a scatter along a time or another measure: how an `x` is said, its lines along the bottom then written. */
  xSaid?: (x: number) => string;
  /** The app's own settings or tools, at the end of the row over it (gap 69). */
  tools?: ComponentChildren;
  /** The room round the drawing, where the usual (44, 12, 10, 24) is not wanted. */
  pad?: Partial<{ left: number; right: number; top: number; bottom: number }>;
}

const AREA_PAD = { left: 44, right: 12, top: 10, bottom: 24 };
const colourOf = (series: number) => `var(--mg-cat-${(series % 8) + 1})`;
const shapeOf = (series: number): Shape => SHAPES[series % SHAPES.length]!;

/** Where a scatter along a time writes its x: evenly from its first to its last, about 110 px apart. */
const xTicks = (low: number, high: number, width: number): number[] => {
  const count = Math.max(2, Math.floor(width / 110) + 1);
  return Array.from({ length: count }, (_, k) => low + ((high - low) * k) / (count - 1));
};

/** A mark's shape at (x, y), `r` across. */
function Mark({ shape, x, y, r, fill }: { shape: Shape; x: number; y: number; r: number; fill: string }) {
  if (shape === 'square') return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill={fill} />;
  if (shape === 'triangle') return <path d={`M${x},${y - r * 1.2}L${x + r * 1.1},${y + r * 0.8}L${x - r * 1.1},${y + r * 0.8}Z`} fill={fill} />;
  if (shape === 'diamond') return <path d={`M${x},${y - r * 1.3}L${x + r * 1.3},${y}L${x},${y + r * 1.3}L${x - r * 1.3},${y}Z`} fill={fill} />;
  return <circle cx={x} cy={y} r={r} fill={fill} />;
}

export function Plot({ title, labels = [], series, kind = 'line', log = false, points = [], width: asked = 560, height = 200, head = true, legend = 'buttons', ticks = 'auto', whole = false, tickUnit = false, labelsAt = 'three', xSaid, tools, pad: padGiven }: PlotProps) {
  const figure = useRef<HTMLElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  // The box's width, followed as it is resized, where the chart fills it.
  useLayoutEffect(() => {
    if (asked !== 'fill' || !figure.current) return;
    const element = figure.current;
    const measure = () => setBoxWidth(Math.floor(element.clientWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, [asked]);
  const width = asked === 'fill' ? boxWidth : asked;
  const AREA = { ...AREA_PAD, ...padGiven };
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [tip, setTip] = useState<{ panel: number; x: number; y: number; said: string } | null>(null);
  const [drag, setDrag] = useState<{ panel: number; from: number; to: number } | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const count = labels.length || Math.max(0, ...series.map((one) => one.values.length));
  const from = range?.from ?? 0;
  const to = range?.to ?? count;
  const shown = series.map((_, i) => i).filter((i) => !off.has(i));
  const panels = kind === 'scatter' ? [{ unit: series[0]?.unit ?? '', series: series.map((_, i) => i) }] : panelsOf(series);
  const area: Area = { left: AREA.left, top: AREA.top, width: Math.max(1, width - AREA.left - AREA.right), height: height - AREA.top - AREA.bottom };
  const toggle = (i: number) => setOff((was) => (was.has(i) ? new Set([...was].filter((one) => one !== i)) : new Set([...was, i])));

  const onKeyDown = (event: KeyboardEvent) => {
    if (kind === 'scatter') return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') setAt((was) => Math.max(from, Math.min(to - 1, (was ?? (event.key === 'ArrowRight' ? from - 1 : to)) + (event.key === 'ArrowRight' ? 1 : -1))));
    else if (event.key === 'Home') setAt(from);
    else if (event.key === 'End') setAt(to - 1);
    else if (event.key === 'Escape' && (range || at !== null)) (setRange(null), setAt(null));
    else return;
    event.preventDefault();
  };
  const atSaid = at === null ? '' : `${labels[at] ?? at + 1}: ${shown.map((i) => `${series[i]!.name} ${series[i]!.values[at] ?? '—'}${series[i]!.unit ? ` ${series[i]!.unit}` : ''}`).join(', ')}`;

  return (
    <figure ref={figure} class={`mg-plot${asked === 'fill' ? ' is-fill' : ''}`} aria-label={title}>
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
            <span class="mg-plot-legend" role="group" aria-label="Series">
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
          {range && (
            <button type="button" class="mg-plot-reset" onClick={() => setRange(null)}>
              Reset zoom
            </button>
          )}
          {tools && <span class="mg-plot-tools">{tools}</span>}
        </figcaption>
      )}
      <p class="mg-plot-said" role="status" aria-live="polite">
        {atSaid}
      </p>
      {width > 0 && panels.map((panel, p) => {
        const inPanel = panel.series.filter((i) => !off.has(i));
        const barred = kind === 'bars' ? inPanel.filter((i) => series[i]!.draw !== 'dot') : inPanel;
        const dotted = kind === 'bars' ? inPanel.filter((i) => series[i]!.draw === 'dot') : [];
        const values = kind === 'stacked' ? stackTops(inPanel.map((i) => series[i]!), count).slice(from, to) : kind === 'scatter' ? points.filter((one) => inPanel.includes(one.series)).map((one) => one.y) : inPanel.flatMap((i) => series[i]!.values.slice(from, to).filter((v): v is number => v !== null));
        const axis = ticks === 'halves' && !log ? halvesAxis(values, whole) : axisOf(values, log);
        // A scatter along a time is placed from its first x to its last; one by numbers from nothing, as before.
        const xs = points.map((one) => one.x);
        const [xLow, xHigh] = [Math.min(...xs), Math.max(...xs)];
        const xAxis = kind === 'scatter' ? (xSaid ? { at: (x: number) => (x - xLow) / (xHigh - xLow || 1) } : axisOf(xs)) : null;
        const unitOf = (i: number) => (series[i]!.unit ? ` ${series[i]!.unit}` : '');
        const yOf = (value: number) => area.top + (1 - axis.at(value)) * area.height;
        const marks: { x: number; y: number; said: string }[] = [];
        let body: preact.JSX.Element[] = [];
        if (kind === 'bars' || kind === 'stacked') {
          const bars = barsOf(barred.map((i) => series[i]!), from, to, axis, area, kind === 'stacked');
          body = bars.map((bar) => {
            const s = barred[bar.series]!;
            marks.push({ x: bar.x + bar.width / 2, y: bar.y, said: `${series[s]!.name}, ${labels[bar.index] ?? bar.index + 1}: ${tickSaid(bar.value)}${series[s]!.unit ? ` ${series[s]!.unit}` : ''}` });
            return <rect key={`${s}-${bar.index}`} class="mg-plot-bar" x={bar.x} y={bar.y} width={bar.width} height={bar.height} fill={colourOf(s)} />;
          });
          // A series drawn as dots stands over the middle of each label's bars (gap 66).
          for (const s of dotted) {
            for (let i = from; i < to; i += 1) {
              const value = series[s]!.values[i];
              if (value === null || value === undefined || value <= 0) continue;
              // The middle of the bars drawn, each a pixel narrower than its share of the slot.
              const x = area.left + ((i - from + 0.5) / Math.max(1, to - from)) * area.width - (barred.length ? 0.5 : 0);
              marks.push({ x, y: yOf(value), said: `${series[s]!.name}, ${labels[i] ?? i + 1}: ${tickSaid(value)}${unitOf(s)}` });
              body.push(<circle key={`${s}-${i}`} class="mg-plot-dot" cx={x} cy={yOf(value)} r={3.5} fill={colourOf(s)} />);
            }
          }
        } else if (kind === 'scatter') {
          body = points
            .filter((one) => inPanel.includes(one.series))
            .map((one, k) => {
              const x = area.left + xAxis!.at(one.x) * area.width;
              const y = yOf(one.y);
              marks.push({ x, y, said: `${one.label ?? series[one.series]!.name}: ${tickSaid(one.x)}, ${tickSaid(one.y)}` });
              return <Mark key={k} shape={shapeOf(one.series)} x={x} y={y} r={3.5} fill={colourOf(one.series)} />;
            });
        } else {
          body = inPanel.flatMap((s) => {
            const values = series[s]!.values;
            const dots: preact.JSX.Element[] = [];
            for (let i = from; i < to; i += 1) {
              const value = values[i];
              if (value === null || value === undefined || (log && value <= 0)) continue;
              const x = xOfLabel(i, from, to, area);
              marks.push({ x, y: yOf(value), said: `${series[s]!.name}, ${labels[i] ?? i + 1}: ${tickSaid(value)}${series[s]!.unit ? ` ${series[s]!.unit}` : ''}` });
              // A value with none beside it is a dot however many labels there are: no line reaches it (a sparse trend).
              const alone = (values[i - 1] ?? null) === null && (values[i + 1] ?? null) === null;
              if (to - from <= 40 || alone) dots.push(<Mark key={`${s}-${i}`} shape={shapeOf(s)} x={x} y={yOf(value)} r={2.5} fill={colourOf(s)} />);
            }
            return [<path key={`line-${s}`} class="mg-plot-line" d={pathOf(values, from, to, axis, area)} stroke={colourOf(s)} />, ...dots];
          });
        }
        const lineAt = at !== null && kind !== 'scatter' ? (kind === 'line' ? xOfLabel(at, from, to, area) : area.left + ((at - from + 0.5) / Math.max(1, to - from)) * area.width) : null;
        return (
          <svg
            key={panel.unit || p}
            class="mg-plot-panel"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            tabindex={p === 0 ? 0 : -1}
            aria-label={`${title}${panel.unit ? `, in ${panel.unit}` : ''}: the arrows walk the labels, a drag zooms`}
            onKeyDown={onKeyDown}
            onPointerMove={(event) => {
              const box = (event.currentTarget as SVGElement).getBoundingClientRect();
              const px = ((event.clientX - box.left) / box.width) * width;
              const py = ((event.clientY - box.top) / box.height) * height;
              if (drag && drag.panel === p) setDrag({ ...drag, to: px });
              const near = nearestMark(marks, px, py);
              setTip(near === null ? null : { panel: p, x: marks[near]!.x, y: marks[near]!.y, said: marks[near]!.said });
            }}
            onPointerLeave={() => setTip(null)}
            onPointerDown={(event) => {
              if (kind === 'scatter') return;
              const box = (event.currentTarget as SVGElement).getBoundingClientRect();
              const px = ((event.clientX - box.left) / box.width) * width;
              setDrag({ panel: p, from: px, to: px });
              (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
            }}
            onPointerUp={() => {
              if (drag) {
                const next = rangeOf(drag.from, drag.to, from, to, area);
                if (next) setRange(next);
              }
              setDrag(null);
            }}
            onDblClick={() => setRange(null)}
          >
            {axis.ticks.map((tick) => (
              <g key={tick} class="mg-plot-tick">
                <line x1={area.left} x2={area.left + area.width} y1={yOf(tick)} y2={yOf(tick)} />
                <text x={area.left - 6} y={yOf(tick)} text-anchor="end" dominant-baseline="middle">
                  {tickSaid(tick)}
                  {tickUnit ? panel.unit : ''}
                </text>
              </g>
            ))}
            {panel.unit && !tickUnit && (
              <text class="mg-plot-unit" x={area.left + 6} y={area.top + 12}>
                {panel.unit}
              </text>
            )}
            {kind === 'scatter' && xSaid && points.length > 0 && (
              <g class="mg-plot-labels">
                {xTicks(xLow, xHigh, area.width).map((x, k, all) => (
                  <text key={k} x={area.left + xAxis!.at(x) * area.width} y={height - 6} text-anchor={k === 0 ? 'start' : k === all.length - 1 ? 'end' : 'middle'}>
                    {xSaid(x)}
                  </text>
                ))}
              </g>
            )}
            {kind !== 'scatter' && to - from > 0 && (
              <g class="mg-plot-labels">
                {labelsWritten(to - from, labelsAt, area.width).map((at) => at + from).map((i, k, all) => (
                  <text key={i} x={kind === 'line' ? xOfLabel(i, from, to, area) : area.left + ((i - from + 0.5) / (to - from)) * area.width} y={height - 6} text-anchor={all.length > 1 && k === 0 ? 'start' : all.length > 1 && k === all.length - 1 ? 'end' : 'middle'}>
                    {labels[i] ?? i + 1}
                  </text>
                ))}
              </g>
            )}
            {body}
            {lineAt !== null && <line class="mg-plot-at" x1={lineAt} x2={lineAt} y1={area.top} y2={area.top + area.height} />}
            {drag && drag.panel === p && <rect class="mg-plot-drag" x={Math.min(drag.from, drag.to)} y={area.top} width={Math.abs(drag.to - drag.from)} height={area.height} />}
            {tip && tip.panel === p && (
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
    </figure>
  );
}
