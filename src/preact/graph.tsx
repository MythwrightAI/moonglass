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
// boxes (`marks="boxes"`, decision 0222; their rules are `src/core/graphboxes.ts`). A box may hold a small picture
// (`node.picture`, decision 0223), still in every box and played once in the chosen one (`graphpictures.ts`). The app
// may say the pictures' size (`pictureSize`) and keep the rest lit while one thing is chosen (`rest`, decision 0227).
// A box may stand beside its place (`node.beside`, decision 0230): the place keeps a dot, lines end there.
//
// A very large graph hands over only what is in sight (decision 0224): the app is told the view (`onView`) and the
// size of the whole (`source.extent`), only what reaches the stage is drawn, and a thing may stand for many
// (`node.many`). The rules are `src/core/graphsight.ts`.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { ArrowKey, GraphDeep, GraphDeepHandle, GraphLink, GraphNode, GraphSource, GraphView, LayoutForces, NextThing, Point } from '../core/graph.ts';
import { arrowToward, asSeen, fitView, givenPlaces, hitAt, inkOf, inSight, linkedToward, neighboursOf, onScreen, placesOf } from '../core/graph.ts';
import type { Box, BoxSize, PictureSize } from '../core/graphboxes.ts';
import { BESIDE_DOT, besideOf, besidePlace, bothOf, boxAt, boxesChosen, boxSize, nearLine, pictured, pictureSizeOf, titleLinesOf } from '../core/graphboxes.ts';
import type { GraphBox, GraphSeen } from '../core/graphsight.ts';
import { between, boxRooms, boxSeen, cornersOf, handedNothing, handedSoFar, manyIn, manyOf, manyRadius, mostPictures, PlaceGlide, shownOf, viewShowing, viewTeller } from '../core/graphsight.ts';
import type { LayoutRun } from '../core/graphrun.ts';
import { runLayout } from '../core/graphrun.ts';
import { DRAG_FROM } from '../core/drag.ts';
import { navigate } from '../nav/controller.ts';
import { roomOf, underBody } from '../nav/room.ts';
import { deepStage } from './graphdeepstage.ts';
import { GraphMotion } from './graphmotion.ts';
import { moving } from './figuremotion.ts';
import { linkLine, markRadius, paintGraph } from './graphpaint.ts';
import { GraphPictures } from './graphpictures.ts';
import { leastWords } from './scale.ts';

