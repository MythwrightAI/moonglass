// A graph's stage in three dimensions (gap 65), as `graph.tsx` mounts it: the painter the app hands, what it is told of
// the graph, and the arrows there.

import type { MoonGlass } from '../core/app.ts';
import type { GraphDeep, GraphDeepHandle, GraphNode, GraphSource, Point } from '../core/graph.ts';
import { dotRadius } from '../core/graph.ts';

/** Up to how many things every title is written in three dimensions; past it, the most linked (`NAMED`) and the chosen. */
const ALL_NAMED = 12;
const NAMED = 10;

/** What of the graph's own the stage goes by. */
export interface DeepStageOf {
  app: MoonGlass;
  source: GraphSource;
  titles: 'beside' | 'under';
  deep: (() => Promise<GraphDeep>) | undefined;
  state: { current: { places: Map<string, Point>; shown: Set<string>; chosen: string | null; fitted: boolean; deep: GraphDeepHandle | null } };
  drawing: { current: { rest: 'quiet' | 'lit'; colour: (kind: string) => string } };
  neighbours: { current: ReadonlyMap<string, ReadonlySet<string>> };
  told: { current: { onOpen?: (node: GraphNode) => void; nodes: readonly GraphNode[] } };
  deepInto: { current: HTMLDivElement | null };
  setDeepSaid: (said: string | null) => void;
  choose: (id: string | null) => void;
  nudged: (dx: number, dy: number, at: ReadonlyMap<string, Point>, about: Point, plain: boolean) => boolean;
}

// Three dimensions: the painter loaded as first asked for, mounted into the stage, told as the places move; fitted
// once the layout has settled. The arrows go by where each is seen.
export function deepStage({ app, source, titles, deep, state, drawing, neighbours, told, deepInto, setDeepSaid, choose, nudged }: DeepStageOf, element: HTMLDivElement, settle: () => boolean, stopGoing: () => void): () => void {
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
          rest: () => drawing.current.rest,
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
    nudged(way[0]!, way[1]!, seenPlaces(), { x: box.width / 2, y: box.height / 2 }, !event.shiftKey);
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
}
