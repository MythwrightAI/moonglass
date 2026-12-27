// A calendar's week and day (decision 0063): a column for each day, its hours down it, each row with a time placed
// at it (rows at once side by side) and rows with no time in the day's strip at the top. A row is dragged to another
// day or time (`src/core/drag.ts`), landing on the quarter hour, Esc taking it back; or moved by the keys, Alt and the
// arrows a day across or a quarter hour up and down. The keyboard is on a day or on one of its rows: ← and → go a day,
// ↓ into the day's rows and along them, ↑ back, Enter opens a row, Esc goes back to its day. The rules are
// `src/core/calendar.ts`; the app takes a move or refuses it in a sentence, said under the calendar.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { shownCell } from '../core/cells.ts';
import type { Laid, Placed, Span, When } from '../core/calendar.ts';
import { DAY_MINUTES, lanesOf, minutesAt, moveByKey, movedValue, placedByDay, spanDays, spanDayStep, timeSaid, whenOf } from '../core/calendar.ts';
import { dragging, listAt } from '../core/drag.ts';
import type { Shown } from '../core/views.ts';
import type { Field, Row } from '../core/windowed.ts';
import type { RowKey } from './rowkey.ts';
import { keyAt } from './rowkey.ts';
import { useRowHeight } from './scale.ts';

export interface WeekProps {
  shown: readonly Shown[];
  colourAt?: (index: number) => string | null;
  date: Field;
  title: Field | undefined;
  label: string;
  span: Exclude<Span, 'month'>;
  /** The day the keyboard is on; the span shown is the one it is in. */
  focused: string;
  onFocused: (date: string) => void;
  today: string;
  onOpen?: (row: Row, index: number) => void;
  /** What a row is known by, whatever its place, so that a press begun on one ends on it though others come above it. */
  rowKey?: RowKey;
  /** Asked to move row `index` to a value of its date; a sentence refuses it. With none, rows do not move. */
  onMove?: (index: number, value: string) => Promise<string | null>;
}

/** The hour the day's column is scrolled to first: the morning, or the earliest row's hour. */
const MORNING = 8;
const WEEKDAY = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });

interface Held {
  index: number;
  key: string | number;
  from: { x: number; y: number };
  /** Where the pointer took the row, down from its top, so it lands where it is seen. */
  grip: number;
  moved: boolean;
  to: When | null;
}

/**
 * Rows on a week's or a day's hours, dragged to another time or day.
 * @panel
 * @also schedule, agenda, timetable, appointments, hours, shifts, day, bookings, rota, on call, night
 */