/** A colour for each kind, in order of first meeting: the look's own eight; the app may give its own. */
const COLOURS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--mg-cat-${n})`);
/** How long the layout may take of a frame, in milliseconds, so the page stays answering while it lays out. */
const SLICE_MS = 8;
/** How long a stage that was too small for a graph's marks must keep its size, once they fit, before the fit is kept. */
const GROWN_MS = 300;
/** How long a choice told to the app is waited for: handed back within it, it is not taken for one of the app's own. */
const HANDED_MS = 10_000;

export interface GraphCanvasProps {
  /**
   * Told the view of a graph whose places the app gives, so that it can hand over what is in sight: as it is first
   * fitted, at most once a frame while it changes, and once as it rests.
   */
  onView?: (view: GraphSeen) => void;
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
  /** The size of every box's picture in pixels, 40 to 320 across and 24 to 240 down; 160 by 96 where not given. */
  pictureSize?: PictureSize;
  /** How many lines a box's title may take, broken between words; 1 where not given. */
  titleLines?: 1 | 2 | 3;
  /**
   * The app's own order for the arrows: asked at each plain arrow with a thing chosen, for the thing to go to (the view
   * goes there too), null for none, or undefined to leave it to the links.
   */
  next?: NextThing;
  /** While one thing is chosen or pointed at, what is not linked to it goes `quiet` (the usual) or stays `lit`. */
  rest?: 'quiet' | 'lit';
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
  const { app, source, label, onOpen, onChoose, onPressLink, colourOf, worker = true, onSettled, tools = true, look = 'plain', status, marks = 'squares', titles = 'beside', forces, dims = 2, deep, mark, children, limits, zoom = 'both', rest = 'quiet' } = props;
  const pictureSize = pictureSizeOf(props.pictureSize);
  const titleLines = titleLinesOf(props.titleLines);
  const given = props.places === 'given';
  // The app hands over what is in sight: what comes and goes moves, fades and changes nothing further in.
  const partial = given && dims !== 3 && (props.onView !== undefined || source.extent !== undefined);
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
  // `seek`: the thing the app chose and the view has yet to go to. `unkept`: the stage's size at the last fit of one too
  // small for the marks, while no fit is kept (null where none was).
  const state = useRef({ places: new Map<string, Point>(), run: null as LayoutRun | null, settled: false, view: { x: 0, y: 0, scale: 1 } as GraphView, fitted: false, unkept: null as string | null, hover: null as string | null, over: null as GraphLink | null, chosen: null as string | null, shown: new Set<string>(), deep: null as GraphDeepHandle | null, moves: 0, seek: props.chosen ?? null, travel: null as { from: GraphView; to: GraphView; done: number } | null });
  // The boxes' sizes by their words, and which things are boxes, kept until what they go by changes.
  const sized = useRef({ by: '', sizes: new Map<string, BoxSize>(), key: '', chosen: new Map<string, BoxSize>(), measure: null as CanvasRenderingContext2D | null, zoom: '', forced: null as string | null });
  const many = useRef(new Map<string, number>());
  // The things that stand off their places (decision 0230), set out with `many`; among other marks there are none.
  const stoodOff = useRef(new Set<string>());
  const stood = (): ReadonlySet<string> | undefined => (drawing.current.marks === 'boxes' ? stoodOff.current : undefined);
  // Where things come and go, the kinds in the order first met, so that none changes its colour as one pans; and the
  // pictures and offsets met, which the fit of the whole leaves room for.
  const met = useRef({ source, kinds: [] as string[], handed: handedNothing() });
  const kindsOf = (nodes: readonly GraphNode[]): string[] => {
    if (!partial) return [...new Set(nodes.map((one) => one.kind ?? ''))];
    if (met.current.source !== source) met.current = { source, kinds: [], handed: handedNothing() };
    for (const node of nodes) if (!met.current.kinds.includes(node.kind ?? '')) met.current.kinds.push(node.kind ?? '');
    handedSoFar(met.current.handed, nodes);
    return met.current.kinds;
  };
  // The choices told to the app that it has not handed back: any other it sets is one of its own, and is gone to.
  const handed = useRef<{ id: string | null; at: number }[]>([]);
  const appChosen = useRef(props.chosen);
  appChosen.current = props.chosen;
  // The boxes' pictures; one the app chooses from the start plays too.
  const [pictures] = useState(() => {
    const made = new GraphPictures();
    made.choose(props.chosen ?? null);
    return made;
  });
  const displayed = useRef<ReadonlyMap<string, Point> | null>(null);
  const settledTold = useRef(onSettled);
  settledTold.current = onSettled;
  const nodes = source.nodes();
  const links = source.links();
  const kinds = kindsOf(nodes);
  // A look's token as an ink is read from the page where the graph stands (a canvas cannot read `var()`).
  const colour = (kind: string) => {
    const ink = colourOf?.(kind) ?? COLOURS[Math.max(0, kinds.indexOf(kind)) % COLOURS.length]!;
    if (!ink.startsWith('var(')) return ink;
    const css = getComputedStyle(holder.current ?? document.documentElement);
    return inkOf(ink, (name) => css.getPropertyValue(name));
  };
  const neighbours = useRef(neighboursOf(links));
  const shown = shownOf(nodes, kinds, off, words, given);
  state.current.shown = shown;
  state.current.chosen = chosen;
  // What a frame is drawn with, read in the frame: the options as they are now.
  const now = { colour, marks, titles, glide: props.glide, given, partial, onView: props.onView, limits, zoom, words, off, pictureSize, titleLines, rest };
  const drawing = useRef(now);
  drawing.current = now;
  // Chosen and told: the app hears each choice, by a press or by the keys, as the node it is.
  const told = useRef({ onChoose, onOpen, nodes, next: props.next });
  told.current = { onChoose, onOpen, nodes, next: props.next };
  // A person's press or arrow: no glide the app asked for goes on, nor waits for its thing.
  const theirs = () => {
    const now = state.current;
    // In a stage too small for a fit to be kept, the view stays where the app's choice has led it.
    if (now.seek !== null && now.unkept !== null && now.shown.has(now.seek)) [now.fitted, now.unkept] = [true, null];
    now.seek = now.travel = null;
  };
  const choose = (id: string | null) => {
    theirs();
    const sent = handed.current;
    const last = sent.at(-1);
    if (appChosen.current !== undefined && (last ? last.id !== id : appChosen.current !== id)) sent.push({ id, at: performance.now() });
    // A press on the one chosen already draws nothing anew by itself: a frame is asked for.
    pictures.choose(id, id === state.current.chosen);
    app.frames.invalidate();
    setChosen(id);
    told.current.onChoose?.(id === null ? null : (told.current.nodes.find((one) => one.id === id) ?? null));
  };
  const forcesKey = JSON.stringify(forces ?? {});

  const first = useRef(true);
  useEffect(() => {
    // One given from the start is sought already.
    if (first.current) return void (first.current = false);
    if (props.chosen === undefined) return;
    handed.current = handed.current.filter((one) => performance.now() - one.at < HANDED_MS);
    const back = handed.current.findIndex((one) => one.id === props.chosen);
    if (back >= 0) return void handed.current.splice(0, back + 1);
    handed.current = [];
    pictures.choose(props.chosen);
    state.current.seek = props.chosen;
    app.frames.invalidate();
  }, [props.chosen]);

  // A page's own letters may come after the boxes were measured: they are measured again.
  useEffect(() => {
    const again = () => {
      sized.current.sizes.clear();
      sized.current.key = '';
      state.current.moves += 1;
      app.frames.invalidate();
    };
    document.fonts?.addEventListener('loadingdone', again);
    void document.fonts?.ready.then(again);
    return () => document.fonts?.removeEventListener('loadingdone', again);
  }, []);

  // The boxes' letters, the page's own; where they, the pictures' size or the title lines change, sizes are measured again.
  const fontsOf = (surface: Element) => {
    const family = getComputedStyle(surface).fontFamily || 'system-ui, sans-serif';
    const least = leastWords(surface);
    const fonts = { title: `600 ${Math.max(least, 13)}px ${family}`, second: `${Math.max(least, 12)}px ${family}` };
    const kept = sized.current;
    // By the two numbers: the app may hand a new object at each draw.
    const { width, height } = drawing.current.pictureSize;
    const by = `${fonts.title}${fonts.second} ${width}×${height} ${drawing.current.titleLines}`;
    if (kept.by !== by) {
      kept.by = by;
      kept.sizes.clear();
      kept.key = '';
    }
    return fonts;
  };
  // Which things are boxes at this scale, worked out over all that are shown and never only those in sight.
  const boxesFor = (surface: Element): ReadonlyMap<string, BoxSize> => {
    const kept = sized.current;
    const now = state.current;
    const { words, off, partial } = drawing.current;
    const fonts = fontsOf(surface);
    const key = JSON.stringify([now.moves, now.view.scale, now.view.down ?? null, now.chosen, words, [...off]]);
    if (key === kept.key) return kept.chosen;
    kept.key = key;
    const all = allBoxes(fonts);
    const across = now.view.scale;
    const down = now.view.down ?? across;
    // Where things come and go, the boxes there were at this zoom stay (but the one that was a box only as chosen).
    const zoomed = JSON.stringify([kept.by, across, down, words, [...off]]);
    const held = partial && zoomed === kept.zoom ? new Set(kept.chosen.keys()) : undefined;
    if (held && kept.forced !== null && kept.forced !== now.chosen) held.delete(kept.forced);
    kept.zoom = zoomed;
    kept.forced = now.chosen;
    const round: Box[] = [];
    for (const [id, count] of many.current) {
      const at = now.places.get(id);
      if (at && now.shown.has(id)) round.push({ id, x: at.x * across, y: at.y * down, width: manyRadius(count) * 2, height: manyRadius(count) * 2 });
    }
    const taken = boxesChosen(all.map((one) => ({ ...one, x: one.x * across + (one.beside?.x ?? 0), y: one.y * down + (one.beside?.y ?? 0) })).filter((one) => now.shown.has(one.id)), now.chosen, 2, held, round);
    kept.chosen = new Map(all.filter((one) => taken.has(one.id)).map((one) => [one.id, one]));
    return kept.chosen;
  };
  // A thing's box's size, measured once for its words, whether it holds a picture and the size it says for it.
  const sizeOf = (node: GraphNode, fonts: { title: string; second: string }): BoxSize => {
    const kept = sized.current;
    const holds = pictured(node.picture);
    const own = holds ? node.picture!.size : undefined;
    const words = `${node.label}\n${node.second ?? ''}${holds ? `\n${own ? `${own.width}×${own.height}` : ''}` : ''}`;
    let size = kept.sizes.get(words);
    if (!size) {
      const g = (kept.measure ??= document.createElement('canvas').getContext('2d')!);
      size = boxSize(node.label, node.second, (text, line) => {
        g.font = fonts[line];
        return g.measureText(text).width;
      }, holds && pictureSizeOf(own, drawing.current.pictureSize), drawing.current.titleLines);
      kept.sizes.set(words, size);
    }
    return size;
  };
  // Every placed thing's box, in the source's order, about its place in the graph.
  const allBoxes = (fonts: { title: string; second: string }): (Box & BoxSize)[] => {
    const out: (Box & BoxSize)[] = [];
    for (const node of source.nodes()) {
      const at = state.current.places.get(node.id);
      if (!at || many.current.has(node.id)) continue;
      const beside = besideOf(node.beside);
      out.push({ ...sizeOf(node, fonts), id: node.id, x: at.x, y: at.y, ...(beside ? { beside } : {}) });
    }
    return out;
  };

  // A new graph (or new forces, or a change of dimensions) lays out again from its first places. Places the app gives
  // are taken as they come, and the view stays where the person has it.
  useEffect(() => {
    state.current.fitted = false;
    const lay = () => {
      const now = state.current;
      pictures.changed();
      now.run?.stop();
      now.places = given ? givenPlaces(source.nodes(), dims) : placesOf(source.nodes(), dims);
      now.run = given ? null : runLayout({ places: now.places, links: source.links(), worker, forces, dims, moved: () => ((now.moves += 1), app.frames.invalidate(), now.deep?.moved()) });
      now.settled = false;
      if (!given) now.fitted = false;
      now.moves += 1;
      neighbours.current = neighboursOf(source.links());
      many.current = manyIn(source.nodes());
      stoodOff.current = new Set(source.nodes().filter((one) => besideOf(one.beside)).map((one) => one.id));
      // What is shown is said at once: a frame may be drawn before the page draws this part again.
      const { words, off } = drawing.current;
      now.shown = shownOf(source.nodes(), kindsOf(source.nodes()), off, words, given);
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
    if (dims === 3) return deepStage({ app, source, titles, deep, state, drawing, neighbours, told, deepInto, setDeepSaid, choose, nudged }, element, settle, stopGoing);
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
    // Among boxes the line at the foot that lies over the stage is left out of the room too.
    const roomNow = () => {
      const { width, height } = size();
      let room = { x: 0, y: 0, width, height };
      if (underBody(element)) {
        const open = roomOf(element);
        room = { x: open.x - element.clientLeft, y: open.y - element.clientTop, width: open.width, height: open.height };
      }
      if (drawing.current.marks === 'boxes') {
        const line = element.querySelector<HTMLElement>(':scope > .mg-graph-said, :scope > .mg-graph-status');
        const over = line?.offsetHeight ? line.offsetTop - room.y : 0;
        // A stage hardly taller than the line keeps its whole height.
        if (over >= 40) room.height = Math.min(room.height, over);
      }
      return { width: room.width, height: room.height, dx: room.x + room.width / 2 - width / 2, dy: room.y + room.height / 2 - height / 2 };
    };
    // The whole graph as it fits the room, worked out again only as the places or the room change.
    let fittedWhole: { key: string; view: ReturnType<typeof fitView> } = { key: '', view: null };
    const whole = (room: { width: number; height: number }) => {
      const { marks, titles, given, limits, zoom } = drawing.current;
      // The app's box round everything, where it says one: more than is handed over.
      const said = given ? source.extent?.() : undefined;
      const all = said && [said.x, said.y, said.width, said.height].every(Number.isFinite) ? said : null;
      if ((!all && !state.current.places.size) || room.width <= 0 || room.height <= 0) return null;
      const fonts = marks === 'boxes' ? fontsOf(surface) : undefined;
      const key = JSON.stringify([all ?? [state.current.moves, state.current.places.size], room.width, room.height, marks, titles, given, limits, zoom, sized.current.by, met.current.handed]);
      if (key === fittedWhole.key) return fittedWhole.view;
      // Titles under dots take room below and either side of the things at the edges; a box takes its own size, and a
      // little round it.
      const about = titles === 'under' ? 96 : 60;
      const fit = (things: Parameters<typeof fitView>[0]) => fitView(things, room.width, room.height, { min: limits?.min ?? (given ? 0 : 0.05), max: limits?.max ?? (marks === 'squares' ? 4 : 3), across: zoom === 'across', middles: given || marks === 'boxes' });
      let view: ReturnType<typeof fitView>;
      if (all) view = fit(cornersOf(all, fonts ? 'boxes' : 'others', mostPictures(met.current.handed, drawing.current.pictureSize), about, drawing.current.titleLines, met.current.handed));
      else if (fonts) {
        const boxes = allBoxes(fonts);
        const rounds = [...many.current].flatMap(([id, count]) => (state.current.places.has(id) ? [{ ...state.current.places.get(id)!, width: manyRadius(count) * 2 + 16, height: manyRadius(count) * 2 + 24 }] : []));
        view = fit([...boxRooms(boxes, () => BESIDE_DOT), ...rounds]);
      } else view = fit([...state.current.places.values()].map((one) => ({ x: one.x, y: one.y, width: about, height: about })));
      fittedWhole = { key, view };
      return view;
    };
    // The whole graph's view on the stage, its middle that of the room.
    const fitted = () => {
      const room = roomNow();
      const made = whole(room);
      if (!made) return null;
      const { x, y, scale, down } = made;
      return { made, view: { x: x - room.dx / scale, y: y - room.dy / (down ?? scale), scale, ...(down === undefined ? {} : { down }) } as GraphView };
    };
    const fit = () => {
      const whole = fitted();
      if (!whole) return null;
      state.current.view = whole.view;
      return whole.made;
    };
    // A fit of a stage too small for the marks is not kept: it is made again as the stage grows, until one with room has
    // stood for a moment.
    let growing = 0;
    const keep = () => {
      clearTimeout(growing);
      state.current.fitted = true;
      state.current.unkept = null;
    };
    // Where the app hands over what is in sight and says no extent, its answer is no reason to fit again: each would be
    // of more than the last, and the view would walk out by itself. Another room is one.
    let fittedIn = '';
    const fitFirst = (done: boolean) => {
      const now = state.current;
      const room = now.fitted ? fittedIn : JSON.stringify(roomNow());
      if (done && !now.fitted && now.unkept !== null && room === fittedIn && drawing.current.given && drawing.current.onView && !source.extent?.()) return;
      const made = !now.fitted || !done ? fit() : undefined;
      if (made) fittedIn = room;
      if (!done || now.fitted) return;
      if (made?.cramped) {
        clearTimeout(growing);
        now.unkept = '';
      } else if (made && now.unkept !== null) {
        const { width, height } = size();
        if (now.unkept !== `${width} ${height}`) {
          now.unkept = `${width} ${height}`;
          clearTimeout(growing);
          growing = window.setTimeout(() => (keep(), app.frames.invalidate()), GROWN_MS);
        }
      } else if (made || !drawing.current.given) keep();
    };
    // What is to be seen of a thing whose place is at `on` on the stage: its mark, or a box and, beside its place, the
    // dot too. `middle` is what the view goes to: that of both, or the box's where the room does not hold both.
    const toSee = (node: GraphNode, on: Point, view: GraphView, room: { width: number; height: number }) => {
      const { marks } = drawing.current;
      const r = markRadius({ marks, neighbours: neighbours.current, chosen: node.id, view, many: many.current, stoodOff: stood() }, node.id);
      if (marks !== 'boxes' || many.current.has(node.id)) return { both: { ...on, width: r * 2, height: r * 2 }, middle: on };
      const box = sizeOf(node, fontsOf(surface));
      const stands = besidePlace(on, besideOf(node.beside), box, r);
      const both = bothOf(on, stands, box, r);
      return { both, middle: both.width <= room.width && both.height <= room.height ? both : stands };
    };
    // The thing the app chose is gone to where it is not whole in the room no panel covers: to the middle of it, the
    // zoom as it is. While no fit is kept, it is gone to again after each.
    const seekChosen = () => {
      const now = state.current;
      if (now.seek === null || !(now.fitted || now.unkept !== null)) return;
      const id = now.seek;
      const sought = now.places.get(id);
      const node = sought && now.shown.has(id) ? source.nodes().find((one) => one.id === id) : undefined;
      if (!sought || !node) return;
      const room = roomNow();
      const { width, height } = size();
      const aim = now.travel?.to ?? now.view;
      const on = onScreen(sought, aim, width, height);
      const { both, middle } = toSee(node, on, aim, room);
      if (!inSight(both, both, { x: width / 2 + room.dx - room.width / 2, y: height / 2 + room.dy - room.height / 2, width: room.width, height: room.height })) {
        const to = { ...aim, x: sought.x + (middle.x - on.x - room.dx) / aim.scale, y: sought.y + (middle.y - on.y - room.dy) / (aim.down ?? aim.scale) };
        if (now.fitted && moving(app)) now.travel = { from: now.view, to, done: 0 };
        else [now.view, now.travel] = [to, null];
      }
      if (now.fitted) now.seek = null;
    };
    // The app steering: the view goes there, gliding where motion is asked for. A thing it chose that is yet to come is
    // still waited for.
    const steerTo = (to: GraphView | null) => {
      if (!to) return;
      const now = state.current;
      keep();
      now.travel = moving(app) ? { from: now.view, to, done: 0 } : null;
      if (!now.travel) now.view = to;
      app.frames.invalidate();
    };
    const steer = {
      whole: () => steerTo(fitted()?.view ?? null),
      show: (box: GraphBox) => {
        const room = roomNow();
        const { limits, zoom } = drawing.current;
        if (room.width > 0 && room.height > 0) steerTo(viewShowing(box, room, { min: limits?.min ?? 0, max: limits?.max ?? 8 }, zoom === 'across', state.current.view.scale));
      },
    };
    const teller = viewTeller((view, width, height, resting) => drawing.current.onView?.({ box: boxSeen(view, width, height), scale: view.scale, down: view.down ?? view.scale, size: { width, height }, resting, ...steer }));
    let motion: GraphMotion | undefined;
    let slide: PlaceGlide | undefined;
    let animating = false;
    const rest = app.frames.keepGoing(() => animating);
    const unframe = app.frames.onFrame((dt, time) => {
      const now = state.current;
      const done = settle();
      // Given places are fitted the first time there are things and a stage with a size.
      fitFirst(done);
      // With no limits of the app's, how far out the whole is fitted is kept at hand for a zoom out.
      if (drawing.current.given && !drawing.current.limits) whole(roomNow());
      const going = now.travel;
      seekChosen();
      if (now.travel && now.travel === going) {
        const travel = now.travel;
        travel.done = Math.min(1, travel.done + dt / 0.32);
        now.view = between(travel.from, travel.to, 1 - (1 - travel.done) ** 2);
        if (travel.done >= 1) now.travel = null;
      }
      const { width, height, ratio } = size();
      if (surface.width !== Math.round(width * ratio) || surface.height !== Math.round(height * ratio)) {
        surface.width = Math.max(1, Math.round(width * ratio));
        surface.height = Math.max(1, Math.round(height * ratio));
      }
      // Told before anything is read, so that what the app hands over at once is drawn in this frame.
      if (drawing.current.given && drawing.current.onView && (now.fitted || now.unkept !== null) && width > 0 && height > 0) teller.saw(now.view, width, height);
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
      // Where things come and go, only a place that changed glides; else the whole change of the layout does.
      const gliding = allowed && drawing.current.glide;
      if (!gliding || drawing.current.partial) motion = undefined;
      else motion ??= new GraphMotion();
      if (!gliding || !drawing.current.partial) slide = undefined;
      else slide ??= new PlaceGlide();
      const change = motion?.frame(nodes, now.places, now.view, now.shown, dt);
      const slid = slide?.frame(now.places, dt);
      displayed.current = change?.active ? change.places : slid?.active ? slid.places : null;
      const flow = allowed && links.some(link => link.flow && now.shown.has(link.from) && now.shown.has(link.to));
      let boxes: ReadonlyMap<string, BoxSize> | undefined;
      let standing = stood();
      if (marksNow === 'boxes') {
        // A thing on its way out is no longer in the source: its dot keeps its size until it is gone.
        const going = change?.nodes.filter((one) => !now.places.has(one.id) && besideOf(one.beside)) ?? [];
        if (going.length) standing = new Set([...stoodOff.current, ...going.map((one) => one.id)]);
        const were = sized.current.chosen;
        boxes = boxesFor(surface);
        // A box on its way out leaves as one.
        const leaving = change?.nodes.filter((one) => !now.places.has(one.id) && were.has(one.id)) ?? [];
        if (leaving.length) {
          boxes = sized.current.chosen = new Map([...boxes, ...leaving.map((one) => [one.id, were.get(one.id)!] as const)]);
        }
        element.dataset.boxes = String(boxes.size);
      } else delete element.dataset.boxes;
      if (boxes) {
        const chosen = now.chosen;
        const node = chosen === null ? undefined : nodes.find((one) => one.id === chosen);
        pictures.begin({
          time,
          width,
          height,
          ratio,
          read: (name) => css.getPropertyValue(name),
          least: leastWords(surface),
          chosen,
          // While no fit is kept, the view is at the thing sought after each.
          arrived: !now.travel && (now.fitted ? now.seek === null : now.unkept !== null && (now.seek === null || now.shown.has(now.seek))),
          moving: allowed && !element.closest('[data-tier="flat"], [data-motion="calm"]'),
          // A thing that stands for many has no picture.
          node: node && many.current.has(node.id) ? { ...node, picture: undefined } : node,
        });
      }
      const ground = css.getPropertyValue('--mg-bg').trim() || '#000';
      paintGraph(g, width, height, ratio, {
        boxes,
        stoodOff: standing,
        box: boxes ? { ground, line: css.getPropertyValue('--mg-line-strong').trim() || '#666', radius: Number.parseFloat(css.getPropertyValue('--mg-radius')) || 0, ...fontsOf(surface) } : undefined,
        nodes: change?.nodes ?? nodes,
        links,
        places: change?.places ?? slid?.places ?? now.places,
        many: many.current,
        view: now.view,
        shown: change?.shown ?? now.shown,
        alpha: change?.alpha,
        phase: flow ? (time % 1200) / 1200 : undefined,
        neighbours: neighbours.current,
        hover: now.hover,
        overLink: now.over,
        chosen: now.chosen,
        rest: drawing.current.rest,
        colour: colourNow,
        marks: marksNow,
        titles: titlesNow,
        ink: css.getPropertyValue('--mg-text').trim() || '#e4e4e4',
        dim: css.getPropertyValue('--mg-dim').trim() || '#a0a0a0',
        ground: css.backgroundColor && css.backgroundColor !== 'rgba(0, 0, 0, 0)' ? css.backgroundColor : css.getPropertyValue('--mg-bg').trim() || '#000',
        picture: (node, box) => pictures.of(node, box),
      });
      if (boxes) pictures.end();
      else pictures.stop();
      animating = Boolean(change?.active || slid?.active || flow || now.travel || pictures.going());
    });
    // A hidden page: what played stands still, and is drawn so as the page is seen again.
    const seen = () => {
      if (document.hidden) pictures.stop();
      app.frames.invalidate();
    };
    document.addEventListener('visibilitychange', seen);
    const stopNav = navigate(app, element, {
      zoomBy: (factor, about) => {
        const { width, height } = size();
        const view = state.current.view;
        const middle = roomNow();
        const p = about ?? { x: width / 2 + middle.dx, y: height / 2 + middle.dy };
        const { limits, zoom, given } = drawing.current;
        const was = view.down ?? view.scale;
        const wx = view.x + (p.x - width / 2) / view.scale;
        const wy = view.y + (p.y - height / 2) / was;
        // With no limits given: out as far as the whole of given places is fitted, and a view already further out is not
        // snapped back in.
        const least = Math.min(0.02, view.scale, (given ? fittedWhole.view?.scale : undefined) ?? 0.02);
        const scale = Math.min(limits?.max ?? 8, Math.max(limits?.min ?? least, view.scale * factor));
        const down = zoom === 'across' ? was : scale;
        state.current.view = { x: wx - (p.x - width / 2) / scale, y: wy - (p.y - height / 2) / down, scale, ...(zoom === 'across' ? { down } : {}) };
        moved();
      },
      panBy: (dx, dy) => {
        const view = state.current.view;
        state.current.view = { ...view, x: view.x - dx / view.scale, y: view.y - dy / (view.down ?? view.scale) };
        moved();
      },
      fit: () => (fit(), moved()),
      // Shift and an arrow come ten times as far: only a plain one is the app's to say.
      nudge: (dx, dy) => nudged(dx, dy, state.current.places, state.current.view, Math.abs(dx + dy) === 1),
      frameSelection: () => {
        const now = state.current;
        const at = now.chosen ? now.places.get(now.chosen) : undefined;
        if (!at) return;
        const room = roomNow();
        const { dx, dy } = room;
        const scale = Math.min(drawing.current.limits?.max ?? 8, Math.max(now.view.scale, 1.2));
        const { down } = now.view;
        now.view = { x: at.x - dx / scale, y: at.y - dy / (down ?? scale), scale, ...(down === undefined ? {} : { down }) };
        // A box that stands beside its place is framed with its dot.
        const node = source.nodes().find((one) => one.id === now.chosen);
        if (node?.beside) {
          const { width, height } = size();
          const on = onScreen(at, now.view, width, height);
          const { middle } = toSee(node, on, now.view, room);
          now.view = { ...now.view, x: now.view.x + (middle.x - on.x) / scale, y: now.view.y + (middle.y - on.y) / (down ?? scale) };
        }
        moved();
      },
    });
    // The person has moved the view: it is theirs, and no glide goes on. An empty graph is still to be fitted.
    function moved() {
      theirs();
      if (state.current.places.size || !drawing.current.given) keep();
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
      clearTimeout(growing);
      teller.stop();
      watch.disconnect();
      looks.disconnect();
      document.removeEventListener('visibilitychange', seen);
      pictures.clear();
    };
  };

  // The arrows go where the app's `next` says, else along the chosen thing's links to the nearest that lies their way;
  // with nothing chosen, the thing nearest the middle is chosen first.
  const nudged = (dx: number, dy: number, at: ReadonlyMap<string, Point>, about: Point, plain: boolean): boolean => {
    const now = state.current;
    // By where things are seen, which a zoom across alone changes; three dimensions hand them over as seen.
    const places = dims === 3 ? at : asSeen(at, now.view);
    const middle = places === at ? about : { x: about.x * now.view.scale, y: about.y * now.view.down! };
    const key: ArrowKey = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : dy < 0 ? 'ArrowUp' : 'ArrowDown';
    // Asked also while the chosen thing is not handed over (one far off, or a second quick press): the app knows its order.
    const { to, named } = now.chosen ? arrowToward(now.chosen, key, places, neighbours.current, now.shown, plain ? told.current.next : undefined) : { to: null, named: false };
    if (!named && !(now.chosen && places.has(now.chosen))) {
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
    if (to) choose(to);
    // Where the app says none, a glide on its way goes on.
    else if (!named) theirs();
    // One the app named may stand anywhere: the view goes to it, as to one the app chooses.
    if (to && named && dims !== 3) now.seek = to;
    return true;
  };

  // Drawn again as the choice, the filter or the words change.
  useEffect(() => {
    app.frames.invalidate();
    state.current.deep?.moved();
  }, [chosen, words, off, marks, titles, rest, pictureSize.width, pictureSize.height, titleLines]);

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
    let dots: { has(id: string): boolean } = now.shown;
    const radius = (id: string) => markRadius({ marks, neighbours: neighbours.current, chosen: now.chosen, view: now.view, many: many.current, stoodOff: stood() }, id);
    // A box is drawn over the rest, so it is found first. Nothing over all the things is built: the pointer moves often.
    if (marks === 'boxes') {
      const boxes = sized.current.chosen;
      const stands = (id: string, size: BoxSize) => {
        const on = onScreen(places.get(id)!, now.view, width, height);
        return size.beside ? besidePlace(on, size.beside, size, radius(id)) : { ...on, stem: null };
      };
      const drawn = (function* (): Generator<Box> {
        for (const [id, size] of boxes) if (now.shown.has(id) && places.has(id)) yield { ...size, id, ...stands(id, size) };
      })();
      const hit = boxAt(at, drawn);
      if (hit !== null) return hit;
      // The dots: of the things that are none, and of boxes that keep one at their place.
      dots = {
        has: (id) => {
          if (!now.shown.has(id)) return false;
          const size = boxes.get(id);
          return !size || (!!size.beside && places.has(id) && !!stands(id, size).stem);
        },
      };
    }
    const reach = marks === 'squares' && !many.current.size ? 9 : (id: string) => Math.max(9, radius(id) + 3);
    return hitAt(at, places, now.view, width, height, reach, dots);
  };
  // The line nearest a pointer, within 5 px of it, where lines may be pressed.
  const linkAt = (event: PointerEvent | MouseEvent): GraphLink | null => {
    const { at, width, height } = onCanvas(event);
    const now = state.current;
    const places = displayed.current ?? now.places;
    const paint = { marks, neighbours: neighbours.current, chosen: now.chosen, view: now.view, many: many.current, stoodOff: stood(), boxes: marks === 'boxes' ? sized.current.chosen : undefined };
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
      theirs();
      const to = linkedToward(chosen, event.key, asSeen(state.current.places, state.current.view), neighbours.current);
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
  // What the chosen thing's picture shows, for whoever cannot see it: said after its title and second line.
  const stands = flat && chosenNode ? manyOf(chosenNode) : undefined;
  const shows = marks === 'boxes' && flat && stands === undefined && pictured(chosenNode?.picture) ? chosenNode!.picture!.label : undefined;
  const unseen = shows ? <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{`${shows} · `}</span> : null;
  const said = (
    <>
      {chosenNode && <span class="mg-graph-dot" style={{ background: colour(chosenNode.kind ?? '') }} />}
      {chosenNode ? (
        <>
          <strong class="mg-graph-status-name">{chosenNode.label}</strong>
          <span class="mg-graph-status-quiet">
            {chosenNode.second && `${chosenNode.second} · `}
            {stands !== undefined && `stands for ${stands} · `}
            {unseen}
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
        aria-label={`${label}: ${chosenNode ? `${chosenNode.label}${chosenNode.second ? `, ${chosenNode.second}` : ''}${stands === undefined ? '' : `, stands for ${stands}`}, ${neighbours.current.get(chosenNode.id)?.size ?? 0} linked` : 'nothing chosen; the arrows choose'}`}
        onKeyDown={onKeyDown}
        onPointerMove={(event) => {
          if (!flat) return;
          const hover = pointAt(event);
          // A thing is found before a line.
          const over = onPressLink && hover === null ? linkAt(event) : null;
          if (onPressLink) event.currentTarget.style.cursor = over ? 'pointer' : '';
          if (hover !== state.current.hover || over?.from !== state.current.over?.from || over?.to !== state.current.over?.to) {
            state.current.hover = hover;
            state.current.over = over;
            app.frames.invalidate();
          }
        }}
        onPointerLeave={() => {
          state.current.hover = state.current.over = null;
          app.frames.invalidate();
        }}
        onPointerDown={(event) => {
          theirs();
          pressed.current = { x: event.clientX, y: event.clientY };
        }}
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
            {status && unseen}
          </p>
        ) : (
          // Among boxes it is there with nothing chosen too, unseen, so that the fit can leave its height free.
          (chosenNode || marks === 'boxes') && (
            <p class={`mg-graph-said${marks === 'boxes' ? ` is-held${chosenNode ? '' : ' is-bare'}` : ''}`} role="status">
              {chosenNode ? (
                <>
                  {chosenNode.label} · {chosenNode.second && `${chosenNode.second} · `}
                  {stands !== undefined && `stands for ${stands} · `}
                  {unseen}
                  {chosenNode.kind} · {neighbours.current.get(chosenNode.id)?.size ?? 0} linked
                </>
              ) : (
                '\u00a0'
              )}
            </p>
          )
        )}
        {children}
      </div>
    </div>
  );
}
