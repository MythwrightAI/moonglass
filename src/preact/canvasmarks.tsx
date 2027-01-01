// The marks of a design canvas, as Mythwright's Design page draws them (road step 10; its `EditLayer` in
// `views/designedit.tsx`): what is pointed at outlined, what is selected outlined with its name over it and its eight
// handles, the guides where edges met (`snapped`), the room to the nearest neighbours with its size (`gaps`), and the
// line where something dragged among others lands (`dropLine`). Drawn on the board's plane, in its own pixels, inside
// whatever the app scales by its zoom: given the zoom, every line, handle and label stays one size on the screen.
//
//   <div class="plane" style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
//     …frames…
//     <CanvasMarks zoom={zoom} selected={[{ id, box, name }]} guides={guides} gaps={found} onHandle={startResize} />
//   </div>
//
// Nothing here is pressed but the handles (`data-handle`), which the app hears through `onHandle` or its own listener.

import type { ComponentChildren } from 'preact';
import type { Box, Gap, Guide, Handle } from '../core/snapping.ts';
import { HANDLES } from '../core/snapping.ts';
import { roundOf, turned } from '../core/stagepicks.ts';

export interface MarkedBox {
  id: string;
  box: Box;
  /** Said over it while it is the one selected. */
  name?: string;
  /**
   * How far it stands turned about the middle of its box, in radians: its outline is turned with it, its name stands
   * upright over the box round it, and it has no handles.
   */
  angle?: number;
}

export interface CanvasMarksProps {
  /** The plane's zoom, so lines, handles and labels stay one size on the screen. */
  zoom?: number;
  hover?: { box: Box; name?: string; angle?: number } | null;
  selected?: readonly MarkedBox[];
  /** Whether the one selected has its handles: false where it may not be resized (read only, or inside something). */
  handles?: boolean;
  guides?: readonly Guide[];
  gaps?: readonly Gap[];
  drop?: Box | null;
  /** A handle pressed: the app begins its resize from that side. */
  onHandle?: (side: Handle, id: string, event: PointerEvent) => void;
  /** The app's own marks on the same plane (a text written in place). */
  children?: ComponentChildren;
}

const placed = (box: Box) => ({ left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });

const SIDE_WORDS: Record<Handle, string> = { nw: 'top left corner', n: 'top', ne: 'top right corner', e: 'right side', se: 'bottom right corner', s: 'bottom', sw: 'bottom left corner', w: 'left side' };

/** Where a mark's element stands, and inside one that is turned the outline turned with its box. */
function outlineOf(box: Box, angle: number | undefined) {
  if (!turned(angle)) return { style: placed(box), ring: null };
  const round = roundOf(box, angle);
  const inner = { x: box.x - round.x, y: box.y - round.y, width: box.width, height: box.height };
  return { style: placed(round), ring: <span class="mg-marks-ring" style={{ ...placed(inner), transform: `rotate(${angle}rad)` }} /> };
}

/**
 * What is drawn over a design canvas: the box round what is chosen with its handles, guides and gaps as things are
 * moved.
 * @helper
 */
export function CanvasMarks({ zoom = 1, hover = null, selected = [], handles = true, guides = [], gaps = [], drop = null, onHandle, children }: CanvasMarksProps) {
  const one = selected.length === 1 ? selected[0]! : null;
  const pointed = hover && outlineOf(hover.box, hover.angle);
  return (
    <div class="mg-marks" style={{ '--mg-zoom': String(zoom > 0 ? zoom : 1) }} aria-hidden={children ? undefined : 'true'}>
      {hover && pointed && (
        <div class="mg-marks-hover" style={pointed.style}>
          {pointed.ring}
          {hover.name && <span class="mg-marks-name">{hover.name}</span>}
        </div>
      )}
      {selected.map((chosen) => {
        const { style, ring } = outlineOf(chosen.box, chosen.angle);
        return (
          <div key={chosen.id} class="mg-marks-selected" data-marked={chosen.id} style={style}>
            {ring}
            {one && chosen.name && <span class="mg-marks-name">{chosen.name}</span>}
            {one &&
              handles &&
              !ring &&
              HANDLES.map((side) => (
                <span
                  key={side}
                  class={`mg-marks-handle mg-marks-${side}`}
                  data-handle={side}
                  aria-label={`Resize from the ${SIDE_WORDS[side]}`}
                  onPointerDown={onHandle ? (event) => onHandle(side, chosen.id, event) : undefined}
                />
              ))}
          </div>
        );
      })}
      {guides.map((guide, index) => (
        <div key={`g${index}`} class="mg-marks-guide" data-axis={guide.axis} style={guide.axis === 'x' ? { left: `${guide.at}px`, top: `${guide.from}px`, height: `${guide.to - guide.from}px` } : { top: `${guide.at}px`, left: `${guide.from}px`, width: `${guide.to - guide.from}px` }} />
      ))}
      {gaps.map((gap, index) => {
        const size = Math.round(gap.to - gap.from);
        const box = gap.axis === 'x' ? { left: `${gap.from}px`, top: `${gap.at}px`, width: `${size}px` } : { top: `${gap.from}px`, left: `${gap.at}px`, height: `${size}px` };
        return (
          <div key={`d${index}`} class={`mg-marks-gap mg-marks-gap-${gap.axis}`} style={box}>
            <span class="mg-marks-size">{size}</span>
          </div>
        );
      })}
      {drop && <div class="mg-marks-drop" style={placed(drop)} />}
      {children}
    </div>
  );
}
