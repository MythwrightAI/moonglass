// A graph in Preact (decision 0032): things and their links on a canvas, laid out by forces a few steps a frame in the
// app's frames (never a loop of its own), then still: a canvas that draws nothing while nothing moves. Zoomed and
// panned by the keys and gestures every surface has (`navigate`); pointing at a thing lights it and its neighbours; a
// click or the arrows choose one (they go along its links to the nearest that lies their way), F frames it, Enter opens it.
// Kinds can be turned off and words searched for; the labels never cover one another. The rules are
// `src/core/graph.ts`.
//
//   <GraphCanvas app={app} source={graph} label="Workspace" onOpen={(node) => open(node)} />

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { GraphNode, GraphSource, GraphView, Point } from '../core/graph.ts';
import { hitAt, kept, labelsPlaced, linkedToward, neighboursOf, onScreen, placesOf } from '../core/graph.ts';
import type { LayoutRun } from '../core/graphrun.ts';
import { runLayout } from '../core/graphrun.ts';
import { DRAG_FROM } from '../core/drag.ts';
import { navigate } from '../nav/controller.ts';

/** A colour for each kind, in order of first meeting; the app may give its own. */
const COLOURS = ['#46e3ff', '#ff8a5b', '#9b8cff', '#5dffa8', '#ffd25b', '#ff6bb5', '#7ab8ff', '#c9d36b'];
/** How long the layout may take of a frame, in milliseconds, so the page stays answering while it lays out. */
const SLICE_MS = 8;

export interface GraphCanvasProps {
  app: MoonGlass;
  source: GraphSource;
  label: string;
  /** Enter, or a double press, on a thing. */
  onOpen?: (node: GraphNode) => void;
  /**
   * A thing chosen: a single press (each press, even of the one chosen), or the keyboard moving to it; null where the
   * choice is let go (Esc, a press on nothing). An app may open a drawer on it, keeping Enter for `onOpen`.
   */
  onChoose?: (node: GraphNode | null) => void;
  /** A kind's colour, where the board's own order of colours is not wanted. */
  colourOf?: (kind: string) => string;
  /** Whether the layout may run in a worker (where one can be had); on the page a slice of each frame where not. */
  worker?: boolean;
  /** Told the places once the layout has settled: to keep them, or for a check. */
  onSettled?: (places: ReadonlyMap<string, Point>) => void;
}

