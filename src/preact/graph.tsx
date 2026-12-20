// A graph in Preact (decision 0032): things and their links on a canvas, laid out by forces a few steps a frame in the
// app's frames (never a loop of its own), then still: a canvas that draws nothing while nothing moves. Zoomed and
// panned by the keys and gestures every surface has (`navigate`); pointing at a thing lights it and its neighbours; a
// click or the arrows choose one (they go along its links to the nearest that lies their way), F frames it, Enter opens it.
// Kinds can be turned off and words searched for; the labels never cover one another. The rules are
// `src/core/graph.ts`; a frame is drawn by `graphpaint.ts`.
//
// Its options draw it as Mythwright's graph (gap 65), the usual kept where none is given: the app's own head with the
// kit's row of tools hidden (`tools={false}`, the app keeping `words` and `hidden`), a boxed stage with a status line
// at its foot (`look="boxed"`, `status`), round dots sized by their links with titles under them (`marks="dots"`,
// `titles="under"`), the forces tuned (`forces`), and three dimensions through the three module (`dims={3}`, `deep`).
//
//   <GraphCanvas app={app} source={graph} label="Workspace" onOpen={(node) => open(node)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { GraphDeep, GraphDeepHandle, GraphNode, GraphSource, GraphView, LayoutForces, Point } from '../core/graph.ts';
import { dotRadius, hitAt, inkOf, kept, linkedToward, neighboursOf, placesOf } from '../core/graph.ts';
import type { LayoutRun } from '../core/graphrun.ts';
import { runLayout } from '../core/graphrun.ts';
import { DRAG_FROM } from '../core/drag.ts';
import { navigate } from '../nav/controller.ts';
import { roomOf, underBody } from '../nav/room.ts';
import { GraphMotion } from './graphmotion.ts';
import { moving } from './figuremotion.ts';
import { markRadius, paintGraph } from './graphpaint.ts';

