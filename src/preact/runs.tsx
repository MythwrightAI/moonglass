// A run's views (decision 0085): its steps as a row of boxes with arrows between them, each lit by its state, a press
// choosing one and the arrows along them; and its steps as a graph laid out left to right in the order they ran, each
// node its mark, name, action and time, the list of them beside it, choosing in one choosing in the other. The graph's
// canvas is a `ZoomArea`, so it has the keys and gestures every surface has, and it fits what is drawn until the person
// moves it. The rules are `core/runs.ts`.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { NodeSize, RunStep, StepNeed } from '../core/runs.ts';
import { clipWords, edgePath, isQuiet, layOutRun, NODE_SIZE, nodeAt, runExtent, stateSaid, stepAlong, tookOf, tookSaid } from '../core/runs.ts';
import { tooltip } from '../core/tooltip.ts';
import { ZoomArea } from '../nav/zoomarea.ts';
import { IconButton } from './head.tsx';

const nameOf = (step: RunStep) => step.name ?? step.id;

/**
 * A step's mark of how it stands: a dot, filled when it ended, failed or runs, dashed where it never ran.
 * @helper
 */
export function StepMark({ state }: { state: RunStep['state'] }) {
  return <span class="mg-step-mark" data-state={state} role="img" aria-label={stateSaid(state)} />;
}

/** Moves the keyboard to the button of `id` inside `box`, by its `data-step`. */
const focusStep = (box: HTMLElement | null, id: string) => box?.querySelector<HTMLElement>(`[data-step="${CSS.escape(id)}"]`)?.focus();

export interface StepRowProps {
  steps: readonly RunStep[];
  label: string;
  /** The step chosen, marked; the app's. */
  chosen?: string | null;
  /** A step pressed, or Enter or Space on it. */
  onChoose?: (id: string) => void;
}