export function GraphCanvas({ app, source, label, onOpen, onChoose, colourOf, worker = true, onSettled }: GraphCanvasProps) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, redraw] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const state = useRef({ places: new Map<string, Point>(), run: null as LayoutRun | null, settled: false, view: { x: 0, y: 0, scale: 1 } as GraphView, fitted: false, hover: null as string | null, chosen: null as string | null, shown: new Set<string>() });
  const settledTold = useRef(onSettled);
  settledTold.current = onSettled;
  const nodes = source.nodes();
  const links = source.links();
  const kinds = [...new Set(nodes.map((one) => one.kind ?? ''))];
  const colour = (kind: string) => colourOf?.(kind) ?? COLOURS[Math.max(0, kinds.indexOf(kind)) % COLOURS.length]!;
  const neighbours = useRef(neighboursOf(links));
  const shown = kept(nodes, off.size ? new Set(kinds.filter((one) => !off.has(one))) : null, words);
  state.current.shown = shown;
  state.current.chosen = chosen;
  // Chosen and told: the app hears each choice, by a press or by the keys, as the node it is.
  const told = useRef({ onChoose, nodes });
  told.current = { onChoose, nodes };
  const choose = (id: string | null) => {
    setChosen(id);
    told.current.onChoose?.(id === null ? null : (told.current.nodes.find((one) => one.id === id) ?? null));
  };

  // A new graph lays out again from its first places.
  useEffect(() => {
    const lay = () => {
      const now = state.current;
      now.run?.stop();
      now.places = placesOf(source.nodes());
      now.run = runLayout({ places: now.places, links: source.links(), worker, moved: () => app.frames.invalidate() });
      now.settled = false;
      now.fitted = false;
      neighbours.current = neighboursOf(source.links());
      app.frames.invalidate();
      redraw((n) => n + 1);
    };
    lay();
    const unlisten = source.listen?.(lay);
    return () => {
      unlisten?.();
      state.current.run?.stop();
    };
  }, [source, worker]);

  useEffect(() => {
    const element = holder.current!;
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    const size = () => {
      const box = element.getBoundingClientRect();
      const ratio = Math.min(2, devicePixelRatio || 1);
      return { width: box.width, height: box.height, ratio };
    };
    const fit = () => {
      const { width, height } = size();
      const all = [...state.current.places.values()];
      if (!all.length || !width) return;
      const xs = all.map((one) => one.x);
      const ys = all.map((one) => one.y);
      const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const scale = Math.min(4, Math.max(0.05, Math.min((width - 60) / Math.max(1, right - left), (height - 60) / Math.max(1, bottom - top))));
      state.current.view = { x: (left + right) / 2, y: (top + bottom) / 2, scale };
    };
    // The layout, in a worker or a few steps a frame on the page, while it has steps left; the app's frames keep
    // going only while it has.
    const stopGoing = app.frames.keepGoing(() => !(state.current.run?.done() ?? true));
    const unframe = app.frames.onFrame(() => {
      const now = state.current;
      now.run?.frame(SLICE_MS);
      const done = now.run?.done() ?? true;
      // Where it was laid out, and why on the page, for a person's tools and the checks.
      element.dataset.layout = now.run?.where ?? 'page';
      if (now.run?.why) element.dataset.layoutWhy = now.run.why;
      else delete element.dataset.layoutWhy;
      if (!now.fitted || !done) fit();
      if (done) now.fitted = true;
      if (done && !now.settled) {
        now.settled = true;
        settledTold.current?.(now.places);
      }
      const { width, height, ratio } = size();
      if (surface.width !== Math.round(width * ratio) || surface.height !== Math.round(height * ratio)) {
        surface.width = Math.max(1, Math.round(width * ratio));
        surface.height = Math.max(1, Math.round(height * ratio));
      }
      draw(g, width, height, ratio);
    });
    const draw = (g2: CanvasRenderingContext2D, width: number, height: number, ratio: number) => {
      const now = state.current;
      g2.setTransform(ratio, 0, 0, ratio, 0, 0);
      g2.clearRect(0, 0, width, height);
      // Lines and words in the look's own ink, so a light look draws them dark.
      const ink = getComputedStyle(element).getPropertyValue('--mg-text').trim() || '#e4e4e4';
      const focus = now.hover ?? now.chosen;
      const lit = focus ? new Set([focus, ...(neighbours.current.get(focus) ?? [])]) : null;
      const at = (id: string) => onScreen(now.places.get(id)!, now.view, width, height);
      g2.lineWidth = 1;
      for (const link of source.links()) {
        if (!now.shown.has(link.from) || !now.shown.has(link.to) || !now.places.has(link.from) || !now.places.has(link.to)) continue;
        const on = lit && lit.has(link.from) && lit.has(link.to) && (link.from === focus || link.to === focus);
        g2.strokeStyle = ink;
        g2.globalAlpha = on ? 0.75 : lit ? 0.06 : 0.18;
        const a = at(link.from);
        const b = at(link.to);
        g2.beginPath();
        g2.moveTo(a.x, a.y);
        g2.lineTo(b.x, b.y);
        g2.stroke();
      }
      g2.globalAlpha = 1;
      const order: { id: string; label: string; at: Point }[] = [];
      for (const node of source.nodes()) {
        if (!now.shown.has(node.id) || !now.places.has(node.id)) continue;
        const p = at(node.id);
        const dim = lit && !lit.has(node.id);
        g2.globalAlpha = dim ? 0.25 : 1;
        g2.fillStyle = colour(node.kind ?? '');
        const r = node.id === now.chosen ? 6 : 4;
        g2.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2);
        if (node.id === now.chosen) {
          g2.strokeStyle = ink;
          g2.strokeRect(Math.round(p.x - r - 2) + 0.5, Math.round(p.y - r - 2) + 0.5, r * 2 + 3, r * 2 + 3);
        }
        g2.globalAlpha = 1;
        if (!lit || lit.has(node.id)) order.push({ id: node.id, label: node.label, at: p });
      }
      // The labels: the chosen and lit first, then the rest while they fit, none covering another.
      if (focus) order.sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
      g2.font = '11px system-ui, sans-serif';
      g2.textBaseline = 'middle';
      const zoomedOut = now.view.scale < 0.45 && !lit;
      for (const box of labelsPlaced(zoomedOut ? order.slice(0, 60) : order, (text) => g2.measureText(text).width)) {
        const text = order.find((one) => one.id === box.id)!.label;
        g2.fillStyle = ink;
        g2.globalAlpha = box.id === focus ? 1 : 0.8;
        // The chosen thing is drawn larger, with a ring: its label stands off it as far.
        g2.fillText(text, box.x + (box.id === now.chosen ? 4 : 0), box.y + 7);
      }
      g2.globalAlpha = 1;
    };
    const stopNav = navigate(app, element, {
      zoomBy: (factor, about) => {
        const { width, height } = size();
        const view = state.current.view;
        const p = about ?? { x: width / 2, y: height / 2 };
        const wx = view.x + (p.x - width / 2) / view.scale;
        const wy = view.y + (p.y - height / 2) / view.scale;
        const scale = Math.min(8, Math.max(0.02, view.scale * factor));
        state.current.view = { x: wx - (p.x - width / 2) / scale, y: wy - (p.y - height / 2) / scale, scale };
        state.current.fitted = true;
        app.frames.invalidate();
      },
      panBy: (dx, dy) => {
        const view = state.current.view;
        state.current.view = { ...view, x: view.x - dx / view.scale, y: view.y - dy / view.scale };
        state.current.fitted = true;
        app.frames.invalidate();
      },
      fit: () => (fit(), app.frames.invalidate()),
      // The arrows go along the chosen thing's links to the nearest that lies their way; with nothing chosen, the
      // thing nearest the middle is chosen first.
      nudge: (dx, dy) => {
        const now = state.current;
        if (!now.chosen) {
          const middle = now.view;
          let best: string | null = null;
          let far = Infinity;
          for (const id of now.shown) {
            const at = now.places.get(id);
            const d = at ? (at.x - middle.x) ** 2 + (at.y - middle.y) ** 2 : Infinity;
            if (d < far) [best, far] = [id, d];
          }
          choose(best);
          return best !== null;
        }
        const key = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : dy < 0 ? 'ArrowUp' : 'ArrowDown';
        const to = linkedToward(now.chosen, key, now.places, neighbours.current);
        if (to && now.shown.has(to)) choose(to);
        return true;
      },
      frameSelection: () => {
        const now = state.current;
        const at = now.chosen ? now.places.get(now.chosen) : undefined;
        if (!at) return;
        now.view = { ...now.view, x: at.x, y: at.y, scale: Math.max(now.view.scale, 1.2) };
        now.fitted = true;
        app.frames.invalidate();
      },
    });
    const watch = new ResizeObserver(() => app.frames.invalidate());
    watch.observe(element);
    // A look changed is drawn in its ink.
    const looks = new MutationObserver(() => app.frames.invalidate());
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-tier'] });
    app.frames.invalidate();
    return () => {
      stopGoing();
      unframe();
      stopNav();
      watch.disconnect();
      looks.disconnect();
    };
  }, [source]);

  // Drawn again as the choice, the filter or the words change.
  useEffect(() => app.frames.invalidate(), [chosen, words, off]);

  const pointAt = (event: PointerEvent | MouseEvent) => {
    const box = holder.current!.getBoundingClientRect();
    return hitAt({ x: event.clientX - box.left, y: event.clientY - box.top }, state.current.places, state.current.view, box.width, box.height, 9, state.current.shown);
  };
  const byId = new Map(nodes.map((one) => [one.id, one]));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && chosen && byId.get(chosen)) return (event.preventDefault(), event.stopPropagation(), onOpen?.(byId.get(chosen)!));
    if (event.key === 'Escape' && chosen) return (event.preventDefault(), event.stopPropagation(), choose(null));
  };
  // A press that became a pan is not a click on what it ended over.
  const pressed = useRef({ x: 0, y: 0 });
  const wasClick = (event: MouseEvent) => Math.hypot(event.clientX - pressed.current.x, event.clientY - pressed.current.y) < DRAG_FROM;
  const chosenNode = chosen ? byId.get(chosen) : undefined;
  return (
    <div class="mg-graph">
      <div class="mg-graph-tools">
        <input class="mg-input mg-graph-search" type="search" placeholder="Search" aria-label={`Search ${label}`} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        {kinds.map((kind) => (
          <button key={kind} type="button" class="mg-graph-kind" aria-pressed={!off.has(kind)} onClick={() => setOff((was) => (was.has(kind) ? new Set([...was].filter((one) => one !== kind)) : new Set([...was, kind])))}>
            <span class="mg-graph-swatch" style={{ background: colour(kind) }} />
            {kind || 'other'}
          </button>
        ))}
        <span class="mg-graph-count">
          {shown.size} of {nodes.length}
        </span>
      </div>
      <div
        ref={holder}
        class="mg-graph-surface"
        role="application"
        aria-label={`${label}: ${chosenNode ? `${chosenNode.label}, ${neighbours.current.get(chosenNode.id)?.size ?? 0} linked` : 'nothing chosen; the arrows choose'}`}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => {
          const hover = pointAt(event);
          if (hover !== state.current.hover) {
            state.current.hover = hover;
            app.frames.invalidate();
          }
        }}
        onPointerLeave={() => {
          state.current.hover = null;
          app.frames.invalidate();
        }}
        onPointerDown={(event) => (pressed.current = { x: event.clientX, y: event.clientY })}
        onClick={(event) => wasClick(event) && (pointAt(event) !== null || chosen !== null) && choose(pointAt(event))}
        onDblClick={(event) => {
          const hit = pointAt(event);
          if (hit && byId.get(hit)) onOpen?.(byId.get(hit)!);
        }}
      >
        <canvas ref={canvas} class="mg-graph-canvas" aria-hidden="true" />
        {chosenNode && (
          <p class="mg-graph-said" role="status">
            {chosenNode.label} · {chosenNode.kind} · {neighbours.current.get(chosenNode.id)?.size ?? 0} linked
          </p>
        )}
      </div>
    </div>
  );
}
