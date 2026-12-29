// A curve with points to drag (moonglass-165): temperature against the hour, a tone curve, an oven's bake. The points are the
// app's; each is dragged by the pointer, written onto the page at most once a frame and told to the app once, as it is let go
// (Esc calls it off), and never past the point beside it. A double press adds a point, or takes one away. By the keyboard each
// An app that asks (`onDragging`) is told where the points are while one is dragged, and that the drag is over. Each
// point is a stop of Tab: the arrows move it a step (ten with Shift), + adds one after it and Delete takes it away, each said.
// What may be is plain functions (`src/core/curve.ts`); the app keeps the points and whatever undo it likes. Without
// `onChange` it is only looked at.
//
//   <CurveEditor label="Heating" points={heat} x={{ min: 0, max: 24, step: 0.25, said: hour }} y={{ min: 10, max: 30, step: 0.5, said: degrees }}
//     shape="smooth" onChange={(next, what) => keep(next, what)} />

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CurveAxis, CurvePoint, CurveShape } from '../core/curve.ts';
import { addedPoint, pathThrough, curveSorted, curveTicks, keyMoved, movedPoints, placePoint, pointBeside, pointSaid, removedPoint } from '../core/curve.ts';
import { dragging as moved } from '../core/drag.ts';

export interface CurveEditorProps {
  /** What the curve is, for those who cannot see it. */
  label: string;
  points: readonly CurvePoint[];
  /** The axis along (time, an input) and the one up (what it comes to): their least, most, steps and words. */
  x: CurveAxis;
  y: CurveAxis;
  /** Straight between its points, smooth through them without rising over or falling under them, or held until the next. */
  shape?: CurveShape;
  /** Told the points as they are once a point is let go, moved by a key, added or taken away, with what was done in words. */
  onChange?: (points: CurvePoint[], what: string) => void;
  /**
   * Told while a point is dragged, at most once a frame and only when it has come to another place: all the points as they are
   * drawn, in order, and which is held. Null once as the drag is over, however it ends, after `onChange` where the point
   * moved. Keep these apart from `points`. Never called without `onChange`.
   */
  onDragging?: (points: CurvePoint[] | null, index: number) => void;
  /** The first and the last point keep to the ends of x, as a tone curve's do. */
  held?: boolean;
  /** How few and how many points it may have. */
  least?: number;
  most?: number;
  /** How tall it is, in pixels, its axis' words with it. */
  height?: number;
  /** The look's colour the curve is drawn in, 1 to 8. */
  tone?: number;
}

const ROOM = { top: 12, right: 20, bottom: 26 };

interface Dragged {
  index: number;
  points: CurvePoint[];
}

/**
 * A curve whose points are dragged: a heating curve of temperature against the hour, a tone curve, a profile over time.
 * @also curve editor, drag points on a curve, handles on a line, temperature against time, a heating curve, envelope, transfer curve
 * @not keyframes on a timeline of tracks (that is `TimelineView`), a chart of figures (`Plot`).
 */
