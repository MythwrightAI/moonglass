// __Title__: what it is for, in a sentence a person would say. Change this one: it is a small whole example of a panel
// drawn by its own code, a line over two axes whose points are dragged, or moved by the arrows.
//
// It is plain: it is given what it shows and says what was asked of it. It fetches nothing, keeps none of the app's data,
// and draws nothing until it has it. What it decides is in `logic.ts`, with its tests; its states are in `states.tsx`.
//
//   <__Name__ points={plan} long={24} most={100} says={({ at, value }) => `${value}% at ${at}:00`} onChange={api.keep} />

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ask } from '__KIT__/src/core/cells.ts';
import { dragging } from '__KIT__/src/core/drag.ts';
import type { Answer } from '__KIT__/src/core/windowed.ts';
import type { Place, Point } from './logic.ts';
import { marksOf, moved, pathOf, placeOf, scaleOf, valueAt } from './logic.ts';

// 1. What it is given and what it tells the app: write this first. Every option has a line saying what it is.
export interface __Name__Props {
  /** The line's points, in order along it; null while they are not known yet. */
  points: readonly Point[] | null;
  /** What its far end and its top are worth; both begin at 0. */
  long: number;
  most: number;
  /** A point in words, as a person says it: it is shown, and read to those who cannot see the line. */
  says: (point: Point) => string;
  /** Told the whole line once, as a point is let go: yes (nothing), with `points` given anew, or a sentence saying why not. */
  onChange: (points: Point[]) => Answer | Promise<Answer>;
}

/** One point being moved: from what, and to what so far. `pressed` is where the pointer took it; none by the keys. */
interface Held {
  index: number;
  from: readonly Point[];
  now: Point[] | null;
  pressed: Place | null;
}

const ARROWS: Record<string, Point> = { ArrowLeft: { at: -1, value: 0 }, ArrowRight: { at: 1, value: 0 }, ArrowUp: { at: 0, value: 1 }, ArrowDown: { at: 0, value: -1 } };

// 2. One line over it, in the words a person would ask for it by: the list of parts is written from it.
/**
 * A line over two axes, shaped by dragging its points or by the arrows.
 * @panel
 * @also curve, envelope, schedule, ramp
 */
export function __Name__({ points, long, most, says, onChange }: __Name__Props) {
  // What is drawn in place of the app's own line, while a point is moved and until the app has answered.
  const [mine, setMine] = useState<readonly Point[] | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [chosen, setChosen] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const room = useRef<HTMLDivElement>(null);
  const held = useRef<Held | null>(null);
  const frame = useRef(0);

  // The room it has, followed as it changes: the picture is drawn to it, never stretched.
  useLayoutEffect(() => {
    const box = room.current;
    if (!box) return;
    const watch = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }));
    watch.observe(box);
    return () => (watch.disconnect(), cancelAnimationFrame(frame.current));
  }, [points === null]);

  // 3. Its states, each said in words: not known yet, nothing there, and the line.
  if (!points) return <p class="__name__-none">Reading the line…</p>;
  if (!points.length) return <p class="__name__-none">There is no line to shape yet.</p>;

  const line = mine ?? points;
  const scale = scaleOf(size.width, size.height, long, most);
  const [bottom, right] = [scale.top + scale.height, scale.left + scale.width];

  // 4. A point taken, moved, let go or called off. Many moves may come in one frame: it is drawn once in each.
  const move = (to: Point) => {
    const it = held.current!;
    it.now = moved(it.from, it.index, to, scale);
    frame.current ||= requestAnimationFrame(() => ((frame.current = 0), held.current && setMine(held.current.now)));
  };
  const letGo = async () => {
    const it = held.current;
    held.current = null;
    if (!it?.now) return;
    const { now } = it;
    setMine(now);
    setRefused(null);
    const answer = await ask(() => onChange(now));
    setRefused(answer.ok ? null : (answer.why ?? 'It was not kept.'));
    if (!held.current) setMine(null);
  };
  const callOff = () => {
    held.current = null;
    setMine(null);
  };

  const press = (event: PointerEvent, index: number) => {
    if (event.button !== 0 || held.current) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    held.current = { index, from: line, now: null, pressed: { x: event.clientX, y: event.clientY } };
  };
  const drag = (event: PointerEvent) => {
    const it = held.current;
    if (!it?.pressed || (!it.now && !dragging(it.pressed, { x: event.clientX, y: event.clientY }))) return;
    const was = placeOf(scale, it.from[it.index]!);
    move(valueAt(scale, { x: was.x + event.clientX - it.pressed.x, y: was.y + event.clientY - it.pressed.y }));
  };
  const key = (event: KeyboardEvent, index: number) => {
    const way = ARROWS[event.key];
    if (event.key === 'Escape' && held.current) callOff();
    else if (way && !held.current?.pressed && !event.ctrlKey && !event.metaKey && !event.altKey) {
      held.current ??= { index, from: line, now: null, pressed: null };
      const was = (held.current.now ?? line)[index]!;
      const far = event.shiftKey ? 10 : 1;
      move({ at: was.at + way.at * far, value: was.value + way.value * far });
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <section class="__name__" aria-label="__Title__">
      <div ref={room} class="__name__-room">
        {size.width > 0 && (
          <svg width={size.width} height={size.height} role="group" aria-label="The line's points">
            {/* What is only looked at is one thing to those who cannot see it: each point says its own value. */}
            <g aria-hidden="true">
              {marksOf(most, Math.max(2, Math.floor(scale.height / 45))).map((one) => {
                const { y } = placeOf(scale, { at: 0, value: one });
                return (
                  <g key={one}>
                    <line class="__name__-rule" x1={scale.left} x2={right} y1={y} y2={y} />
                    <text x={scale.left - 8} y={y} dy="0.35em" text-anchor="end">{one}</text>
                  </g>
                );
              })}
              {marksOf(long, Math.max(2, Math.floor(scale.width / 60))).map((one) => (
                <text key={one} x={placeOf(scale, { at: one, value: 0 }).x} y={bottom + 20} text-anchor="middle">{one}</text>
              ))}
              <path class="__name__-line" d={pathOf(scale, line)} />
            </g>
            {line.map((one, index) => {
              const { x, y } = placeOf(scale, one);
              // In an SVG it is `tabindex`, all small: `tabIndex` does nothing there.
              return (
                <g key={index} class="__name__-point" data-point={index} transform={`translate(${x} ${y})`} tabindex={0} role="slider" aria-label={`Point ${index + 1} of ${line.length}`} aria-valuemin={0} aria-valuemax={most} aria-valuenow={one.value} aria-valuetext={says(one)}
                  onFocus={() => setChosen(index)} onBlur={() => !held.current?.pressed && void letGo()} onKeyDown={(event) => key(event, index)} onKeyUp={(event) => event.key in ARROWS && !held.current?.pressed && void letGo()}
                  onPointerDown={(event) => press(event, index)} onPointerMove={drag} onPointerUp={() => void letGo()} onPointerCancel={callOff}>
                  {/* Wider than what is seen, so that a finger finds it. */}
                  <circle class="__name__-reach" r={14} />
                  <circle class="__name__-ring" r={9} />
                  <circle class="__name__-dot" r={5} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <footer class="__name__-foot">
        {refused ? <p class="__name__-refused" role="alert">{refused}</p> : <p>{says(line[Math.min(chosen, line.length - 1)]!)}</p>}
        <p class="__name__-help">Drag a point, or move it by the arrows (Shift: farther). Esc puts it back.</p>
      </footer>
    </section>
  );
}
