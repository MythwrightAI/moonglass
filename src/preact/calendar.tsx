// A view's rows on a month's calendar by one of their dates (decision 0036): six weeks from Monday, each day with its
// rows as chips (three, then "+N more"), tinted by the view's colours. ‹ and › go a month, Today to this month. The
// keyboard is on one day at a time: the arrows go a day or a week, Page Up and Down a month (the month shown follows);
// Enter opens the day's one row, or a list of its rows to choose from; a click on a chip opens its row. The rules are
// `src/core/layouts.ts`.

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { shownCell } from '../core/cells.ts';
import { dateMoved, dayStep, monthDays, monthSaid, rowsByDay } from '../core/layouts.ts';
import type { Shown } from '../core/views.ts';
import type { Field, Row } from '../core/windowed.ts';
import { Popover } from './fields.tsx';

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
}

const todayOf = () => new Date().toISOString().slice(0, 10);
const daySaid = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function CalendarView({ shown, colourAt, date, title, label, today = todayOf(), onOpen }: CalendarProps) {
  const byDay = useMemo(() => (date ? rowsByDay(shown, date.id) : new Map<string, number[]>()), [shown, date?.id]);
  const first = useMemo(() => [...byDay.keys()].sort()[0] ?? today, [byDay]);
  const [focused, setFocused] = useState(first);
  const [listing, setListing] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const days = monthDays(focused);
  const rowOf = (index: number): Row => (shown[index] && !('band' in shown[index]!) ? (shown[index] as { row: Row }).row : {});
  const named = (index: number) => (title ? shownCell(title, rowOf(index)[title.id]) || 'Untitled' : 'Untitled');

  useLayoutEffect(() => {
    if (!moved.current) return;
    grid.current?.querySelector<HTMLElement>(`[data-date="${focused}"]`)?.focus();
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

  return (
    <div class="mg-month">
      <div class="mg-month-head">
        <button type="button" class="mg-month-step" aria-label="The month before" onClick={() => go(dateMoved(focused, 0, -1))}>
          ‹
        </button>
        <h3 class="mg-month-name" aria-live="polite">
          {monthSaid(focused)}
        </h3>
        <button type="button" class="mg-month-step" aria-label="The month after" onClick={() => go(dateMoved(focused, 0, 1))}>
          ›
        </button>
        <button type="button" class="mg-month-today" onClick={() => go(today)}>
          Today
        </button>
      </div>
      <div class="mg-month-grid" ref={grid} role="grid" aria-label={`${label} by ${date.name}, ${monthSaid(focused)}`} onKeyDown={onKeyDown}>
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
                    <button key={index} type="button" class="mg-month-chip" tabIndex={-1} data-colour={colourAt?.(index) ?? undefined} onClick={() => onOpen?.(rowOf(index), index)}>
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