export function CurveEditor({ label, points, x, y, shape = 'straight', onChange, onDragging, held = false, least = 2, most = Infinity, height = 240, tone = 1 }: CurveEditorProps) {
  // The newest the app gave, for a drag begun under an older one.
  const whileDragged = useRef(onDragging);
  whileDragged.current = onDragging;
  // What calls off each drag that is on, should the curve be taken off the page meanwhile.
  const drags = useRef(new Set<() => void>());
  useLayoutEffect(() => () => drags.current.forEach((callOff) => callOff()), []);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [said, setSaid] = useState('');
  const focusNext = useRef<number | null>(null);

  useLayoutEffect(() => {
    const measure = () => setWidth(box.current!.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const sorted = useMemo(() => curveSorted(points), [points]);
  const shown = dragged?.points ?? sorted;
  const sayX = x.said ?? ((value: number) => String(+value.toPrecision(6)));
  const sayY = y.said ?? ((value: number) => String(+value.toPrecision(6)));
  const tall = height - ROOM.top - ROOM.bottom;
  const yTicks = y.ticks ?? curveTicks(y.min, y.max, Math.max(2, Math.min(9, Math.floor(tall / 44) + 1)));
  // As wide on the left as the widest of the words up it.
  const left = Math.max(28, Math.max(...yTicks.map((one) => sayY(one).length)) * 7 + 12);
  const wide = Math.max(1, width - left - ROOM.right);
  const xTicks = x.ticks ?? curveTicks(x.min, x.max, Math.max(2, Math.min(11, Math.floor(wide / 90) + 1)));
  const place = (point: CurvePoint) => [left + ((point.x - x.min) / (x.max - x.min || 1)) * wide, ROOM.top + (1 - (point.y - y.min) / (y.max - y.min || 1)) * tall] as const;
  const at = (clientX: number, clientY: number): CurvePoint => {
    const { left: boxLeft, top: boxTop } = box.current!.getBoundingClientRect();
    return { x: x.min + ((clientX - boxLeft - left) / wide) * (x.max - x.min), y: y.min + (1 - (clientY - boxTop - ROOM.top) / tall) * (y.max - y.min) };
  };
  const sayPoint = (point: CurvePoint) => pointSaid(point, x, y);
  const tell = (next: CurvePoint[], what: string, focus: number | null = null) => {
    focusNext.current = focus;
    setSaid(what);
    onChange?.(next, what);
  };

  // A point added or taken away by the keys has the keyboard, or the one before it does.
  useLayoutEffect(() => {
    const index = focusNext.current;
    if (index === null) return;
    focusNext.current = null;
    box.current?.querySelectorAll<HTMLElement>('.mg-curve-point')[Math.min(index, sorted.length - 1)]?.focus();
  }, [sorted]);

  const press = (index: number, event: PointerEvent) => {
    if (event.button !== 0) return;
    const handle = event.currentTarget as HTMLElement;
    handle.focus({ preventScroll: true });
    if (!onChange) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    const from = { x: event.clientX, y: event.clientY };
    // Held where it was taken, not by its middle, so that it does not jump to the pointer.
    const [px, py] = place(sorted[index]!);
    const { left: boxLeft, top: boxTop } = box.current!.getBoundingClientRect();
    const grip = { x: from.x - boxLeft - px, y: from.y - boxTop - py };
    let latest: CurvePoint[] | null = null;
    let wanted: CurvePoint | null = null;
    let asked: number | null = null;
    // Where the held point was when the app was last told, once it has been.
    let told: CurvePoint | null = null;
    const draw = () => {
      asked = null;
      if (!wanted) return;
      latest = movedPoints(sorted, index, wanted, x, y, held);
      setDragged({ index, points: latest });
      const [last, now] = [told ?? sorted[index]!, latest[index]!];
      if (!whileDragged.current || (now.x === last.x && now.y === last.y)) return;
      told = now;
      whileDragged.current(latest, index);
    };
    const move = (event: PointerEvent) => {
      if (!latest && !moved(from, { x: event.clientX, y: event.clientY })) return;
      wanted = at(event.clientX - grip.x, event.clientY - grip.y);
      if (asked === null) asked = requestAnimationFrame(draw);
    };
    const finish = (calledOff: boolean) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      if (asked !== null) cancelAnimationFrame(asked);
      if (!calledOff && wanted) latest = movedPoints(sorted, index, wanted, x, y, held);
      drags.current.delete(cancel);
      setDragged(null);
      const [was, now] = [sorted[index]!, latest?.[index]];
      // The change first, so that an app showing the dragged points over the kept ones never shows the old ones between.
      if (!calledOff && latest && now && (now.x !== was.x || now.y !== was.y)) tell(latest, `Moved the point at ${sayPoint(was)} to ${sayPoint(now)}`);
      if (told) whileDragged.current?.(null, index);
    };
    const up = () => finish(false);
    const cancel = () => finish(true);
    const escape = (key: KeyboardEvent) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      finish(true);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
    drags.current.add(cancel);
  };

  const remove = (index: number) => {
    const next = removedPoint(sorted, index, least, held);
    if (!next) return setSaid(held && (index === 0 || index === sorted.length - 1) ? 'The ends stay where they are.' : `The curve keeps at least ${least} points.`);
    tell(next, `Took away the point at ${sayPoint(sorted[index]!)}`, Math.max(0, index - 1));
  };
  const add = (point: CurvePoint | null) => {
    const made = point && addedPoint(sorted, point, x, y, most);
    if (!made) return setSaid(sorted.length >= most ? `The curve has at most ${most} points.` : point ? 'There is a point there already.' : 'There is no room beside it for another point.');
    tell(made.points, `Added a point at ${sayPoint(made.points[made.index]!)}`, made.index);
  };
  const keys = (index: number, event: KeyboardEvent) => {
    if (!onChange || event.altKey || event.metaKey || event.ctrlKey) return;
    const point = sorted[index]!;
    const by = keyMoved(event.key, event.shiftKey, x, y);
    if (by) {
      event.preventDefault();
      const now = placePoint(sorted, index, { x: point.x + by.x, y: point.y + by.y }, x, y, held);
      if (now.x === point.x && now.y === point.y) return setSaid(`${sayPoint(point)}, as far as it goes`);
      return tell(movedPoints(sorted, index, now, x, y, held), `Moved to ${sayPoint(now)}`, index);
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      return remove(index);
    }
    if (event.key === '+' || event.key === '=' || event.key === 'Insert') {
      event.preventDefault();
      add(pointBeside(sorted, index, shape, x, y));
    }
  };

  const shownAt = dragged?.index ?? pointed ?? focused;
  const tipped = shownAt !== null && shown[shownAt] ? shown[shownAt]! : null;
  const ends = shown.length ? [place(shown[0]!), place(shown.at(-1)!)] : [];
  const hint = onChange ? ': Tab goes from point to point, the arrows move one, + adds one after it, Delete takes it away; a double press adds a point or takes one away' : '';
  return (
    <div
      ref={box}
      class="mg-curve"
      role="group"
      aria-label={`${label}${hint}`}
      data-shape={shape}
      data-edits={onChange ? '' : undefined}
      data-dragging={dragged ? '' : undefined}
      style={{ height: `${height}px`, '--mg-curve-tone': `var(--mg-cat-${((tone - 1) & 7) + 1})` }}
      onDblClick={(event) => {
        if (!onChange || (event.target as Element).closest('.mg-curve-point')) return;
        const point = at(event.clientX, event.clientY);
        if (point.x < x.min || point.x > x.max || point.y < y.min || point.y > y.max) return;
        add(point);
      }}
    >
      {width > 0 && (
        <svg class="mg-curve-plot" width={width} height={height} aria-hidden="true">
          {xTicks.map((one) => (
            <line key={`x${one}`} class="mg-curve-grid" x1={place({ x: one, y: y.min })[0]} x2={place({ x: one, y: y.min })[0]} y1={ROOM.top} y2={ROOM.top + tall} />
          ))}
          {yTicks.map((one) => (
            <line key={`y${one}`} class="mg-curve-grid" x1={left} x2={left + wide} y1={place({ x: x.min, y: one })[1]} y2={place({ x: x.min, y: one })[1]} />
          ))}
          <rect class="mg-curve-edge" x={left} y={ROOM.top} width={wide} height={tall} />
          {ends.length > 0 && <path class="mg-curve-beyond" d={`M${left} ${ends[0]![1]}H${ends[0]![0]}M${ends[1]![0]} ${ends[1]![1]}H${left + wide}`} />}
          <path class="mg-curve-line" d={pathThrough(shown, shape, place)} />
        </svg>
      )}
      {width > 0 &&
        xTicks.map((one) => (
          <span key={`x${one}`} class="mg-curve-tick" data-axis="x" aria-hidden="true" style={{ left: `${place({ x: one, y: y.min })[0]}px`, top: `${ROOM.top + tall + 6}px` }}>
            {sayX(one)}
          </span>
        ))}
      {width > 0 &&
        yTicks.map((one) => (
          <span key={`y${one}`} class="mg-curve-tick" data-axis="y" aria-hidden="true" style={{ right: `${width - left + 6}px`, top: `${place({ x: x.min, y: one })[1]}px` }}>
            {sayY(one)}
          </span>
        ))}
      {width > 0 &&
        shown.map((point, index) => {
          const [px, py] = place(point);
          return (
            <span
              key={index}
              class="mg-curve-point"
              role="button"
              aria-roledescription="point"
              aria-label={`Point ${index + 1} of ${shown.length}: ${sayPoint(point)}`}
              tabIndex={0}
              data-dragged={dragged?.index === index ? '' : undefined}
              style={{ left: `${px}px`, top: `${py}px` }}
              onPointerDown={(event) => press(index, event)}
              onPointerEnter={() => setPointed(index)}
              onPointerLeave={() => setPointed(null)}
              onFocus={() => setFocused(index)}
              onBlur={() => setFocused(null)}
              onKeyDown={(event) => keys(index, event)}
              onDblClick={() => onChange && remove(index)}
            />
          );
        })}
      {tipped && width > 0 && (
        <span
          class="mg-curve-tip"
          aria-hidden="true"
          data-below={place(tipped)[1] < 40 || undefined}
          data-side={place(tipped)[0] < 70 ? 'right' : place(tipped)[0] > width - 70 ? 'left' : undefined}
          style={{ left: `${place(tipped)[0]}px`, top: `${place(tipped)[1]}px` }}
        >
          {sayPoint(tipped)}
        </span>
      )}
      <p class="mg-curve-said" role="status">
        {said}
      </p>
    </div>
  );
}
