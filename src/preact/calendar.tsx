// A view's rows on a month's calendar by one of their dates (decision 0036): six weeks from Monday, each day with its
// rows as chips (three, then "+N more"), tinted by the view's colours. ‹ and › go a month, Today to this month. The
// keyboard is on one day at a time: the arrows go a day or a week, Page Up and Down a month (the month shown follows);
// Enter opens the day's one row, or a list of its rows to choose from; a click on a chip opens its row. The rules are
// `src/core/layouts.ts`. A week or a day (decision 0063) is `WeekView`, chosen by the span (M, W and D on the calendar).

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { shownCell } from '../core/cells.ts';
import type { Span } from '../core/calendar.ts';
import { SPAN_NAMES, SPANS, spanSaid, spanStep } from '../core/calendar.ts';
import { dayStep, monthDays, monthSaid, rowsByDay } from '../core/layouts.ts';
import type { Stands } from '../core/stands.ts';
import { listShows } from '../core/stands.ts';
import type { Shown } from '../core/views.ts';
import type { Field, Row } from '../core/windowed.ts';
import { WeekView } from './calweek.tsx';
import { Popover } from './fields.tsx';
import { ListStanding } from './liststanding.tsx';
import type { RowKey } from './rowkey.ts';
import { keyAt } from './rowkey.ts';
import { Segmented } from './tabstrip.tsx';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CHIPS = 3;

export interface CalendarProps {
  shown: readonly Shown[];
  colourAt?: (index: number) => string | null;
  /** The date rows are placed by; with none, the calendar says so. */
  date: Field | undefined;
  title: Field | undefined;
  label: string;
  /** Today, as `YYYY-MM-DD` (a check gives its own); the month first shown is that of the first row placed, or today's. */
  today?: string;
  onOpen?: (row: Row, index: number) => void;
  /** What a row is known by, whatever its place, so that a press begun on one ends on it though others come above it. */
  rowKey?: RowKey;
  /** A month, a week or a day; a month where none is said. */
  span?: Span;
  /** Told the span a person chose; with none, the span cannot be changed here. */
  onSpan?: (span: Span) => void;
  /** Asked to move row `index` to a value of its date, in a week or a day; a sentence refuses it. */
  onMove?: (index: number, value: string) => Promise<string | null>;
  /** A month's six weeks always (the usual), or only the weeks it touches, as Mythwright's (gap 201). */
  weeks?: 'six' | 'touched';
  /**
   * The head's ‹ and › round the month's name (the usual), or as Mythwright's (`end`, gap 237): the name at the left,
   * then `said` in the faint ink and ‹ Today › quiet at the right.
   */
  head?: 'around' | 'end';
  said?: string;
  /** How the rows stand, said in the head as they are read or could not be (moonglass-214), and what Try again asks. */
  stands?: Stands;
  again?: () => void;
}

const SPAN_KEYS: Readonly<Record<string, Span>> = { m: 'month', w: 'week', d: 'day' };

const todayOf = () => new Date().toISOString().slice(0, 10);
const daySaid = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Rows on a month's calendar by a date of theirs, gone between by the arrows, a day opened.
 * @panel
 * @also schedule, agenda, events, appointments, rehearsals, month, due dates, overdue, rota
 * @not days of a month; hours are `WeekView`'s.
 */
