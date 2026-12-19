// A sketch canvas (moonglass-120, decision 0163): a blank slate of the app's size with a row of tools over it (Select,
// Box, Text, Line, Picture, a swatch for the fill and one for the stroke, the grid, undo and redo). A shape is drawn by
// a drag (a press puts one of its kind's size), chosen by a press, moved by a drag and resized from the design canvas's
// handles (`CanvasMarks`), brought onto the others' edges and middles and the slate's within six pixels with the
// guides where they met (the core's `snapped`), and onto the grid where it shows. Everything is done by the keys too,
// through the kit's keymap (`sketchKeys`, which needs the `app`): a tool by its letter, a shape drawn by the arrows and
// Enter, Tab from shape to shape, the arrows moving one and Alt with them resizing it, Delete, Ctrl+Z and Ctrl+Shift+Z.
//
//   <SketchCanvas app={app} width={640} height={400} shapes={seed} onChange={setShapes} control={(sketch) => …} />
//
// It takes and gives a list of shapes (`SketchShape`: kind, x, y, w, h, text, fill, stroke, order); `onChange` is told
// the list after each change is made whole (a drag as it is let go), and a list handed in that is not the one it gave
// is put in its place as a step that can be undone. `control` hands the app the list, a seed, undo and redo, and the
// slate as a picture (`sketchPicture`: a PNG as data, painted here, fetching nothing). Its colours are the look's
// (`--mg-sketch-*`), its corners square unless `corners` says, and nothing in it moves by itself.

import { focusLater } from '../core/keyboard.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { History } from '../core/history.ts';
import type { Box, Gap, Guide, Handle } from '../core/snapping.ts';
import { gaps as gapsOf, resizedFrom, SNAP } from '../core/snapping.ts';
import type { Point, SketchKind, SketchShape, SketchTool } from '../core/sketch.ts';
import { added, boxOf, changed, cutTo, drawnBetween, drawnMoving, hexOfComputed, inOrder, intoBox, KIND_NAMES, keptOn, newId, onGrid, onSlate, PRESS_WITHIN, readShapes, removed, reordered, SEE_THROUGH, shapeAt, shapeSaid, sized, snapSketch, stepped } from '../core/sketch.ts';
import { sketchKeys } from '../core/sketchkeys.ts';
import { paintSketch } from '../core/sketchpaint.ts';
import { CanvasMarks } from './canvasmarks.tsx';
import { mac } from './palette.tsx';
import { SketchBar } from './sketchbar.tsx';

export interface SketchControl {
  /** What is drawn now, from the back to the front. */
  shapes(): SketchShape[];
  /** Puts `list` on the slate in place of what is there, as a step that can be undone; the sentence where it is refused. */
  seed(list: unknown): string | null;
  undo(): boolean;
  redo(): boolean;
  /** The slate as a PNG, as a data address, `scale` times its size (1 where none is said). */
  picture(scale?: number): string;
}

export interface SketchCanvasProps {
  /** The slate's size, in its own pixels. */
  width: number;
  height: number;
  /** The shapes it starts with, and a list put in place of what is drawn whenever one that it did not give is handed in. */
  shapes?: readonly SketchShape[];
  /** The list after each change is made whole, from the back to the front. */
  onChange?: (shapes: SketchShape[]) => void;
  /** A list handed in that could not be drawn, in a sentence. */
  onRefused?: (sentence: string) => void;
  /** The kit's app, whose keymap the keys are heard through; without it the slate is worked by the pointer alone. */
  app?: MoonGlass;
  /** The grid's square, in pixels (8 where none is said), and whether it shows at first. */
  grid?: number;
  gridShown?: boolean;
  /** How round a shape's corners are: square (0) where none is said. */
  corners?: number;
  /** What the slate is called, to the reader. */
  label?: string;
  /** Colours offered under the swatches' picker. */
  swatches?: readonly string[];
  /** Hands the app what works the canvas from outside it, and null as it goes. */
  control?: (sketch: SketchControl | null) => void;
  class?: string;
}

