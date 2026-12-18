// A layer of a frame drawn on the GPU (decision 0193): a canvas among the HTML of a `FrameCanvas`'s face, at its box in the
// frame, over what comes before it there and under what comes after. The board's one engine (`boardLayers` of src/gpu,
// the board's `layers`) sets it up as it comes into sight, draws it at the size it is seen and lets it go again.
//
//   <FrameLayer id="shirt" box={{ x: 20, y: 20, width: 240, height: 130 }} drawn={colour} label="A linen shirt"
//     draw={(device) => device.pass(cloth, { into: 'screen', uniforms: [colour] })} />
//
// `draw` draws it whole, whenever it is asked. It is asked again where `drawn` is another value, not where `draw` is
// another function, so one written in place costs nothing.

import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import type { Box } from '../core/snapping.ts';
import type { BoardLayers, LayerDraw } from '../gpu/boardlayers.ts';

/** The frame a face is drawn in, and what draws its board's layers; null where the board was given none. */
export const LayersContext = createContext<{ frame: string; layers: BoardLayers } | null>(null);

export interface FrameLayerProps {
  /** Its own among every layer of the board. */
  id: string;
  /** Where it is in its frame, in the board's pixels. */
  box: Box;
  draw: LayerDraw;
  /** What it shows, as a value: another one has it drawn again. */
  drawn?: unknown;
  /** What it shows, read out; hidden from a reader where none is said. */
  label?: string;
}

/**
 * A picture drawn on the GPU inside a frame of a FrameCanvas, among the frame's own HTML.
 * @helper
 */
export function FrameLayer({ id, box, draw, drawn, label }: FrameLayerProps) {
  const at = useContext(LayersContext);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = at?.layers;
  const frame = at?.frame ?? '';
  const { x, y, width, height } = box;
  const latest = useRef(draw);
  latest.current = draw;
  const away = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (!layers || !canvas.current) return;
    away.current = layers.put({ id, frame, canvas: canvas.current, box: { x, y, width, height }, draw: (device, size) => latest.current(device, size) });
  }, [layers, id, frame, x, y, width, height]);
  // Taken away as it leaves the page or takes another name, not each time its box changes.
  useLayoutEffect(() => () => (away.current?.(), (away.current = null)), [layers, id]);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) first.current = false;
    else layers?.changed(id);
  }, [drawn]);
  return (
    <canvas
      ref={canvas}
      class="mg-framecanvas-layer"
      data-layer={id}
      data-still
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      style={{ left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` }}
    />
  );
}