export function CalendarView({ shown, colourAt, date, title, label, today = todayOf(), onOpen, rowKey, span = 'month', onSpan, onMove, weeks = 'six', head = 'around', said, stands, again }: CalendarProps) {
  const byDay = useMemo(() => (date ? rowsByDay(shown, date.id) : new Map<string, number[]>()), [shown, date?.id]);
  const first = useMemo(() => [...byDay.keys()].sort()[0] ?? today, [byDay]);
  const [focused, setFocused] = useState(first);
  const [listing, setListing] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const days = monthDays(focused, weeks);
  const rowOf = (index: number): Row => (shown[index] && !('band' in shown[index]!) ? (shown[index] as { row: Row }).row : {});
  const named = (index: number) => (title ? shownCell(title, rowOf(index)[title.id]) || 'Untitled' : 'Untitled');

  useLayoutEffect(() => {
    if (!moved.current) return;
    root.current?.querySelector<HTMLElement>(`[data-date="${focused}"], [data-day="${focused}"]`)?.focus();
    moved.current = false;
  });

  if (!date) {
    return (
      <div class="mg-month mg-month-none" role="note">
        This table has no date to place its rows by: a calendar needs a column of dates.
      </div>
    );
  }

  const go = (to: string) => {
    moved.current = true;
    setFocused(to);
  };
  const open = (day: string) => {
    const there = byDay.get(day) ?? [];
    if (there.length === 1) onOpen?.(rowOf(there[0]!), there[0]!);
    else if (there.length > 1) setListing(day);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const to = dayStep(focused, event.key);
    if (to) go(to);
    else if (event.key === 'Enter' && (event.target as HTMLElement).dataset.date) open(focused);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  // M, W and D choose the span while the keyboard is in the calendar, not in a field of it.
  const onSpanKey = (event: KeyboardEvent) => {
    const to = SPAN_KEYS[event.key];
    if (!to || !onSpan || event.altKey || event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
    event.preventDefault();
    onSpan(to);
    moved.current = true;
  };

  const before = (
    <button type="button" class="mg-month-step" aria-label={`The ${span} before`} onClick={() => go(spanStep(focused, span, -1))}>
      ‹
    </button>
  );
  const after = (
    <button type="button" class="mg-month-step" aria-label={`The ${span} after`} onClick={() => go(spanStep(focused, span, 1))}>
      ›
    </button>
  );
  return (
    <div class="mg-month" ref={root} data-span={span} onKeyDown={onSpanKey}>
      <div class="mg-month-head" data-head={head === 'end' ? 'end' : undefined}>
        {head === 'around' && before}
        <h3 class="mg-month-name" aria-live="polite">
          {spanSaid(focused, span)}
        </h3>
        {head === 'end' && said && <span class="mg-month-said">{said}</span>}
        {head === 'around' && after}
        <ListStanding label={label} shows={listShows(shown.length, stands)} shape="word" again={again} />
        {onSpan && (
          <span class="mg-month-spans">
            <Segmented label="Span" options={SPANS} value={span} onChange={onSpan} names={SPAN_NAMES} />
          </span>
        )}
        {head === 'end' && before}
        <button type="button" class="mg-month-today" onClick={() => go(today)}>
          Today
        </button>
        {head === 'end' && after}
      </div>
      {span !== 'month' && <WeekView shown={shown} colourAt={colourAt} date={date} title={title} label={label} span={span} focused={focused} onFocused={setFocused} today={today} onOpen={onOpen} onMove={onMove} rowKey={rowKey} />}
      {span === 'month' && (
      <div class="mg-month-grid" style={{ '--mg-month-weeks': days.length / 7 }} ref={grid} role="grid" aria-label={`${label} by ${date.name}, ${monthSaid(focused)}`} onKeyDown={onKeyDown}>
        <div class="mg-month-week mg-month-weekdays" role="row">
          {WEEKDAYS.map((one) => (
            <div key={one} role="columnheader">
              {one}
            </div>
          ))}
        </div>
        {[0, 1, 2, 3, 4, 5].map((week) => (
          <div key={week} class="mg-month-week" role="row">
            {days.slice(week * 7, week * 7 + 7).map((day) => {
              const there = byDay.get(day.date) ?? [];
              return (
                <div
                  key={day.date}
                  class={`mg-month-day${day.inMonth ? '' : ' mg-month-other'}${day.date === today ? ' mg-month-today-day' : ''}`}
                  role="gridcell"
                  tabIndex={day.date === focused ? 0 : -1}
                  data-date={day.date}
                  aria-label={`${daySaid(day.date)}: ${there.length ? `${there.length} ${there.length === 1 ? 'row' : 'rows'}` : 'nothing'}`}
                  aria-selected={day.date === focused}
                  onFocus={() => day.date !== focused && setFocused(day.date)}
                >
                  <span class="mg-month-date" aria-hidden="true">
                    {day.day}
                  </span>
                  {there.slice(0, CHIPS).map((index) => (
                    <button key={keyAt(rowKey, rowOf(index), index)} type="button" class="mg-month-chip" tabIndex={-1} data-colour={colourAt?.(index) ?? undefined} onClick={() => onOpen?.(rowOf(index), index)}>
                      {named(index)}
                    </button>
                  ))}
                  {there.length > CHIPS && (
                    <button type="button" class="mg-month-more" tabIndex={-1} onClick={() => (setFocused(day.date), setListing(day.date))}>
                      +{there.length - CHIPS} more
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      )}
      <Popover open={listing !== null} anchor={() => (listing ? (grid.current?.querySelector<HTMLElement>(`[data-date="${listing}"]`) ?? null) : null)} close={() => setListing(null)} label={listing ? daySaid(listing) : ''} class="mg-month-list">
        <DayList
          title={listing ? daySaid(listing) : ''}
          items={(listing ? (byDay.get(listing) ?? []) : []).map((index) => ({ index, name: named(index), colour: colourAt?.(index) ?? null }))}
          choose={(index) => {
            setListing(null);
            onOpen?.(rowOf(index), index);
          }}
          close={() => {
            setListing(null);
            moved.current = true;
          }}
        />
      </Popover>
    </div>
  );
}

/** A day's rows to choose from: the arrows go through them, Enter opens one, Esc goes back to the day. */
function DayList({ title, items, choose, close }: { title: string; items: { index: number; name: string; colour: string | null }[]; choose: (index: number) => void; close: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => list.current?.querySelector<HTMLElement>('button')?.focus(), []);
  const onKeyDown = (event: KeyboardEvent) => {
    const buttons = [...(list.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') buttons[(at + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
    else if (event.key === 'Escape') close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <>
      <p class="mg-month-list-head">{title}</p>
      <ul ref={list} class="mg-month-list-items" onKeyDown={onKeyDown}>
        {items.map((one) => (
          <li key={one.index}>
            <button type="button" class="mg-month-chip" data-colour={one.colour ?? undefined} onClick={() => choose(one.index)}>
              {one.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
