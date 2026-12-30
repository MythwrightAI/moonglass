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
//
// An app may give each thing its place (`places="given"`, `node.at`), so that nothing is laid out, and draw things as
// boxes (`marks="boxes"`, decision 0222; their rules are `src/core/graphboxes.ts`).

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { GraphDeep, GraphDeepHandle, GraphLink, GraphNode, GraphSource, GraphView, LayoutForces, Point } from '../core/graph.ts';
import { dotRadius, fitView, givenPlaces, hitAt, inkOf, kept, linkedToward, neighboursOf, onScreen, placesOf } from '../core/graph.ts';
import type { Box, BoxSize } from '../core/graphboxes.ts';
import { boxAt, boxesChosen, boxSize, nearLine } from '../core/graphboxes.ts';
import type { LayoutRun } from '../core/graphrun.ts';
import { runLayout } from '../core/graphrun.ts';
import { DRAG_FROM } from '../core/drag.ts';
import { navigate } from '../nav/controller.ts';
import { roomOf, underBody } from '../nav/room.ts';
import { GraphMotion } from './graphmotion.ts';
import { moving } from './figuremotion.ts';
import { linkLine, markRadius, paintGraph } from './graphpaint.ts';
import { leastWords } from './scale.ts';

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
  /**
   * A thing's mark: a small square (the usual), a round dot sized by its links, or a box of its title and `second`
   * line, of one size on the screen at every zoom; a thing whose box would cover another's is a dot until zoomed in.
   */
  marks?: 'squares' | 'dots' | 'boxes';
  /** Where things stand: laid out by forces (the usual), or each at its `at`, never moved, one with none not drawn. */
  places?: 'forces' | 'given';
  /** How far the view zooms, out and in; 0.02 to 8 where not given, and as far out as a fit of given places needs. */
  limits?: { min: number; max: number };
  /** What a zoom stretches: both ways (the usual), or across alone, places down the stage keeping theirs. */
  zoom?: 'both' | 'across';
  /**
   * The thing chosen, where the app keeps it (null for none): set it and the view glides to the thing. `onChoose`
   * tells the app of each choice a person makes, for it to hand back here.
   */
  chosen?: string | null;
  /** A press on a line, or Shift and an arrow toward the thing at its other end from the one chosen. */
  onPressLink?: (link: GraphLink) => void;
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
 * @also network, nodes and edges, relations, mindmap, links between things, DAG, dependencies
 * @not things and their links; not a chart of figures (`Plot`), and not a surface to draw on.
 */