/** A run's steps as a row of boxes with arrows between them; ← → Home End along them, a press choosing one. */
export function StepRow({ steps, label, chosen = null, onChoose }: StepRowProps) {
  const row = useRef<HTMLOListElement>(null);
  const [at, setAt] = useState<string | null>(null);
  const stop = at && steps.some((one) => one.id === at) ? at : chosen && steps.some((one) => one.id === chosen) ? chosen : (steps[0]?.id ?? null);
  const keyed = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const from = steps.findIndex((one) => one.id === (event.target as HTMLElement).dataset.step);
    const to = stepAlong(steps.length, from < 0 ? null : from, event.key);
    if (to === null) return;
    event.preventDefault();
    setAt(steps[to]!.id);
    focusStep(row.current, steps[to]!.id);
  };
  return (
    <ol class="mg-step-row" ref={row} aria-label={label} onKeyDown={keyed}>
      {steps.map((step, k) => (
        <li key={step.id} class="mg-step-box" data-state={step.state}>
          {k > 0 && (
            <span class="mg-step-arrow" aria-hidden="true">
              →
            </span>
          )}
          <button
            type="button"
            class={`mg-step-press${step.id === chosen ? ' is-chosen' : ''}`}
            data-step={step.id}
            aria-current={step.id === chosen || undefined}
            aria-label={`${nameOf(step)}: ${stateSaid(step.state)}`}
            tabIndex={step.id === stop ? 0 : -1}
            onFocus={() => setAt(step.id)}
            onClick={() => onChoose?.(step.id)}
            {...tooltip(`${nameOf(step)}: ${stateSaid(step.state)}`)}
          >
            <StepMark state={step.state} />
            <span class="mg-step-words">{nameOf(step)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export interface RunGraphProps {
  app: MoonGlass;
  steps: readonly RunStep[];
  /** What each step needs, where the app knows; else the run's times lay it out. */
  needs?: readonly StepNeed[];
  label: string;
  /** Now, for what still runs; the clock's where not given. */
  now?: number;
  chosen?: string | null;
  /** A step chosen in the list or the graph; Enter on it, or a press. */
  onChoose?: (id: string) => void;
  /** A node's size and the room between them. */
  size?: NodeSize;
  /** Said where the run has no steps. */
  empty?: ComponentChildren;
}

/**
 * A run's steps as a graph from left to right in the order they ran, with their list beside it.
 * @also pipeline, workflow, jobs, build steps
 */
export function RunGraph({ app, steps, needs = [], label, now: given, chosen: asked, onChoose, size = NODE_SIZE, empty }: RunGraphProps) {
  const now = given ?? Date.now();
  const layout = useMemo(() => layOutRun(steps, needs, now), [steps, needs, now]);
  const [own, setOwn] = useState<string | null>(null);
  const chosen = asked !== undefined ? asked : own;
  const choose = (id: string) => {
    setOwn(id);
    onChoose?.(id);
  };
  const list = useRef<HTMLOListElement>(null);
  const keyed = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key === 'ArrowRight' || event.key === 'ArrowLeft' ? '' : event.key;
    const from = steps.findIndex((one) => one.id === (event.target as HTMLElement).dataset.step);
    const to = stepAlong(steps.length, from < 0 ? null : from, key);
    if (to === null) return;
    event.preventDefault();
    choose(steps[to]!.id);
    focusStep(list.current, steps[to]!.id);
  };
  if (!steps.length) return <p class="mg-run-graph-none">{empty ?? 'It has no steps yet.'}</p>;
  const stop = chosen && steps.some((one) => one.id === chosen) ? chosen : steps[0]!.id;
  return (
    <div class="mg-run-graph">
      <ol class="mg-run-list" ref={list} aria-label={`${label}: its steps`} onKeyDown={keyed}>
        {steps.map((step) => (
          <li key={step.id} class="mg-run-list-item" data-state={step.state}>
            <button type="button" class={`mg-run-list-line${step.id === chosen ? ' is-chosen' : ''}`} data-step={step.id} aria-current={step.id === chosen || undefined} tabIndex={step.id === stop ? 0 : -1} onClick={() => choose(step.id)} {...tooltip(`${nameOf(step)}: ${stateSaid(step.state)}`)}>
              <StepMark state={step.state} />
              <span class="mg-run-list-name">{nameOf(step)}</span>
              <span class="mg-run-list-took">{tookSaid(tookOf(step, now))}</span>
            </button>
          </li>
        ))}
      </ol>
      <RunCanvas app={app} steps={steps} layout={layout} chosen={chosen} onChoose={choose} label={label} now={now} size={size} />
    </div>
  );
}

function RunCanvas({ app, steps, layout, chosen, onChoose, label, now, size }: { app: MoonGlass; steps: readonly RunStep[]; layout: ReturnType<typeof layOutRun>; chosen: string | null; onChoose: (id: string) => void; label: string; now: number; size: NodeSize }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const area = useRef<ZoomArea | null>(null);
  const extent = runExtent(layout, size);
  const bounds = useRef(extent);
  bounds.current = extent;
  const choosing = useRef(onChoose);
  choosing.current = onChoose;
  // Moved by the person, it stays where they put it; until then it fits what is drawn as steps come.
  const moved = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [fitted, setFitted] = useState(true);
  useEffect(() => {
    const zoomed = new ZoomArea(app, frame.current!, content.current!, {
      bounds: () => ({ x: 0, y: 0, ...bounds.current }),
      fitMost: 1,
      fitLeast: 0.5,
      pick: (id) => id && choosing.current(id),
      viewed: (view) => {
        const fit = area.current?.fitView() ?? view;
        moved.current = !fit || Math.abs(fit.scale - view.scale) > 1e-3 || Math.abs(fit.x - view.x) > 0.5 || Math.abs(fit.y - view.y) > 0.5;
        setZoom(view.scale);
        setFitted(!moved.current);
      },
      limits: { min: 0.2, max: 3 },
    });
    area.current = zoomed;
    return () => zoomed.dispose();
  }, []);
  useLayoutEffect(() => {
    if (!moved.current) area.current?.fit();
  }, [layout.columns, layout.rows]);

  const byId = new Map(steps.map((one) => [one.id, one]));
  const inColumn = new Map<number, number>();
  for (const one of layout.placed) inColumn.set(one.column, (inColumn.get(one.column) ?? 0) + 1);
  const at = new Map(layout.placed.map((one) => [one.id, nodeAt(one, inColumn.get(one.column)!, layout.rows, size)]));
  return (
    <div class="mg-run-canvas" ref={frame} tabIndex={0} role="group" aria-label={`${label}: its steps as a graph. Drag or the arrows to pan, Ctrl and the wheel to zoom, 0 to fit`} data-fitted={fitted ? '' : undefined}>
      <div class="mg-run-canvas-content" ref={content} style={{ width: `${extent.width}px`, height: `${extent.height}px` }}>
        <svg class="mg-run-edges" width={extent.width} height={extent.height} aria-hidden="true">
          {layout.edges.map((edge) => {
            const from = at.get(edge.from);
            const to = at.get(edge.to);
            if (!from || !to) return null;
            return <path key={`${edge.from}>${edge.to}`} class={`mg-run-edge${byId.get(edge.to)?.state === 'not-run' ? ' is-never' : ''}`} data-from={edge.from} data-to={edge.to} d={edgePath(from, to, size)} />;
          })}
        </svg>
        {layout.placed.map((one) => {
          const step = byId.get(one.id)!;
          const place = at.get(one.id)!;
          return (
            <button
              key={one.id}
              type="button"
              class={`mg-run-node${one.id === chosen ? ' is-chosen' : ''}`}
              data-node={one.id}
              data-drag={one.id}
              data-state={step.state}
              tabIndex={-1}
              aria-label={`${nameOf(step)}: ${stateSaid(step.state)}`}
              style={{ transform: `translate(${place.x}px, ${place.y}px)`, width: `${size.width}px`, height: `${size.height}px` }}
              onClick={() => onChoose(one.id)}
            >
              <span class="mg-run-node-head">
                <StepMark state={step.state} />
                <span class="mg-run-node-name">{clipWords(nameOf(step), 22)}</span>
              </span>
              <span class="mg-run-node-foot">
                <span class="mg-run-node-action">{clipWords(step.action ?? (isQuiet(step.state) ? stateSaid(step.state).toLowerCase() : ''), 18)}</span>
                <span class="mg-run-node-took">{tookSaid(tookOf(step, now))}</span>
              </span>
            </button>
          );
        })}
      </div>
      {/* Its own presses: the canvas would take them as the start of a pan. */}
      <div class="mg-run-canvas-tools" onPointerDown={(event) => event.stopPropagation()}>
        <IconButton label="Zoom out" icon="minus" keys="-" onPress={() => area.current?.zoomBy(0.8)} />
        <span class="mg-run-canvas-zoom" aria-label="Zoom">
          {Math.round(zoom * 100)}%
        </span>
        <IconButton label="Zoom in" icon="plus" keys="=" onPress={() => area.current?.zoomBy(1.25)} />
        <IconButton label="Fit the graph" icon="expand" keys="0" onPress={() => area.current?.fit()} />
      </div>
    </div>
  );
}
