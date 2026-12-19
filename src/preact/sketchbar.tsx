// A sketch canvas's row of tools (moonglass-120, decision 0163): its tools, each pressed where it is the one in use and
// named with its key; a swatch for the fill and one for the stroke (the kit's `Swatch`, its picker by a double press,
// Enter or Space), the chosen shape's colours where one is chosen and those of the next shape otherwise; the grid; undo
// and redo. A press here never takes the keyboard from where it is. The icons are the part's own, drawn in the words' ink.

import type { ComponentChildren } from 'preact';
import type { SketchTool } from '../core/sketch.ts';
import { SKETCH_TOOLS } from '../core/sketch.ts';
import { IconButton } from './head.tsx';
import { Swatch } from './swatch.tsx';

const stroke = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4 } as const;
const drawn = (children: ComponentChildren) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    {children}
  </svg>
);

/** Each tool's icon, and the grid's, undo's and redo's. */
export const SKETCH_ICONS: Record<SketchTool | 'grid' | 'undo' | 'redo', ComponentChildren> = {
  select: drawn(<path d="M4 2.5v10l2.6-2.4 1.8 4 1.6-.7-1.8-3.9H11.6z" {...stroke} stroke-linejoin="round" />),
  box: drawn(<rect x="2.5" y="3.5" width="11" height="9" {...stroke} />),
  text: drawn(<path d="M3 4V2.8h10V4M8 2.8v10.4M6 13.2h4" {...stroke} />),
  line: drawn(<path d="M3 13 13 3" {...stroke} />),
  picture: drawn(
    <>
      <rect x="2.5" y="3.5" width="11" height="9" {...stroke} />
      <path d="M2.5 3.5l11 9M13.5 3.5l-11 9" {...stroke} stroke-width="1" />
    </>,
  ),
  grid: drawn(<path d="M2.5 2.5h11v11h-11zM6.2 2.5v11M9.8 2.5v11M2.5 6.2h11M2.5 9.8h11" {...stroke} stroke-width="1" />),
  undo: drawn(<path d="M5.5 3 2.5 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H7" {...stroke} />),
  redo: drawn(<path d="M10.5 3l3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H9" {...stroke} />),
};

export interface SketchBarProps {
  tool: SketchTool;
  onTool: (tool: SketchTool) => void;
  fill: string;
  stroke: string;
  onColour: (which: 'fill' | 'stroke', colour: string) => void;
  /** What the swatches colour: the shape chosen, or the next one drawn. */
  colouring: string;
  grid: boolean;
  onGrid: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** The keys bound to a command, as a person reads them, for the tips. */
  keysOf: (command: string) => string | undefined;
  swatches?: readonly string[];
}

/**
 * The row of tools over a sketch's slate.
 * @helper
 */
export function SketchBar({ tool, onTool, fill, stroke: edge, onColour, colouring, grid, onGrid, canUndo, canRedo, onUndo, onRedo, keysOf, swatches }: SketchBarProps) {
  return (
    <div class="mg-sketchcanvas-bar" role="toolbar" aria-label="Sketch tools">
      <div class="mg-sketchcanvas-tools" role="group" aria-label="Tools">
        {SKETCH_TOOLS.map((one) => (
          <IconButton key={one.id} class="mg-sketchcanvas-tool" label={one.name} icon={SKETCH_ICONS[one.id]} pressed={tool === one.id} keys={keysOf(`sketch.tool.${one.id}`)} onPress={() => onTool(one.id)} />
        ))}
      </div>
      <span class="mg-sketchcanvas-rule" aria-hidden="true" />
      <div class="mg-sketchcanvas-colours" role="group" aria-label={`Colours of ${colouring}`} data-colouring={colouring}>
        <Swatch label="Fill" value={fill} alpha swatches={swatches} onChange={(colour) => onColour('fill', colour)} class="mg-sketchcanvas-fill" />
        <Swatch label="Stroke" value={edge} alpha swatches={swatches} onChange={(colour) => onColour('stroke', colour)} class="mg-sketchcanvas-stroke" />
      </div>
      <span class="mg-sketchcanvas-rule" aria-hidden="true" />
      <IconButton label={grid ? 'Hide the grid' : 'Show the grid'} icon={SKETCH_ICONS.grid} pressed={grid} keys={keysOf('sketch.grid')} onPress={onGrid} class="mg-sketchcanvas-grid" />
      <IconButton label="Undo" icon={SKETCH_ICONS.undo} keys={keysOf('sketch.undo')} onPress={onUndo} disabled={canUndo ? undefined : 'nothing to undo'} class="mg-sketchcanvas-undo" />
      <IconButton label="Redo" icon={SKETCH_ICONS.redo} keys={keysOf('sketch.redo')} onPress={onRedo} disabled={canRedo ? undefined : 'nothing to redo'} class="mg-sketchcanvas-redo" />
    </div>
  );
}