type Held =
  | { kind: 'draw'; shape: SketchKind; from: Point; start: Point; started: boolean; others: Box[] }
  | { kind: 'move'; id: string; start: Box; from: Point; started: boolean; others: Box[] }
  | { kind: 'resize'; id: string; side: Handle; start: Box; from: Point; others: Box[] };

interface Marks {
  guides: Guide[];
  gaps: Gap[];
}
const NONE: Marks = { guides: [], gaps: [] };

/** A keyboard's drawing: where the cursor is, and where the shape began once Enter was pressed. */
interface Cursor {
  at: Point;
  from: Point | null;
}

/** State kept beside a ref of it, so a key pressed before the next drawing reads what is so. */
function useHeld<T>(initial: T | (() => T)): [T, (value: T) => void, { current: T }] {
  const [value, setValue] = useState(initial);
  const ref = useRef(value);
  const set = (next: T) => {
    ref.current = next;
    setValue(next);
  };
  return [value, set, ref];
}

/** A colour of the look, as hex, read from the custom property `name` where `element` is. */
function lookColour(element: Element, name: string, otherwise: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(${name})`;
  probe.hidden = true;
  element.appendChild(probe);
  const seen = hexOfComputed(getComputedStyle(probe).color);
  probe.remove();
  return seen ?? otherwise;
}

/** `shapes` painted on a canvas of `width` by `height` (times `scale`) and given back as a PNG data address. Nothing is fetched. */
export function sketchPicture(shapes: readonly SketchShape[], { width, height, ground, family, corners, textSize, scale = 1 }: { width: number; height: number; ground?: string; family?: string; corners?: number; textSize?: number; scale?: number }): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(scale, scale);
  paintSketch(ctx, shapes, { width, height, ground, family, corners, textSize });
  return canvas.toDataURL('image/png');
}

/** One shape as the slate draws it; `pending` while it is being drawn. */
function Drawn({ shape, corners, pending }: { shape: SketchShape; corners: number; pending?: boolean }) {
  const box = boxOf(shape);
  if (shape.kind === 'line') {
    const pad = 6;
    return (
      <svg class="mg-sketchcanvas-shape" data-shape={pending ? undefined : shape.id} data-pending={pending ? '' : undefined} data-kind="line" style={{ left: `${box.x - pad}px`, top: `${box.y - pad}px`, width: `${box.width + pad * 2}px`, height: `${box.height + pad * 2}px` }}>
        <line x1={shape.x - box.x + pad} y1={shape.y - box.y + pad} x2={shape.x + shape.w - box.x + pad} y2={shape.y + shape.h - box.y + pad} stroke={shape.stroke} stroke-width="2" />
      </svg>
    );
  }
  return (
    <div
      class="mg-sketchcanvas-shape"
      data-shape={pending ? undefined : shape.id}
      data-pending={pending ? '' : undefined}
      data-kind={shape.kind}
      style={{ left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, background: shape.fill, borderColor: shape.kind === 'text' ? 'transparent' : shape.stroke, color: shape.stroke, borderRadius: corners ? `${corners}px` : undefined }}
    >
      {shape.kind === 'text' && shape.text}
      {shape.kind === 'picture' && (
        <svg class="mg-sketchcanvas-cross" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 100 100M100 0 0 100" stroke={shape.stroke} stroke-width="1" vector-effect="non-scaling-stroke" fill="none" />
        </svg>
      )}
    </div>
  );
}

/**
 * A slate to draw a sketch on: lines, boxes, words and colours, told to the app as plain shapes.
 * @panel
 * @also whiteboard, drawing, shapes, doodle, canvas I draw on, pictures placed and moved on it
 */
export function SketchCanvas({ width, height, shapes: given, onChange, onRefused, app, grid: square = 8, gridShown = false, corners = 0, label = 'Sketch', swatches, control, class: own }: SketchCanvasProps) {
  const slate = { width, height };
  const first = useMemo(() => {
    if (!given) return [] as SketchShape[];
    const read = readShapes(given);
    return 'shapes' in read ? read.shapes : [];
  }, []);
  const history = useMemo(() => new History<readonly SketchShape[]>(first, 'Open'), []);
  const [shapes, show, live] = useHeld<readonly SketchShape[]>(first);
  const [tool, setTool, toolNow] = useHeld<SketchTool>('select');
  const [chosen, choose, chosenNow] = useHeld<string | null>(null);
  const [cursor, setCursor, cursorNow] = useHeld<Cursor | null>(null);
  const [grid, setGrid, gridNow] = useHeld(gridShown);
  const [marks, setMarks] = useState<Marks>(NONE);
  const [pending, setPending, pendingNow] = useHeld<SketchShape | null>(null);
  const [editing, setEditing, editingNow] = useHeld<{ id: string; words: string } | null>(null);
  const [colours, setColours, coloursNow] = useHeld({ fill: '#2a2f3a', stroke: '#e7ecfb' });
  const [, heard] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLInputElement>(null);
  const held = useRef<Held | null>(null);
  const latest = useRef<PointerEvent | null>(null);
  const frame = useRef(0);
  const told = useRef<readonly SketchShape[] | null>(null);
  const colouring = useRef<{ id: string; which: 'fill' | 'stroke' } | null>(null);

  useEffect(() => history.listen(() => heard((n) => n + 1)), [history]);
  // The look's colours, read once the slate is on the page: the next shape's fill and stroke.
  useLayoutEffect(() => {
    if (stage.current) setColours({ fill: lookColour(stage.current, '--mg-sketch-fill', '#2a2f3a'), stroke: lookColour(stage.current, '--mg-sketch-stroke', '#e7ecfb') });
    if (given && 'refused' in readShapes(given)) onRefused?.((readShapes(given) as { refused: string }).refused);
  }, []);

  // The app's latest, for what `control` hands it, which is made once.
  const changeNow = useRef(onChange);
  changeNow.current = onChange;
  const tell = (next: readonly SketchShape[]) => {
    const list = inOrder(next);
    told.current = list;
    changeNow.current?.(list);
  };
  /** A change made whole: a step that can be undone, told to the app. */
  const commit = (next: readonly SketchShape[], what: string) => {
    colouring.current = null;
    history.push(next, what);
    show(next);
    tell(next);
  };
  const walk = (next: readonly SketchShape[] | null) => {
    if (!next) return false;
    colouring.current = null;
    show(next);
    if (chosenNow.current && !next.some((one) => one.id === chosenNow.current)) choose(null);
    setEditing(null);
    tell(next);
    return true;
  };
  const undo = () => walk(history.undo());
  const redo = () => walk(history.redo());
  const seed = (list: unknown): string | null => {
    const read = readShapes(list);
    if ('refused' in read) return read.refused;
    choose(null);
    commit(read.shapes, 'Put in');
    return null;
  };

  // A list handed in that is not the one it gave is put in place of what is drawn.
  useEffect(() => {
    if (!given || given === told.current || given === live.current || given === first) return;
    const refused = seed(given);
    if (refused) onRefused?.(refused);
  }, [given]);

  const ground = () => (stage.current ? lookColour(stage.current, '--mg-sketch-ground', '#ffffff') : '#ffffff');
  const family = () => (stage.current ? getComputedStyle(stage.current).fontFamily : 'sans-serif');
  const textSize = () => (stage.current ? parseFloat(getComputedStyle(stage.current).getPropertyValue('--mg-size')) || 1 : 1);
  useEffect(() => {
    control?.({
      shapes: () => inOrder(live.current),
      seed,
      undo,
      redo,
      picture: (scale = 1) => sketchPicture(live.current, { width, height, ground: ground(), family: family(), corners, textSize: textSize(), scale }),
    });
    return () => control?.(null);
  }, [control, width, height, corners]);

  const pointOf = (event: PointerEvent): Point => {
    const rect = stage.current!.getBoundingClientRect();
    return onSlate({ x: event.clientX - rect.left, y: event.clientY - rect.top }, slate);
  };
  const othersOf = (id: string | null) => live.current.filter((one) => one.id !== id).map(boxOf);
  const step = () => (gridNow.current ? square : 0);
  const fresh = (kind: SketchKind, place: Pick<SketchShape, 'x' | 'y' | 'w' | 'h'>, id = newId(live.current, kind)): SketchShape => ({
    id,
    kind,
    ...place,
    ...(kind === 'text' ? { text: 'Text' } : {}),
    fill: kind === 'text' ? SEE_THROUGH : coloursNow.current.fill,
    stroke: coloursNow.current.stroke,
    order: live.current.length,
  });
  /** A point brought onto what is near: the others' lines and the slate's, or the grid. */
  const snapPoint = (point: Point, others: readonly Box[]): Point => {
    const met = snapSketch({ ...point, width: 0, height: 0 }, { x: 'both', y: 'both' }, others, slate, SNAP, step());
    return onSlate({ x: met.box.x, y: met.box.y }, slate);
  };
  /** A shape drawn whole: put at the front, chosen, the tool back to Select, a text's words opened to be written. */
  const put = (shape: SketchShape) => {
    commit(added(live.current, shape), `${KIND_NAMES[shape.kind]}`);
    choose(shape.id);
    setTool('select');
    setCursor(null);
    setPending(null);
    if (shape.kind === 'text') setEditing({ id: shape.id, words: shape.text ?? '' });
  };

  const drag = (event: PointerEvent) => {
    const now = held.current;
    if (!now) return;
    const point = pointOf(event);
    const [dx, dy] = [point.x - now.from.x, point.y - now.from.y];
    if (now.kind === 'draw') {
      if (!now.started && Math.hypot(dx, dy) < PRESS_WITHIN) return;
      now.started = true;
      let place: Pick<SketchShape, 'x' | 'y' | 'w' | 'h'>;
      let guides: Guide[] = [];
      if (now.shape === 'line') {
        const to = snapPoint(point, now.others);
        place = drawnBetween('line', now.start, to);
      } else {
        const raw = drawnBetween(now.shape, now.start, point);
        const met = snapSketch(boxOf(raw), drawnMoving(now.start, point), now.others, slate, SNAP, step());
        const box = cutTo(met.box, slate);
        guides = met.guides;
        place = { x: box.x, y: box.y, w: box.width, h: box.height };
      }
      setPending(fresh(now.shape, place, 'drawing'));
      setMarks({ guides, gaps: [] });
      return;
    }
    if (now.kind === 'move' && !now.started && Math.hypot(dx, dy) < PRESS_WITHIN) return;
    if (now.kind === 'move') now.started = true;
    const met = now.kind === 'move' ? snapSketch({ ...now.start, x: now.start.x + dx, y: now.start.y + dy }, { x: 'both', y: 'both' }, now.others, slate, SNAP, step()) : (() => {
      const sizedBox = resizedFrom(now.start, now.side, dx, dy);
      return snapSketch(sizedBox.box, sizedBox.moving, now.others, slate, SNAP, step());
    })();
    const box = now.kind === 'move' ? keptOn(met.box, slate) : cutTo(met.box, slate);
    show(changed(live.current, now.id, (one) => intoBox(one, box)));
    setMarks({ guides: met.guides, gaps: gapsOf(box, now.others) });
  };
  const moved = (event: PointerEvent) => {
    if (!held.current) return;
    latest.current = event;
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        if (latest.current) drag(latest.current);
      });
  };
  const down = (event: PointerEvent) => {
    if (event.button !== 0 || editingNow.current) return;
    event.preventDefault();
    stage.current!.focus({ preventScroll: true });
    stage.current!.setPointerCapture?.(event.pointerId);
    const point = pointOf(event);
    const kind = toolNow.current;
    setCursor(null);
    if (kind !== 'select') {
      const others = othersOf(null);
      held.current = { kind: 'draw', shape: kind, from: point, start: snapPoint(point, others), started: false, others };
      return;
    }
    const hit = shapeAt(live.current, point);
    choose(hit?.id ?? null);
    colouring.current = null;
    if (hit) held.current = { kind: 'move', id: hit.id, start: boxOf(hit), from: point, started: false, others: othersOf(hit.id) };
  };
  const startResize = (side: Handle, id: string, event: PointerEvent) => {
    const shape = live.current.find((one) => one.id === id);
    if (!shape || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    stage.current!.focus({ preventScroll: true });
    stage.current!.setPointerCapture?.(event.pointerId);
    held.current = { kind: 'resize', id, side, start: boxOf(shape), from: pointOf(event), others: othersOf(id) };
  };
  const up = (event: PointerEvent) => {
    const now = held.current;
    if (!now) return;
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    }
    drag(event);
    held.current = null;
    setMarks(NONE);
    if (now.kind === 'draw') {
      const drawn = pendingNow.current;
      const end = drawn && now.started ? { x: drawn.x, y: drawn.y, w: drawn.w, h: drawn.h } : null;
      setPending(null);
      const placed = end ?? drawnBetween(now.shape, now.start, now.start);
      put(fresh(now.shape, sized(now.shape, placed)));
    } else if (now.kind === 'resize' || now.started) commit(live.current, now.kind === 'move' ? 'Move' : 'Resize');
  };

  /** A tool chosen; by the keys, its cursor put on the slate to draw from. */
  const pickTool = (next: SketchTool, byKeys: boolean) => {
    setTool(next);
    setPending(null);
    if (next === 'select' || !byKeys) return setCursor(null);
    const at = cursorNow.current?.at ?? { x: onGrid(Math.round(width / 2), step() || 1), y: onGrid(Math.round(height / 2), step() || 1) };
    setCursor({ at, from: null });
  };
  const preview = (next: Cursor) => {
    setCursor(next);
    const kind = toolNow.current;
    setPending(next.from && kind !== 'select' ? fresh(kind, drawnBetween(kind, next.from, next.at), 'drawing') : null);
  };
  const nudge = (dx: number, dy: number): boolean => {
    const drawing = cursorNow.current;
    if (drawing) return preview({ ...drawing, at: onSlate({ x: drawing.at.x + dx, y: drawing.at.y + dy }, slate) }), true;
    if (toolNow.current !== 'select') return pickTool(toolNow.current, true), true;
    const id = chosenNow.current;
    const shape = id ? live.current.find((one) => one.id === id) : null;
    if (!shape) return false;
    const box = boxOf(shape);
    commit(changed(live.current, shape.id, (one) => intoBox(one, keptOn({ ...box, x: box.x + dx, y: box.y + dy }, slate))), 'Move');
    return true;
  };
  const grow = (dw: number, dh: number): boolean => {
    const id = chosenNow.current;
    const shape = id ? live.current.find((one) => one.id === id) : null;
    if (!shape) return false;
    const box = boxOf(shape);
    const least = shape.kind === 'line' ? 0 : 1;
    commit(changed(live.current, shape.id, (one) => intoBox(one, cutTo({ ...box, width: Math.max(least, box.width + dw), height: Math.max(least, box.height + dh) }, slate))), 'Resize');
    return true;
  };
  const act = (command: string): boolean => {
    const far = command.endsWith('-far');
    const by = step() ? step() * (far ? 5 : 1) : far ? 10 : 1;
    const name = command.replace(/-far$/, '');
    if (command.startsWith('sketch.tool.')) return pickTool(command.slice('sketch.tool.'.length) as SketchTool, true), true;
    switch (name) {
      case 'sketch.left':
        return nudge(-by, 0);
      case 'sketch.right':
        return nudge(by, 0);
      case 'sketch.up':
        return nudge(0, -by);
      case 'sketch.down':
        return nudge(0, by);
      case 'sketch.narrower':
        return grow(-by, 0);
      case 'sketch.wider':
        return grow(by, 0);
      case 'sketch.shorter':
        return grow(0, -by);
      case 'sketch.taller':
        return grow(0, by);
      case 'sketch.enter': {
        const kind = toolNow.current;
        const drawing = cursorNow.current;
        if (kind !== 'select') {
          if (!drawing) return pickTool(kind, true), true;
          if (!drawing.from) return preview({ ...drawing, from: drawing.at }), true;
          put(fresh(kind, sized(kind, drawnBetween(kind, drawing.from, drawing.at))));
          setCursor(null);
          return true;
        }
        const shape = live.current.find((one) => one.id === chosenNow.current);
        if (shape?.kind !== 'text') return false;
        setEditing({ id: shape.id, words: shape.text ?? '' });
        return true;
      }
      case 'sketch.cancel':
        if (cursorNow.current?.from) return preview({ ...cursorNow.current, from: null }), true;
        if (toolNow.current !== 'select') return pickTool('select', true), true;
        if (chosenNow.current) return choose(null), true;
        return false;
      case 'sketch.next':
      case 'sketch.previous': {
        if (toolNow.current !== 'select') pickTool('select', true);
        const next = stepped(live.current, chosenNow.current, name === 'sketch.next' ? 1 : -1);
        choose(next);
        colouring.current = null;
        return next !== null;
      }
      case 'sketch.delete': {
        const id = chosenNow.current;
        if (!id || !live.current.some((one) => one.id === id)) return false;
        commit(removed(live.current, id), 'Delete');
        choose(null);
        return true;
      }
      case 'sketch.forward':
      case 'sketch.backward': {
        const id = chosenNow.current;
        if (!id) return false;
        commit(reordered(live.current, id, name === 'sketch.forward' ? 1 : -1), name === 'sketch.forward' ? 'Bring forward' : 'Send backward');
        return true;
      }
      case 'sketch.grid':
        setGrid(!gridNow.current);
        return true;
      case 'sketch.undo':
        return undo();
      case 'sketch.redo':
        return redo();
    }
    return false;
  };
  const acting = useRef(act);
  acting.current = act;
  useEffect(() => (app && root.current ? sketchKeys(app, root.current, (id) => acting.current(id)) : undefined), [app]);

  // A text's words written in place: Enter or leaving keeps them, Esc puts back what they were.
  useLayoutEffect(() => {
    if (editing) focusLater(() => words.current, { then: () => words.current?.select() });
  }, [editing?.id]);
  const endWords = (keep: boolean, refocus = true) => {
    const now = editingNow.current;
    if (!now) return;
    setEditing(null);
    const shape = live.current.find((one) => one.id === now.id);
    if (keep && shape && (shape.text ?? '') !== now.words) commit(changed(live.current, now.id, (one) => ({ ...one, text: now.words })), 'Words');
    // Given back at once, by Enter or Esc, while the box of words still holds it; a box left for elsewhere keeps where it went.
    if (refocus) stage.current?.focus({ preventScroll: true });
  };

  const colour = (which: 'fill' | 'stroke', value: string) => {
    const id = chosenNow.current;
    if (!id) return setColours({ ...coloursNow.current, [which]: value });
    const next = changed(live.current, id, (one) => ({ ...one, [which]: value }));
    const going = colouring.current;
    if (going && going.id === id && going.which === which) {
      history.replace(next, which === 'fill' ? 'Fill' : 'Stroke');
      show(next);
      tell(next);
    } else {
      commit(next, which === 'fill' ? 'Fill' : 'Stroke');
      colouring.current = { id, which };
    }
  };

  const ordered = inOrder(shapes);
  const picked = chosen ? (ordered.find((one) => one.id === chosen) ?? null) : null;
  const typing = editing ? (ordered.find((one) => one.id === editing.id) ?? null) : null;
  const keysFor = (id: string) => (app ? keysOf(app.bindings(), id, mac)[0] : undefined);
  const said = cursor
    ? cursor.from
      ? `Drawing a ${KIND_NAMES[tool as SketchKind].toLowerCase()} from ${Math.round(cursor.from.x)}, ${Math.round(cursor.from.y)} to ${Math.round(cursor.at.x)}, ${Math.round(cursor.at.y)}: Enter to end it, Esc to stop`
      : `${KIND_NAMES[tool as SketchKind]}: at ${Math.round(cursor.at.x)}, ${Math.round(cursor.at.y)}; the arrows move, Enter begins`
    : picked
      ? `${shapeSaid(picked)}, chosen`
      : tool !== 'select'
        ? `${KIND_NAMES[tool]}: drag on the slate, or the arrows and Enter`
        : `${ordered.length} ${ordered.length === 1 ? 'shape' : 'shapes'}`;
  return (
    <div ref={root} class={`mg-sketchcanvas${own ? ` ${own}` : ''}`} style={{ '--mg-sketch-width': `${width}px` }}>
      <SketchBar
        tool={tool}
        onTool={(next) => pickTool(next, false)}
        fill={picked ? picked.fill : colours.fill}
        stroke={picked ? picked.stroke : colours.stroke}
        colouring={picked ? shapeSaid(picked) : 'the next shape'}
        onColour={colour}
        grid={grid}
        onGrid={() => setGrid(!gridNow.current)}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={undo}
        onRedo={redo}
        keysOf={keysFor}
        swatches={swatches}
      />
      <div class="mg-sketchcanvas-room">
        <div
          ref={stage}
          class="mg-sketchcanvas-stage"
          tabIndex={0}
          role="application"
          aria-roledescription="sketch"
          aria-label={label}
          data-tool={tool}
          data-grid={grid ? '' : undefined}
          style={{ width: `${width}px`, height: `${height}px`, '--mg-sketch-square': `${square}px` }}
          onPointerDown={down}
          onPointerMove={moved}
          onPointerUp={up}
          onPointerCancel={up}
          onDblClick={(event) => {
            const hit = shapeAt(live.current, pointOf(event as unknown as PointerEvent));
            if (hit?.kind === 'text') setEditing({ id: hit.id, words: hit.text ?? '' });
          }}
        >
          {ordered.map((one) => (
            <Drawn key={one.id} shape={one} corners={corners} />
          ))}
          {pending && <Drawn shape={pending} corners={corners} pending />}
          <CanvasMarks selected={picked && !pending ? [{ id: picked.id, box: boxOf(picked), name: KIND_NAMES[picked.kind] }] : []} handles={!typing} guides={marks.guides} gaps={marks.gaps} onHandle={startResize} />
          {cursor && <span class="mg-sketchcanvas-cursor" aria-hidden="true" style={{ left: `${cursor.at.x}px`, top: `${cursor.at.y}px` }} />}
          {typing && editing && (
            <input
              ref={words}
              class="mg-sketchcanvas-words"
              aria-label="The text’s words"
              value={editing.words}
              spellcheck={false}
              style={{ left: `${boxOf(typing).x}px`, top: `${boxOf(typing).y}px`, width: `${boxOf(typing).width}px`, height: `${boxOf(typing).height}px`, color: typing.stroke }}
              onInput={(event) => setEditing({ id: editing.id, words: event.currentTarget.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') (event.preventDefault(), event.stopPropagation(), endWords(true));
                else if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), endWords(false));
              }}
              onBlur={() => endWords(true, false)}
              onPointerDown={(event) => event.stopPropagation()}
            />
          )}
        </div>
      </div>
      <p class="mg-sketchcanvas-said" aria-live="polite" data-said="">
        {said}
      </p>
    </div>
  );
}