/** A colour for each kind, in order of first meeting: the look's own eight; the app may give its own. */
const COLOURS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--mg-cat-${n})`);
/** How long the layout may take of a frame, in milliseconds, so the page stays answering while it lays out. */
const SLICE_MS = 8;
/** Up to how many things every title is written in three dimensions; past it, the most linked (`NAMED`) and the chosen. */
const ALL_NAMED = 12;
const NAMED = 10;

export interface GraphCanvasProps {
  /** Fade changed nodes and settle the others in the two-dimensional view. */
  glide?: boolean;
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
  /**
   * A kind's colour, where the board's own order of colours is not wanted: an ink, or a look's token as
   * `var(--mg-record)`, read from the page as it is drawn so the graph follows the look.
   */
  colourOf?: (kind: string) => string;
  /** Whether the layout may run in a worker (where one can be had); on the page a slice of each frame where not. */
  worker?: boolean;
  /** Told the places once the layout has settled: to keep them, or for a check. */
  onSettled?: (places: ReadonlyMap<string, Point>) => void;
  /** The kit's row of tools over the stage (a search, the kinds, a count); false where the app draws its own head. */
  tools?: boolean;
  /** The words the things are filtered by, where the app keeps them (its own filter box). */
  words?: string;
  /** The kinds turned off, where the app keeps them (its own toggles). */
  hidden?: ReadonlySet<string>;
  /** `boxed`: the stage a box on the page's ground with a status line at its foot (`status`). */
  look?: 'plain' | 'boxed';
  /** What the boxed stage's status line says: of the thing chosen, or of none. How it is moved, and the chosen thing, where not given. */
  status?: (chosen: GraphNode | null) => ComponentChildren;
  /** A thing's mark: a small square (the usual), or a round dot sized by its links. */
  marks?: 'squares' | 'dots';
  /** A thing's title: beside its mark (the usual), or under it. */
  titles?: 'beside' | 'under';
  /** The layout's forces, where the kit's usual are not wanted (a smaller `spacing` and `push` for a tighter one). */
  forces?: Partial<LayoutForces>;
  /** Drawn flat (the usual) or in three dimensions, by `deep`. */
  dims?: 2 | 3;
  /** The painter of three dimensions, loaded as first asked for: `() => import('moonglass/three').then((m) => m.graphIn3d)`. */
  deep?: () => Promise<GraphDeep>;
  /** The app's small mark at the right of a boxed stage's foot, quiet, as Mythwright's graph has its sign there (gap 97). */
  mark?: ComponentChildren;
  /** Drawn over the stage, as an app's mark in its corner. */
  children?: ComponentChildren;
}

/**
 * A network of things and their links laid out by forces: zoomed, panned, searched, one lit with its neighbours.
 * @panel
 * @also network, nodes and edges, relations, mindmap, links between things
 * @not things and their links; not a chart of figures (`Plot`), and not a surface to draw on.
 */
export function GraphCanvas(props: GraphCanvasProps) {
  const { app, source, label, onOpen, onChoose, colourOf, worker = true, onSettled, tools = true, look = 'plain', status, marks = 'squares', titles = 'beside', forces, dims = 2, deep, mark, children } = props;
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const deepInto = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [ownWords, setWords] = useState('');
  const [ownOff, setOff] = useState<ReadonlySet<string>>(new Set());
  const [deepSaid, setDeepSaid] = useState<string | null>(null);
  const words = props.words ?? ownWords;
  const off = props.hidden ?? ownOff;
  const state = useRef({ places: new Map<string, Point>(), run: null as LayoutRun | null, settled: false, view: { x: 0, y: 0, scale: 1 } as GraphView, fitted: false, hover: null as string | null, chosen: null as string | null, shown: new Set<string>(), deep: null as GraphDeepHandle | null });
  const displayed = useRef<ReadonlyMap<string, Point> | null>(null);
  const settledTold = useRef(onSettled);
  settledTold.current = onSettled;
  const nodes = source.nodes();
  const links = source.links();
  const kinds = [...new Set(nodes.map((one) => one.kind ?? ''))];
  // A look's token as an ink is read from the page where the graph stands (a canvas cannot read `var()`).
  const colour = (kind: string) => {
    const ink = colourOf?.(kind) ?? COLOURS[Math.max(0, kinds.indexOf(kind)) % COLOURS.length]!;
    if (!ink.startsWith('var(')) return ink;
    const css = getComputedStyle(holder.current ?? document.documentElement);
    return inkOf(ink, (name) => css.getPropertyValue(name));
  };
  const neighbours = useRef(neighboursOf(links));
  const shown = kept(nodes, off.size ? new Set(kinds.filter((one) => !off.has(one))) : null, words);
  state.current.shown = shown;
  state.current.chosen = chosen;
  // What a frame is drawn with, read in the frame: the options as they are now.
  const drawing = useRef({ colour, marks, titles, glide: props.glide });
  drawing.current = { colour, marks, titles, glide: props.glide };
  // Chosen and told: the app hears each choice, by a press or by the keys, as the node it is.
  const told = useRef({ onChoose, onOpen, nodes });
  told.current = { onChoose, onOpen, nodes };
  const choose = (id: string | null) => {
    setChosen(id);
    told.current.onChoose?.(id === null ? null : (told.current.nodes.find((one) => one.id === id) ?? null));
  };
  const forcesKey = JSON.stringify(forces ?? {});

  // A new graph (or new forces, or a change of dimensions) lays out again from its first places.
  useEffect(() => {
    const lay = () => {
      const now = state.current;
      now.run?.stop();
      now.places = placesOf(source.nodes(), dims);
      now.run = runLayout({ places: now.places, links: source.links(), worker, forces, dims, moved: () => (app.frames.invalidate(), now.deep?.moved()) });
      now.settled = false;
      now.fitted = false;
      neighbours.current = neighboursOf(source.links());
      app.frames.invalidate();
      now.deep?.moved();
      redraw((n) => n + 1);
    };
    lay();
    const unlisten = source.listen?.(lay);
    return () => {
      unlisten?.();
      state.current.run?.stop();
    };
  }, [source, worker, forcesKey, dims]);

  // The layout, in a worker or a few steps a frame on the page, while it has steps left; the app's frames keep going
  // only while it has. Drawn flat on the canvas, or told to the painter of three dimensions.
  useEffect(() => {
    const element = holder.current!;
    const stopGoing = app.frames.keepGoing(() => !(state.current.run?.done() ?? true));
    const settle = () => {
      const now = state.current;
      now.run?.frame(SLICE_MS);
      const done = now.run?.done() ?? true;
      // Where it was laid out, and why on the page, for a person's tools and the checks.
      element.dataset.layout = now.run?.where ?? 'page';
      if (now.run?.why) element.dataset.layoutWhy = now.run.why;
      else delete element.dataset.layoutWhy;
      if (done && !now.settled) {
        now.settled = true;
        settledTold.current?.(now.places);
      }
      return done;
    };
    if (dims === 3) return deepStage(element, settle, stopGoing);
    return flatStage(element, settle, stopGoing);
  }, [source, dims]);

  const flatStage = (element: HTMLDivElement, settle: () => boolean, stopGoing: () => void) => {
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    // The room inside the stage's border, which the canvas fills.
    const size = () => {
      const box = element.getBoundingClientRect();
      const ratio = Math.min(2, devicePixelRatio || 1);
      return { width: box.width - element.clientLeft * 2, height: box.height - element.clientTop * 2, ratio };
    };
    // The room no panel covers, where the dock's panels lie over the graph (decision 0164): its size, and how far its
    // middle stands from the stage's, in the stage's pixels.
    const roomNow = () => {
      const { width, height } = size();
      if (!underBody(element)) return { width, height, dx: 0, dy: 0 };
      const room = roomOf(element);
      return { width: room.width, height: room.height, dx: room.x - element.clientLeft + room.width / 2 - width / 2, dy: room.y - element.clientTop + room.height / 2 - height / 2 };
    };
    const fit = () => {
      const { width, height, dx, dy } = roomNow();
      const all = [...state.current.places.values()];
      if (!all.length || !width) return;
      const xs = all.map((one) => one.x);
      const ys = all.map((one) => one.y);
      const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      // Titles under dots take room below and either side of the things at the edges.
      const room = drawing.current.titles === 'under' ? 96 : 60;
      const scale = Math.min(drawing.current.marks === 'dots' ? 3 : 4, Math.max(0.05, Math.min((width - room) / Math.max(1, right - left), (height - room) / Math.max(1, bottom - top))));
      state.current.view = { x: (left + right) / 2 - dx / scale, y: (top + bottom) / 2 - dy / scale, scale };
    };
    let motion: GraphMotion | undefined;
    let animating = false;
    const rest = app.frames.keepGoing(() => animating);
    const unframe = app.frames.onFrame((dt, time) => {
      const now = state.current;
      const done = settle();
      if (!now.fitted || !done) fit();
      if (done) now.fitted = true;
      const { width, height, ratio } = size();
      if (surface.width !== Math.round(width * ratio) || surface.height !== Math.round(height * ratio)) {
        surface.width = Math.max(1, Math.round(width * ratio));
        surface.height = Math.max(1, Math.round(height * ratio));
      }
      // Where the view stands, for a person's tools and the checks: its middle in the layout and its scale.
      const said = `${now.view.x.toFixed(2)} ${now.view.y.toFixed(2)} ${now.view.scale.toFixed(4)}`;
      if (element.dataset.view !== said) element.dataset.view = said;
      // Lines and words in the look's own ink, so a light look draws them dark; titles in its quieter ink, edged in the ground.
      const css = getComputedStyle(element);
      const { colour: colourOf, marks: marksNow, titles: titlesNow } = drawing.current;
      // Each kind's ink read once a frame.
      const inks = new Map<string, string>();
      const colourNow = (kind: string) => inks.get(kind) ?? (inks.set(kind, colourOf(kind)), inks.get(kind)!);
      const links = source.links();
      const nodes = source.nodes();
      const allowed = moving(app);
      if (!allowed || !drawing.current.glide) motion = undefined;
      else motion ??= new GraphMotion();
      const change = motion?.frame(nodes, now.places, now.view, now.shown, dt);
      displayed.current = change?.active ? change.places : null;
      const flow = allowed && links.some(link => link.flow && now.shown.has(link.from) && now.shown.has(link.to));
      animating = Boolean(change?.active || flow);
      paintGraph(g, width, height, ratio, {
        nodes: change?.nodes ?? nodes,
        links,
        places: change?.places ?? now.places,
        view: now.view,
        shown: change?.shown ?? now.shown,
        alpha: change?.alpha,
        phase: flow ? (time % 1200) / 1200 : undefined,
        neighbours: neighbours.current,
        hover: now.hover,
        chosen: now.chosen,
        colour: colourNow,
        marks: marksNow,
        titles: titlesNow,
        ink: css.getPropertyValue('--mg-text').trim() || '#e4e4e4',
        dim: css.getPropertyValue('--mg-dim').trim() || '#a0a0a0',
        ground: css.backgroundColor && css.backgroundColor !== 'rgba(0, 0, 0, 0)' ? css.backgroundColor : css.getPropertyValue('--mg-bg').trim() || '#000',
      });
    });
    const stopNav = navigate(app, element, {
      zoomBy: (factor, about) => {
        const { width, height } = size();
        const view = state.current.view;
        const middle = roomNow();
        const p = about ?? { x: width / 2 + middle.dx, y: height / 2 + middle.dy };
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
      nudge: (dx, dy) => nudged(dx, dy, state.current.places, state.current.view),
      frameSelection: () => {
        const now = state.current;
        const at = now.chosen ? now.places.get(now.chosen) : undefined;
        if (!at) return;
        const { dx, dy } = roomNow();
        const scale = Math.max(now.view.scale, 1.2);
        now.view = { x: at.x - dx / scale, y: at.y - dy / scale, scale };
        now.fitted = true;
        app.frames.invalidate();
      },
    });
    const watch = new ResizeObserver(() => app.frames.invalidate());
    watch.observe(element);
    // A look changed is drawn in its ink.
    const looks = new MutationObserver(() => app.frames.invalidate());
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'data-tier', 'data-motion'] });
    app.frames.invalidate();
    return () => {
      stopGoing();
      unframe();
      rest();
      stopNav();
      watch.disconnect();
      looks.disconnect();
    };
  };

  // Three dimensions: the painter loaded as first asked for, mounted into the stage, told as the places move; fitted
  // once the layout has settled. The arrows go by where each is seen.
  const deepStage = (element: HTMLDivElement, settle: () => boolean, stopGoing: () => void) => {
    let gone = false;
    let handle: GraphDeepHandle | null = null;
    const unframe = app.frames.onFrame(() => {
      const done = settle();
      if (handle && done && !state.current.fitted) {
        state.current.fitted = true;
        handle.home();
      }
    });
    // Titles laid over the scene stand where they fall, so only a few are written: the most linked and the chosen.
    const named = (() => {
      const all = source.nodes();
      if (all.length <= ALL_NAMED) return () => true;
      const most = new Set([...all].sort((a, b) => (neighbours.current.get(b.id)?.size ?? 0) - (neighbours.current.get(a.id)?.size ?? 0)).slice(0, NAMED).map((one) => one.id));
      return (id: string) => most.has(id) || id === state.current.chosen;
    })();
    const watch = new ResizeObserver(() => {
      const box = element.getBoundingClientRect();
      handle?.resize(box.width, box.height, Math.min(2, devicePixelRatio || 1));
    });
    if (!deep) setDeepSaid('Three dimensions are not offered here: the app gave no painter for them.');
    else
      deep().then(
        (painter) => {
          if (gone || !deepInto.current) return;
          handle = painter(deepInto.current, {
            app,
            nodes: () => source.nodes(),
            links: () => source.links(),
            titles,
            places: () => state.current.places,
            shown: () => state.current.shown,
            chosen: () => state.current.chosen,
            colour: (kind) => drawing.current.colour(kind),
            radius: (id) => dotRadius(neighbours.current.get(id)?.size ?? 0),
            named,
            choose: (id) => choose(id),
            open: (id) => {
              const node = told.current.nodes.find((one) => one.id === id);
              if (node) told.current.onOpen?.(node);
            },
          });
          state.current.deep = handle;
          setDeepSaid(null);
          watch.observe(element);
          state.current.fitted = false;
          app.frames.invalidate();
        },
        (error: unknown) => !gone && setDeepSaid(`Three dimensions could not be loaded (${(error as Error)?.message ?? error}); the flat graph still draws.`),
      );
    // The arrows along links by where each is seen; Enter, Esc and F as on the flat stage.
    const seenPlaces = () => {
      const out = new Map<string, Point>();
      for (const id of state.current.shown) {
        const at = handle?.seen(id);
        if (at) out.set(id, at);
      }
      return out;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!way) return;
      event.preventDefault();
      event.stopPropagation();
      const box = element.getBoundingClientRect();
      nudged(way[0]!, way[1]!, seenPlaces(), { x: box.width / 2, y: box.height / 2 });
    };
    element.addEventListener('keydown', onKey);
    return () => {
      gone = true;
      stopGoing();
      unframe();
      watch.disconnect();
      element.removeEventListener('keydown', onKey);
      handle?.dispose();
      state.current.deep = null;
    };
  };

  // The arrows go along the chosen thing's links to the nearest that lies their way; with nothing chosen, the thing
  // nearest the middle is chosen first.
  const nudged = (dx: number, dy: number, places: ReadonlyMap<string, Point>, middle: Point): boolean => {
    const now = state.current;
    if (!now.chosen) {
      let best: string | null = null;
      let far = Infinity;
      for (const id of now.shown) {
        const at = places.get(id);
        const d = at ? (at.x - middle.x) ** 2 + (at.y - middle.y) ** 2 : Infinity;
        if (d < far) [best, far] = [id, d];
      }
      choose(best);
      return best !== null;
    }
    const key = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : dy < 0 ? 'ArrowUp' : 'ArrowDown';
    const to = linkedToward(now.chosen, key, places, neighbours.current);
    if (to && now.shown.has(to)) choose(to);
    return true;
  };

  // Drawn again as the choice, the filter or the words change.
  useEffect(() => {
    app.frames.invalidate();
    state.current.deep?.moved();
  }, [chosen, words, off, marks, titles]);

  const pointAt = (event: PointerEvent | MouseEvent) => {
    const element = holder.current!;
    const outer = element.getBoundingClientRect();
    const box = { left: outer.left + element.clientLeft, top: outer.top + element.clientTop, width: outer.width - element.clientLeft * 2, height: outer.height - element.clientTop * 2 };
    const now = state.current;
    const reach = marks === 'dots' ? (id: string) => Math.max(9, markRadius({ marks, neighbours: neighbours.current, chosen: now.chosen, view: now.view }, id) + 3) : 9;
    return hitAt({ x: event.clientX - box.left, y: event.clientY - box.top }, displayed.current ?? now.places, now.view, box.width, box.height, reach, now.shown);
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
  const flat = dims !== 3;
  const said = (
    <>
      {chosenNode && <span class="mg-graph-dot" style={{ background: colour(chosenNode.kind ?? '') }} />}
      {chosenNode ? (
        <>
          <strong class="mg-graph-status-name">{chosenNode.label}</strong>
          <span class="mg-graph-status-quiet">
            {chosenNode.kind} · {neighbours.current.get(chosenNode.id)?.size ?? 0} linked
          </span>
        </>
      ) : (
        <span class="mg-graph-status-quiet">{flat ? 'Drag to move · scroll to zoom · arrows go from thing to thing' : 'Drag to turn · scroll to zoom · arrows go from thing to thing'}</span>
      )}
    </>
  );
  return (
    <div class={`mg-graph${look === 'boxed' ? ' is-boxed' : ''}`} data-dims={dims}>
      {tools && (
        <div class="mg-graph-tools">
          <input spellcheck={false} class="mg-input mg-graph-search" type="search" placeholder="Search" aria-label={`Search ${label}`} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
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
      )}
      <div
        ref={holder}
        class="mg-graph-surface"
        role="application"
        tabIndex={0}
        data-shown={shown.size}
        aria-label={`${label}: ${chosenNode ? `${chosenNode.label}, ${neighbours.current.get(chosenNode.id)?.size ?? 0} linked` : 'nothing chosen; the arrows choose'}`}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => {
          if (!flat) return;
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
        onClick={(event) => flat && wasClick(event) && (pointAt(event) !== null || chosen !== null) && choose(pointAt(event))}
        onDblClick={(event) => {
          if (!flat) return;
          const hit = pointAt(event);
          if (hit && byId.get(hit)) onOpen?.(byId.get(hit)!);
        }}
      >
        <canvas ref={canvas} class="mg-graph-canvas" aria-hidden="true" hidden={!flat} />
        {!flat && <div ref={deepInto} class="mg-graph-deep" />}
        {deepSaid && !flat && (
          <p class="mg-graph-unable" role="status">
            {deepSaid}
          </p>
        )}
        {look === 'boxed' && mark && (
          <span class="mg-graph-mark" aria-hidden="true">
            {mark}
          </span>
        )}
        {look === 'boxed' ? (
          <p class="mg-graph-status" aria-live="polite">
            {status ? status(chosenNode ?? null) : said}
          </p>
        ) : (
          chosenNode && (
            <p class="mg-graph-said" role="status">
              {chosenNode.label} · {chosenNode.kind} · {neighbours.current.get(chosenNode.id)?.size ?? 0} linked
            </p>
          )
        )}
        {children}
      </div>
    </div>
  );
}
