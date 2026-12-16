// A design canvas's frame, its layers and its Insert, as Mythwright's Design page draws them (road step 10, gap 111;
// its `designbar.css`, `design.css`, `views/designlayers.tsx` and `views/designinspector.tsx`). The canvas itself is
// the app's.
//
// `CanvasFrame`: a bar 44 px tall (the title at its left, the app's switch in its middle, its tools and acts at its
// right), then three columns: the layers (10 to 14 rem), the board, and the side (13 to 17 rem). Where the frame is a
// phone's width (600 px or less) they stand one under another, the board first.
//
// `LayersTree`: every frame and node as a line of 12 px, a mark and a name with faint words after it, a level 10 px
// further in; a line pressed chooses it (Shift adding it), ↑ ↓ Home End go along the lines, Enter or Space chooses.
//
// `InsertTiles`: what can be put in, as tiles at least 62 px wide with a 22 px mark over a name of two lines at most.
//
//   <CanvasFrame title="Shop" middle={<Switch />} end={<Acts />} layers={<LayersTree … />} side={<><InsertTiles … /><Inspector … /></>}>
//     <Board />
//   </CanvasFrame>

import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { LayerNode } from '../core/layers.ts';
import { layersInOrder, layerStep } from '../core/layers.ts';
import { tooltip } from '../core/tooltip.ts';

export interface CanvasFrameProps {
  title: ComponentChildren;
  /** The bar's middle: the app's switch (Canvas, Library, Site). */
  middle?: ComponentChildren;
  /** The bar's right: the canvas's tools and the page's acts. */
  end?: ComponentChildren;
  layers?: ComponentChildren;
  side?: ComponentChildren;
  /** The side's name, for those who cannot see it. */
  sideLabel?: string;
  /** The board. */
  children: ComponentChildren;
  /**
   * The board across the whole frame under its bar, with no layers column and no side (gap 129): Mythwright's design
   * Library and Site. `layers` and `side` are not drawn while it is.
   */
  whole?: boolean;
}

/**
 * The frame of a design editor: its bar, the layers at the left, the board in the middle and the inspector at the
 * right.
 * @panel
 * @also design tool, artboard, vector editor, layout editor
 */
export function CanvasFrame({ title, middle, end, layers, side, sideLabel = 'Insert and inspect', children, whole = false }: CanvasFrameProps) {
  return (
    <div class="mg-canvas-frame">
      <div class="mg-canvas-bar">
        <div class="mg-canvas-bar-start">
          <h2 class="mg-canvas-title">{title}</h2>
        </div>
        <div class="mg-canvas-bar-middle">{middle}</div>
        <div class="mg-canvas-bar-end">{end}</div>
      </div>
      <div class="mg-canvas-main" data-whole={whole || undefined}>
        {!whole && (layers ?? <div class="mg-canvas-layers" />)}
        <div class="mg-canvas-board">{children}</div>
        {!whole && (
          <aside class="mg-canvas-side" aria-label={sideLabel}>
            {side}
          </aside>
        )}
      </div>
    </div>
  );
}

export interface LayersTreeProps {
  /** The frames, each with its nodes under it. */
  layers: readonly LayerNode[];
  /** The ids chosen, pressed in the tree. */
  chosen: readonly string[];
  /** A line chosen; `adding` where Shift was held. */
  onChoose: (id: string, adding: boolean) => void;
  /** Each line's mark: a frame's `#`, a node's kind. */
  mark?: (node: LayerNode, depth: number) => ComponentChildren;
  /** Over the heading: the app's pick of pages. */
  head?: ComponentChildren;
  heading?: string;
}

function Lines({ nodes, depth, chosen, onChoose, mark }: { nodes: readonly LayerNode[]; depth: number; chosen: readonly string[]; onChoose: LayersTreeProps['onChoose']; mark: NonNullable<LayersTreeProps['mark']> }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            type="button"
            class="mg-layer"
            data-layer={node.id}
            data-depth={depth}
            aria-pressed={chosen.includes(node.id)}
            onClick={(event) => onChoose(node.id, event.shiftKey)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              event.stopPropagation();
              onChoose(node.id, event.shiftKey);
            }}
          >
            <span class="mg-layer-mark" aria-hidden="true">
              {mark(node, depth)}
            </span>
            <span class="mg-layer-name">{node.name}</span>
            {node.faint && <span class="mg-layer-faint">{node.faint}</span>}
          </button>
          {node.children && node.children.length > 0 && <Lines nodes={node.children} depth={depth + 1} chosen={chosen} onChoose={onChoose} mark={mark} />}
        </li>
      ))}
    </ul>
  );
}

const MARK = (_node: LayerNode, depth: number) => (depth === 0 ? '#' : '▫');

/**
 * The layers of a design: its frames and what is in them, hidden, locked, named and chosen.
 * @panel
 * @also layers panel, objects of a drawing
 */
export function LayersTree({ layers, chosen, onChoose, mark = MARK, head, heading = 'Layers' }: LayersTreeProps) {
  const nav = useRef<HTMLElement>(null);
  return (
    <nav
      class="mg-canvas-layers"
      aria-label={heading}
      ref={nav}
      onKeyDown={(event) => {
        const line = (event.target as HTMLElement).closest<HTMLElement>('.mg-layer');
        if (!line || event.altKey || event.ctrlKey || event.metaKey) return;
        const to = layerStep(layersInOrder(layers).map((one) => one.id), line.dataset.layer ?? null, event.key);
        if (to === null) return;
        event.preventDefault();
        event.stopPropagation();
        nav.current?.querySelector<HTMLElement>(`.mg-layer[data-layer="${CSS.escape(to)}"]`)?.focus();
      }}
    >
      {head}
      <h3 class="mg-canvas-heading">{heading}</h3>
      <Lines nodes={layers} depth={0} chosen={chosen} onChoose={onChoose} mark={mark} />
    </nav>
  );
}

export interface InsertTile {
  id: string;
  name: string;
  mark: ComponentChildren;
  /** What a press does, with its key: "Put in a frame (Alt+F)". */
  title?: string;
}

export interface InsertTilesProps {
  tiles: readonly InsertTile[];
  onInsert: (id: string) => void;
  heading?: string;
}

/** What can be put into a design or a page, as tiles to press or drag. */
export function InsertTiles({ tiles, onInsert, heading = 'Insert' }: InsertTilesProps) {
  return (
    <section class="mg-canvas-insert" aria-label={heading}>
      <h3 class="mg-canvas-heading">{heading}</h3>
      <div class="mg-insert-tiles">
        {tiles.map((tile) => (
          <button key={tile.id} type="button" class="mg-insert-tile" data-insert={tile.id} {...(tile.title ? tooltip(tile.title) : {})} onClick={() => onInsert(tile.id)}>
            <span class="mg-insert-mark" aria-hidden="true">
              {tile.mark}
            </span>
            <span class="mg-insert-name">{tile.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