export function GraphCanvas(props: GraphCanvasProps) {
  const { app, source, label, onOpen, onChoose, onPressLink, colourOf, worker = true, onSettled, tools = true, look = 'plain', status, marks = 'squares', titles = 'beside', forces, dims = 2, deep, mark, children, limits, zoom = 'both' } = props;
  const given = props.places === 'given';
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const deepInto = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);
  const [ownChosen, setChosen] = useState<string | null>(null);
  const chosen = props.chosen === undefined ? ownChosen : props.chosen;
  const [ownWords, setWords] = useState('');
  const [ownOff, setOff] = useState<ReadonlySet<string>>(new Set());
  const [deepSaid, setDeepSaid] = useState<string | null>(null);
  const words = props.words ?? ownWords;
  const off = props.hidden ?? ownOff;
  const state = useRef({ places: new Map<string, Point>(), run: null as LayoutRun | null, settled: false, view: { x: 0, y: 0, scale: 1 } as GraphView, fitted: false, hover: null as string | null, chosen: null as string | null, shown: new Set<string>(), deep: null as GraphDeepHandle | null, moves: 0, seek: null as string | null, travel: null as { from: GraphView; to: GraphView; done: number } | null });
  // The boxes' sizes by their words, and which things are boxes, kept until what they go by changes.
  const sized = useRef({ font: '', sizes: new Map<string, BoxSize>(), key: '', chosen: new Map<string, BoxSize>(), measure: null as CanvasRenderingContext2D | null });
  // The last choice this graph told of or heard: one from the app that differs is glided to.
  const picked = useRef(props.chosen);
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
  if (given) {
    const placed = givenPlaces(nodes);
    for (const id of shown) if (!placed.has(id)) shown.delete(id);
  }
  state.current.shown = shown;
  state.current.chosen = chosen;
  // What a frame is drawn with, read in the frame: the options as they are now.
  const now = { colour, marks, titles, glide: props.glide, given, limits, zoom, words, off };
  const drawing = useRef(now);
  drawing.current = now;
  // Chosen and told: the app hears each choice, by a press or by the keys, as the node it is.
  const told = useRef({ onChoose, onOpen, nodes });
  told.current = { onChoose, onOpen, nodes };
  const choose = (id: string | null) => {
    picked.current = id;
    setChosen(id);
    told.current.onChoose?.(id === null ? null : (told.current.nodes.find((one) => one.id === id) ?? null));
  };
  const forcesKey = JSON.stringify(forces ?? {});

  useEffect(() => {
    if (props.chosen === undefined || props.chosen === picked.current) return;
    picked.current = props.chosen;
    state.current.seek = props.chosen;
    app.frames.invalidate();
  }, [props.chosen]);

  // The boxes' letters, the page's own; where they change, sizes are measured again.
  const fontsOf = (surface: Element) => {
    const family = getComputedStyle(surface).fontFamily || 'system-ui, sans-serif';
    const least = leastWords(surface);
    const fonts = { title: `600 ${Math.max(least, 13)}px ${family}`, second: `${Math.max(least, 12)}px ${family}` };
    const kept = sized.current;
    if (kept.font !== fonts.title + fonts.second) {
      kept.font = fonts.title + fonts.second;
      kept.sizes.clear();
      kept.key = '';
    }
    return fonts;
  };
  // Which things are boxes at this scale, worked out over all that are shown and never only those in sight.
  const boxesFor = (surface: Element): ReadonlyMap<string, BoxSize> => {
    const kept = sized.current;
    const now = state.current;
    const { words, off } = drawing.current;
    const fonts = fontsOf(surface);
    const key = JSON.stringify([now.moves, now.view.scale, now.view.down ?? null, now.chosen, words, [...off]]);
    if (key === kept.key) return kept.chosen;
    kept.key = key;
    const all = allBoxes(fonts);
    const taken = boxesChosen(all.map((one) => ({ ...one, x: one.x * now.view.scale, y: one.y * (now.view.down ?? now.view.scale) })).filter((one) => now.shown.has(one.id)), now.chosen);
    kept.chosen = new Map(all.filter((one) => taken.has(one.id)).map((one) => [one.id, one]));
    return kept.chosen;
  };
  // Every placed thing's box, in the source's order, about its place in the graph.
  const allBoxes = (fonts: { title: string; second: string }): (Box & BoxSize)[] => {
    const kept = sized.current;
    const g = (kept.measure ??= document.createElement('canvas').getContext('2d')!);
    const measure = (text: string, line: 'title' | 'second') => {
      g.font = fonts[line];
      return g.measureText(text).width;
    };
    const out: (Box & BoxSize)[] = [];
    for (const node of source.nodes()) {
      const at = state.current.places.get(node.id);
      if (!at) continue;
      const words = `${node.label}\n${node.second ?? ''}`;
      const size = kept.sizes.get(words) ?? boxSize(node.label, node.second, measure);
      kept.sizes.set(words, size);
      out.push({ ...size, id: node.id, x: at.x, y: at.y });
    }
    return out;
  };

  // A new graph (or new forces, or a change of dimensions) lays out again from its first places. Places the app gives
  // are taken as they come, and the view stays where the person has it.
  useEffect(() => {
    state.current.fitted = false;
    const lay = () => {
      const now = state.current;
      now.run?.stop();
      now.places = given ? givenPlaces(source.nodes(), dims) : placesOf(source.nodes(), dims);
      now.run = given ? null : runLayout({ places: now.places, links: source.links(), worker, forces, dims, moved: () => ((now.moves += 1), app.frames.invalidate(), now.deep?.moved()) });
      now.settled = false;
      if (!given) now.fitted = false;
      now.moves += 1;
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
  }, [source, worker, forcesKey, dims, given]);

  // The layout, in a worker or a few steps a frame on the page, while it has steps left; the app's frames keep going
  // only while it has. Drawn flat on the canvas, or told to the painter of three dimensions.
  useEffect(() => {
    const element = holder.current!;
    const stopGoing = app.frames.keepGoing(() => !(state.current.run?.done() ?? true));
    const settle = () => {
      const now = state.current;
      if (now.run?.frame(SLICE_MS)) now.moves += 1;
      const done = now.run?.done() ?? true;
      // Where it was laid out, and why on the page, for a person's tools and the checks.
      element.dataset.layout = now.run?.where ?? (drawing.current.given ? 'given' : 'page');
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
    const fit = (): boolean => {
      const { width, height, dx, dy } = roomNow();
      const { marks, titles, given, limits, zoom } = drawing.current;
      if (!state.current.places.size || width <= 0 || height <= 0) return false;
      // Titles under dots take room below and either side of the things at the edges; a box takes its own size, and a
      // little round it.
      const room = titles === 'under' ? 96 : 60;
      const things =
        marks === 'boxes'
          ? allBoxes(fontsOf(surface)).map((one) => ({ x: one.x, y: one.y, width: one.width + 16, height: one.height + 24 }))
          : [...state.current.places.values()].map((one) => ({ x: one.x, y: one.y, width: room, height: room }));
      const view = fitView(things, width, height, { min: limits?.min ?? (given ? 0 : 0.05), max: limits?.max ?? (marks === 'squares' ? 4 : 3), across: zoom === 'across' })!;
      state.current.view = { ...view, x: view.x - dx / view.scale, y: view.y - dy / (view.down ?? view.scale) };
      return true;
    };
    let motion: GraphMotion | undefined;
    let animating = false;
    const rest = app.frames.keepGoing(() => animating);
    const unframe = app.frames.onFrame((dt, time) => {
      const now = state.current;
      const done = settle();
      // Given places are fitted the first time there are things and a stage with a size.
      const fitted = !now.fitted || !done ? fit() : true;
      if (done && (fitted || !drawing.current.given)) now.fitted = true;
      // A thing the app chose is glided to, once there is a view to glide from.
      const sought = now.seek && now.fitted ? now.places.get(now.seek) : undefined;
      if (sought && now.shown.has(now.seek!)) {
        const { dx, dy } = roomNow();
        const to = { ...now.view, x: sought.x - dx / now.view.scale, y: sought.y - dy / (now.view.down ?? now.view.scale) };
        if (moving(app)) now.travel = { from: now.view, to, done: 0 };
        else now.view = to;
        now.seek = null;
      } else if (now.travel) {
        const travel = now.travel;
        travel.done = Math.min(1, travel.done + dt / 0.32);
        const t = 1 - (1 - travel.done) ** 2;
        now.view = { ...travel.to, x: travel.from.x + (travel.to.x - travel.from.x) * t, y: travel.from.y + (travel.to.y - travel.from.y) * t };
        if (travel.done >= 1) now.travel = null;
      }
      const { width, height, ratio } = size();
      if (surface.width !== Math.round(width * ratio) || surface.height !== Math.round(height * ratio)) {
        surface.width = Math.max(1, Math.round(width * ratio));
        surface.height = Math.max(1, Math.round(height * ratio));
      }
      // Where the view stands, for a person's tools and the checks: its middle in the layout and its scale.
      const said = `${now.view.x.toFixed(2)} ${now.view.y.toFixed(2)} ${now.view.scale.toFixed(4)}${now.view.down === undefined ? '' : ` ${now.view.down.toFixed(4)}`}`;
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
      animating = Boolean(change?.active || flow || now.travel);
      let boxes: ReadonlyMap<string, BoxSize> | undefined;
      if (marksNow === 'boxes') {
        const were = sized.current.chosen;
        boxes = boxesFor(surface);
        // A box on its way out leaves as one.
        const leaving = change?.nodes.filter((one) => !now.places.has(one.id) && were.has(one.id)) ?? [];
        if (leaving.length) boxes = sized.current.chosen = new Map([...boxes, ...leaving.map((one) => [one.id, were.get(one.id)!] as const)]);
        element.dataset.boxes = String(boxes.size);
      } else delete element.dataset.boxes;
      const ground = css.getPropertyValue('--mg-bg').trim() || '#000';
      paintGraph(g, width, height, ratio, {
        boxes,
        box: boxes ? { ground, line: css.getPropertyValue('--mg-line-strong').trim() || '#666', radius: Number.parseFloat(css.getPropertyValue('--mg-radius')) || 0, ...fontsOf(surface) } : undefined,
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
        const { limits, zoom } = drawing.current;
        const was = view.down ?? view.scale;
        const wx = view.x + (p.x - width / 2) / view.scale;
        const wy = view.y + (p.y - height / 2) / was;
        // With no limits given, a view fitted further out than the usual is not snapped back in.
        const scale = Math.min(limits?.max ?? 8, Math.max(limits?.min ?? Math.min(0.02, view.scale), view.scale * factor));
        const down = zoom === 'across' ? was : scale;
        state.current.view = { x: wx - (p.x - width / 2) / scale, y: wy - (p.y - height / 2) / down, scale, ...(zoom === 'across' ? { down } : {}) };
        moved();
      },
      panBy: (dx, dy) => {
        const view = state.current.view;
        state.current.view = { ...view, x: view.x - dx / view.scale, y: view.y - dy / (view.down ?? view.scale) };
        moved();
      },
      fit: () => ((state.current.travel = null), fit(), app.frames.invalidate()),
      nudge: (dx, dy) => nudged(dx, dy, state.current.places, state.current.view),
      frameSelection: () => {
        const now = state.current;
        const at = now.chosen ? now.places.get(now.chosen) : undefined;
        if (!at) return;
        const { dx, dy } = roomNow();
        const scale = Math.min(drawing.current.limits?.max ?? 8, Math.max(now.view.scale, 1.2));
        const { down } = now.view;
        now.view = { x: at.x - dx / scale, y: at.y - dy / (down ?? scale), scale, ...(down === undefined ? {} : { down }) };
        moved();
      },
    });
    // The person has moved the view: it is theirs, and no glide goes on. An empty graph is still to be fitted.
    function moved() {
      state.current.travel = state.current.seek = null;
      if (state.current.places.size || !drawing.current.given) state.current.fitted = true;
      app.frames.invalidate();
    }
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
    if (!now.chosen || !places.has(now.chosen)) {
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

  // A pointer's place on the canvas, and the canvas's size.
  const onCanvas = (event: PointerEvent | MouseEvent) => {
    const element = holder.current!;
    const outer = element.getBoundingClientRect();
    return { at: { x: event.clientX - outer.left - element.clientLeft, y: event.clientY - outer.top - element.clientTop }, width: outer.width - element.clientLeft * 2, height: outer.height - element.clientTop * 2 };
  };
  const pointAt = (event: PointerEvent | MouseEvent) => {
    const { at, width, height } = onCanvas(event);
    const now = state.current;
    const places = displayed.current ?? now.places;
    let dots: ReadonlySet<string> = now.shown;
    // A box is drawn over the rest, so it is found first.
    if (marks === 'boxes') {
      const boxes = sized.current.chosen;
      const drawn: Box[] = [];
      for (const [id, size] of boxes) if (now.shown.has(id) && places.has(id)) drawn.push({ ...size, id, ...onScreen(places.get(id)!, now.view, width, height) });
      const hit = boxAt(at, drawn);
      if (hit !== null) return hit;
      dots = new Set([...now.shown].filter((id) => !boxes.has(id)));
    }
    const reach = marks === 'squares' ? 9 : (id: string) => Math.max(9, markRadius({ marks, neighbours: neighbours.current, chosen: now.chosen, view: now.view }, id) + 3);
    return hitAt(at, places, now.view, width, height, reach, dots);
  };
  // The line nearest a pointer, within 5 px of it, where lines may be pressed.
  const linkAt = (event: PointerEvent | MouseEvent): GraphLink | null => {
    const { at, width, height } = onCanvas(event);
    const now = state.current;
    const places = displayed.current ?? now.places;
    const paint = { marks, neighbours: neighbours.current, chosen: now.chosen, view: now.view, boxes: marks === 'boxes' ? sized.current.chosen : undefined };
    let best: GraphLink | null = null;
    let near = 5;
    for (const link of source.links()) {
      if (!now.shown.has(link.from) || !now.shown.has(link.to) || !places.has(link.from) || !places.has(link.to)) continue;
      const line = linkLine(paint, link, onScreen(places.get(link.from)!, now.view, width, height), onScreen(places.get(link.to)!, now.view, width, height));
      if (line.hidden) continue;
      const far = nearLine(at, line.from, line.to);
      if (far <= near) [best, near] = [link, far];
    }
    return best;
  };
  const byId = new Map(nodes.map((one) => [one.id, one]));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Shift and an arrow press the line from the thing chosen to the linked one that lies that way.
    if (event.shiftKey && onPressLink && chosen && event.key.startsWith('Arrow') && flat) {
      event.preventDefault();
      event.stopPropagation();
      const to = linkedToward(chosen, event.key, state.current.places, neighbours.current);
      const between = to && shown.has(to) ? source.links().find((one) => (one.from === chosen && one.to === to) || (one.to === chosen && one.from === to)) : undefined;
      if (between) onPressLink(between);
      return;
    }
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
            {chosenNode.second && `${chosenNode.second} · `}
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
        aria-label={`${label}: ${chosenNode ? `${chosenNode.label}${chosenNode.second ? `, ${chosenNode.second}` : ''}, ${neighbours.current.get(chosenNode.id)?.size ?? 0} linked` : 'nothing chosen; the arrows choose'}`}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => {
          if (!flat) return;
          const hover = pointAt(event);
          if (onPressLink) event.currentTarget.style.cursor = hover === null && linkAt(event) ? 'pointer' : '';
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
        onClick={(event) => {
          if (!flat || !wasClick(event)) return;
          const hit = pointAt(event);
          const link = hit === null && onPressLink ? linkAt(event) : null;
          if (link) onPressLink!(link);
          else if (hit !== null || chosen !== null) choose(hit);
        }}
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
              {chosenNode.label} · {chosenNode.second && `${chosenNode.second} · `}
              {chosenNode.kind} · {neighbours.current.get(chosenNode.id)?.size ?? 0} linked
            </p>
          )
        )}
        {children}
      </div>
    </div>
  );
}
