// A sketch painted onto a 2D canvas (moonglass-120, decision 0163): its ground, then each shape from the back to the
// front as the part draws it, a box's edge inside its box, a text's words wrapped to its width, a line from end to end,
// a picture's placeholder a box crossed corner to corner. Given any context with the 2D calls it uses, so it is the
// same in a page (`sketchPicture` makes the PNG) and under test with a context that only records.

import type { SketchShape } from './sketch.ts';
import { boxOf, inOrder } from './sketch.ts';

/** The calls of a 2D canvas context the painting uses. */
export interface PaintContext {
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  font: string;
  textBaseline: unknown;
  save(): void;
  restore(): void;
  beginPath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  roundRect?(x: number, y: number, w: number, h: number, radius: number): void;
}

/** How a sketch's words and edges are drawn: the same measures the part's CSS gives them, the words times the look's size. */
export const SKETCH_TYPE = { size: 14, line: 19, pad: 6, edge: 1, lineWidth: 2 } as const;

export interface PaintOptions {
  width: number;
  height: number;
  /** The slate's ground; none leaves it see-through. */
  ground?: string;
  /** The family the words are drawn in. */
  family?: string;
  /** How round a box's corners are, in pixels: square (0) where none is said, as the part draws them. */
  corners?: number;
  /** The look's size of text (`--mg-size`), which a text's words are drawn times, as the part draws them: 1 where none is said. */
  textSize?: number;
}

/** `text` broken into lines no wider than `width` by `measure`, at its spaces and its own line breaks; a word wider than the width stands alone. */
export function wrapped(text: string, width: number, measure: (words: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/ +/)) {
      const tried = line ? `${line} ${word}` : word;
      if (line && measure(tried) > width) {
        lines.push(line);
        line = word;
      } else line = tried;
    }
    lines.push(line);
  }
  return lines;
}

/** Paints `shapes` on `ctx`, from the back to the front, over the ground. */
export function paintSketch(ctx: PaintContext, shapes: readonly SketchShape[], { width, height, ground, family = 'sans-serif', corners = 0, textSize = 1 }: PaintOptions): void {
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
  }
  const half = SKETCH_TYPE.edge / 2;
  const outline = (x: number, y: number, w: number, h: number) => {
    ctx.beginPath();
    if (corners > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, corners);
    else ctx.rect(x, y, w, h);
  };
  for (const shape of inOrder(shapes)) {
    const box = boxOf(shape);
    ctx.save();
    if (shape.kind === 'line') {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = SKETCH_TYPE.lineWidth;
      ctx.beginPath();
      ctx.moveTo(shape.x, shape.y);
      ctx.lineTo(shape.x + shape.w, shape.y + shape.h);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    ctx.fillStyle = shape.fill;
    outline(box.x, box.y, box.width, box.height);
    ctx.fill();
    if (shape.kind === 'text') {
      ctx.clip();
      ctx.fillStyle = shape.stroke;
      const [size, high] = [SKETCH_TYPE.size * textSize, SKETCH_TYPE.line * textSize];
      ctx.font = `${size}px ${family}`;
      ctx.textBaseline = 'middle';
      const lines = wrapped(shape.text ?? '', box.width - SKETCH_TYPE.pad * 2, (words) => ctx.measureText(words).width);
      lines.forEach((line, index) => ctx.fillText(line, box.x + SKETCH_TYPE.pad, box.y + SKETCH_TYPE.pad + high * index + high / 2));
      ctx.restore();
      continue;
    }
    ctx.strokeStyle = shape.stroke;
    ctx.lineWidth = SKETCH_TYPE.edge;
    outline(box.x + half, box.y + half, Math.max(0, box.width - SKETCH_TYPE.edge), Math.max(0, box.height - SKETCH_TYPE.edge));
    if (shape.kind === 'picture') {
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x + box.width, box.y + box.height);
      ctx.moveTo(box.x + box.width, box.y);
      ctx.lineTo(box.x, box.y + box.height);
    }
    ctx.stroke();
    ctx.restore();
  }
}