export function WeekView({ shown, colourAt, date, title, label, span, focused, onFocused, today, onOpen, onMove, rowKey }: WeekProps) {
  const HOUR = useRowHeight(44);
  const days = spanDays(focused, span);
  const rowOf = (index: number): Row => (shown[index] && !('band' in shown[index]!) ? (shown[index] as { row: Row }).row : {});
  const named = (index: number) => (title ? shownCell(title, rowOf(index)[title.id]) || 'Untitled' : 'Untitled');
  const byDay = useMemo(() => {
    const values = shown.flatMap((one, index) => ('band' in one ? [] : [{ index, value: one.row[date.id] }]));
    return placedByDay(values, days);
  }, [shown, date.id, days.join()]);
  const laid = useMemo(() => new Map(days.map((day) => [day, lanesOf(byDay.get(day) ?? [])])), [byDay]);
  const [on, setOn] = useState<number | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const hours = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const dragged = useRef(false);
  const frame = useRef<number | null>(null);

  // The hours scrolled to the morning, or to the first row's hour if earlier, once.
  useLayoutEffect(() => {
    const first = Math.min(MORNING * 60, ...[...byDay.values()].flat().flatMap((one) => (one.minutes === null ? [] : [one.minutes])));
    if (hours.current) hours.current.scrollTop = Math.max(0, (first / 60) * HOUR - HOUR / 2);
  }, [span]);

  // The keyboard follows the day or the row it was moved to.
  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const there = on !== null ? box.current?.querySelector<HTMLElement>(`[data-row="${on}"]`) : box.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`);
    there?.focus({ preventScroll: false });
  });

  const go = (day: string, row: number | null = null) => {
    moved.current = true;
    setOn(row);
    onFocused(day);
  };
  const whenAt = (index: number): When | null => whenOf(rowOf(index)[date.id]);
  const dayRows = (day: string): Placed[] => byDay.get(day) ?? [];

  /** Asks the app to move a row; dropped in a day's strip, it keeps only the day. */
  const move = async (index: number, to: When, dayOnly = false) => {
    if (!onMove) return;
    const value = dayOnly ? to.date : movedValue(rowOf(index)[date.id], to);
    const why = await onMove(index, value);
    setRefused(why);
    if (!why) go(to.date, index);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey) return;
    const row = (event.target as HTMLElement).dataset.row;
    const index = row === undefined ? null : Number(row);
    if (index !== null && event.altKey) {
      const when = whenAt(index);
      const to = when && moveByKey(when, event.key, span);
      if (!to) return;
      void move(index, to);
    } else if (event.altKey) return;
    else if (index !== null) {
      const list = dayRows(focused);
      const at = list.findIndex((one) => one.index === index);
      if (event.key === 'ArrowDown' && at < list.length - 1) go(focused, list[at + 1]!.index);
      else if (event.key === 'ArrowUp') go(focused, at > 0 ? list[at - 1]!.index : null);
      else if (event.key === 'Escape') go(focused, null);
      else if (event.key === 'Enter') onOpen?.(rowOf(index), index);
      else {
        const to = spanDayStep(focused, event.key, span);
        if (!to) return;
        go(to, null);
      }
    } else {
      const list = dayRows(focused);
      if ((event.key === 'ArrowDown' || event.key === 'Enter') && list.length) go(focused, list[0]!.index);
      else {
        const to = spanDayStep(focused, event.key, span);
        if (!to) return;
        go(to, null);
      }
    }
    event.preventDefault();
    event.stopPropagation();
  };

  // Where the pointer is over the days: which day, and the time down its column, or none in its strip.
  const dropAt = (x: number, y: number, grip: number): When | null => {
    const columns = [...(box.current?.querySelectorAll<HTMLElement>('[data-column]') ?? [])].map((one) => ({ id: one.dataset.column!, box: one.getBoundingClientRect() }));
    const strips = [...(box.current?.querySelectorAll<HTMLElement>('[data-strip]') ?? [])].map((one) => ({ id: one.dataset.strip!, box: one.getBoundingClientRect() }));
    const strip = listAt({ x, y }, strips);
    if (strip) return { date: strip, minutes: null };
    const day = listAt({ x, y }, columns);
    if (!day) return null;
    const top = columns.find((one) => one.id === day)!.box.top;
    return { date: day, minutes: minutesAt(y - grip - top, HOUR) };
  };
  const onPointerDown = (event: PointerEvent, index: number) => {
    if (event.button !== 0 || !onMove) return;
    dragged.current = false;
    const grip = event.clientY - (event.currentTarget as HTMLElement).getBoundingClientRect().top;
    setHeld({ index, key: keyAt(rowKey, rowOf(index), index), from: { x: event.clientX, y: event.clientY }, grip, moved: false, to: null });
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!held) return;
    if (!held.moved && !dragging(held.from, { x: event.clientX, y: event.clientY })) return;
    dragged.current = true;
    const { clientX, clientY } = event;
    // At most one write a frame.
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setHeld((was) => (was ? { ...was, moved: true, to: dropAt(clientX, clientY, was.grip) } : was));
    });
  };
  const onPointerUp = () => {
    if (!held) return;
    const { moved: wasMoved, to } = held;
    setHeld(null);
    // Where the row taken is now: others may have come above it on the way.
    const index = rowKey ? shown.findIndex((one, i) => !('band' in one) && keyAt(rowKey, rowOf(i), i) === held.key) : held.index;
    if (!wasMoved || index < 0) return;
    const from = whenAt(index);
    if (to && from && (to.date !== from.date || to.minutes !== from.minutes)) void move(index, to, to.minutes === null);
  };
  useEffect(() => {
    if (!held?.moved) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setHeld(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [held?.moved]);
  useEffect(() => () => void (frame.current !== null && cancelAnimationFrame(frame.current)), []);

  const chip = (index: number, extra: { style?: Record<string, string>; class?: string } = {}) => {
    const when = whenAt(index);
    const lifted = held?.moved && held.index === index;
    return (
      <button
        key={keyAt(rowKey, rowOf(index), index)}
        type="button"
        class={`mg-week-row${extra.class ? ` ${extra.class}` : ''}${lifted ? ' mg-week-lifted' : ''}`}
        data-row={index}
        data-colour={colourAt?.(index) ?? undefined}
        tabIndex={on === index ? 0 : -1}
        style={extra.style}
        aria-label={`${named(index)}${when?.minutes !== null && when ? `, ${timeSaid(when.minutes!)}` : ''}`}
        onClick={event => (!event.detail || !dragged.current) && onOpen?.(rowOf(index), index)}
        onFocus={() => on !== index && setOn(index)}
        onPointerDown={(event) => onPointerDown(event, index)}
      >
        {when?.minutes !== null && when && <span class="mg-week-time">{timeSaid(when.minutes!)}</span>}
        <span class="mg-week-name">{named(index)}</span>
      </button>
    );
  };
  const timed = (one: Laid) =>
    chip(one.index, {
      class: 'mg-week-timed',
      style: { top: `${(one.start / 60) * HOUR}px`, height: `${Math.max(HOUR / 2, ((one.end - one.start) / 60) * HOUR) - 2}px`, left: `${(one.lane / one.lanes) * 100}%`, width: `${100 / one.lanes}%` },
    });
  const ghost = held?.moved && held.to ? held.to : null;

  return (
    <div class="mg-week" data-span={span} ref={box} role="grid" aria-label={`${label} by ${date.name}`} onKeyDown={onKeyDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => setHeld(null)} style={{ '--mg-week-days': String(days.length), '--mg-week-hour': `${HOUR}px` }}>
      <div class="mg-week-head" role="row">
        <div class="mg-week-gutter" />
        {days.map((day) => (
          <div
            key={day}
            class={`mg-week-day${day === today ? ' mg-week-today' : ''}`}
            role="columnheader"
            data-day={day}
            tabIndex={on === null && day === focused ? 0 : -1}
            aria-selected={day === focused}
            aria-label={`${new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}: ${dayRows(day).length || 'nothing'}`}
            onFocus={() => (day !== focused || on !== null) && (setOn(null), onFocused(day))}
          >
            {WEEKDAY(day)}
          </div>
        ))}
      </div>
      <div class="mg-week-strips" role="row">
        <div class="mg-week-gutter">all day</div>
        {days.map((day) => (
          <div key={day} class="mg-week-strip" data-strip={day} role="gridcell" data-dropping={ghost && ghost.date === day && ghost.minutes === null ? 'true' : undefined}>
            {dayRows(day)
              .filter((one) => one.minutes === null)
              .map((one) => chip(one.index))}
          </div>
        ))}
      </div>
      <div class="mg-week-hours" ref={hours}>
        <div class="mg-week-grid" style={{ height: `${(DAY_MINUTES / 60) * HOUR}px` }}>
          <div class="mg-week-gutter mg-week-times" aria-hidden="true">
            {Array.from({ length: 24 }, (_, hour) => (
              <span key={hour} style={{ top: `${hour * HOUR}px` }}>
                {hour ? timeSaid(hour * 60) : ''}
              </span>
            ))}
          </div>
          {days.map((day) => (
            <div key={day} class="mg-week-column" data-column={day} role="gridcell" aria-label={WEEKDAY(day)}>
              {(laid.get(day) ?? []).map(timed)}
              {ghost && ghost.date === day && ghost.minutes !== null && <div class="mg-week-ghost" style={{ top: `${(ghost.minutes / 60) * HOUR}px`, height: `${HOUR - 2}px` }} aria-hidden="true">{timeSaid(ghost.minutes)}</div>}
            </div>
          ))}
        </div>
      </div>
      {refused && (
        <p class="mg-week-refused" role="alert">
          {refused}
        </p>
      )}
    </div>
  );
}
