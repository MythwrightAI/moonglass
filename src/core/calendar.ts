// A calendar's week and day (decision 0063): the days a span shows, each row's place in its day by the time its date
// says (a row with no time stands in the day's strip), rows at once side by side, where a drop or a key moves a row,
// and the value it is moved to, its form kept. Pure, with its cases (`test/calendar.test.ts`); the month is
// `layouts.ts`.

import { dateMoved, monthDays } from './layouts.ts';

/** How much a calendar shows at once. */
export type Span = 'month' | 'week' | 'day';
export const SPANS: readonly Span[] = ['month', 'week', 'day'];
export const SPAN_NAMES: Readonly<Record<Span, string>> = { month: 'Month', week: 'Week', day: 'Day' };

/** Minutes in a day. */
export const DAY_MINUTES = 24 * 60;
/** What a row with a time and no end lasts, in minutes. */
export const LASTS = 60;
/** The step a time moves by: by a key, and where a drop lands. */
export const STEP = 15;

/** The Monday on or before a date. */
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return dateMoved(date, -((day + 6) % 7));
}

/** The days a span shows from a date: the month's six weeks, the week from Monday, or the one day. */
export function spanDays(date: string, span: Span): string[] {
  if (span === 'month') return monthDays(date).map((one) => one.date);
  if (span === 'day') return [date];
  const first = weekStart(date);
  return Array.from({ length: 7 }, (_, at) => dateMoved(first, at));
}

/** A date moved by the span's own step: a month, a week or a day, either way. */
export function spanStep(date: string, span: Span, by: 1 | -1): string {
  return span === 'month' ? dateMoved(date, 0, by) : dateMoved(date, span === 'week' ? 7 * by : by);
}

/** The span said as a person reads it: "January 2027", "11 – 17 January 2027", "Monday 11 January 2027". */
export function spanSaid(date: string, span: Span): string {
  const at = (day: string, ask: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { ...ask, timeZone: 'UTC' });
  if (span === 'month') return at(date, { month: 'long', year: 'numeric' });
  if (span === 'day') return at(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const days = spanDays(date, 'week');
  const [first, last] = [days[0]!, days[6]!];
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  return `${at(first, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} – ${at(last, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

/** A row's date as a day and the minutes into it its time says, or null minutes where it says no time. */
export interface When {
  date: string;
  minutes: number | null;
}

/** What a value says of when: `2027-01-12` (a day), `2027-01-12T09:30` or `2027-01-12 09:30` (a time); null for none. */
export function whenOf(value: unknown): When | null {
  if (typeof value !== 'string') return null;
  const said = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value.trim());
  if (!said) return null;
  const minutes = said[2] === undefined ? null : Number(said[2]) * 60 + Number(said[3]);
  return { date: said[1]!, minutes: minutes !== null && minutes < DAY_MINUTES ? minutes : null };
}

const two = (n: number) => String(n).padStart(2, '0');

/** Minutes into a day said as `09:30`. */
export function timeSaid(minutes: number): string {
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

/**
 * A value moved to another day, and another time where one is given, in the form it was written: a day stays a day,
 * a time keeps its separator and whatever came after the minutes (seconds, a zone).
 */
export function movedValue(value: unknown, to: When): string {
  const said = typeof value === 'string' ? value.trim() : '';
  const time = /^\d{4}-\d{2}-\d{2}([T ])\d{2}:\d{2}(.*)$/.exec(said);
  if (to.minutes === null) return time ? `${to.date}${time[1]}${said.slice(11, 16)}${time[2]}` : to.date;
  return `${to.date}${time?.[1] ?? 'T'}${timeSaid(to.minutes)}${time?.[2] ?? ''}`;
}

/** A row placed in a day: where in the rows shown, and when. */
export interface Placed {
  index: number;
  minutes: number | null;
}

/** The rows of each day of a span, each day's in order of their time, rows with no time first. */
export function placedByDay(values: readonly { index: number; value: unknown }[], days: readonly string[]): Map<string, Placed[]> {
  const out = new Map<string, Placed[]>(days.map((day) => [day, []]));
  for (const { index, value } of values) {
    const when = whenOf(value);
    if (when) out.get(when.date)?.push({ index, minutes: when.minutes });
  }
  for (const list of out.values()) list.sort((a, b) => (a.minutes ?? -1) - (b.minutes ?? -1) || a.index - b.index);
  return out;
}

/** A timed row laid out in its day: its lane among those at the same time, and how many lanes they take. */
export interface Laid {
  index: number;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}

/**
 * Timed rows laid out side by side where they overlap, each `LASTS` minutes long (to the day's end at most): a row
 * takes the first lane free at its start, and every row of a cluster that overlaps is as narrow as the cluster's lanes.
 */
export function lanesOf(placed: readonly Placed[], lasts = LASTS): Laid[] {
  const timed = placed.filter((one) => one.minutes !== null).map((one) => ({ index: one.index, start: one.minutes!, end: Math.min(DAY_MINUTES, one.minutes! + lasts), lane: 0, lanes: 1 }));
  timed.sort((a, b) => a.start - b.start || a.index - b.index);
  let cluster: Laid[] = [];
  let reach = -1;
  const close = () => {
    const lanes = Math.max(1, ...cluster.map((one) => one.lane + 1));
    for (const one of cluster) one.lanes = lanes;
    cluster = [];
  };
  for (const one of timed) {
    if (one.start >= reach) close();
    const busy = new Set(cluster.filter((other) => other.end > one.start).map((other) => other.lane));
    let lane = 0;
    while (busy.has(lane)) lane += 1;
    one.lane = lane;
    cluster.push(one);
    reach = Math.max(reach, one.end);
  }
  close();
  return timed;
}

/** The minutes at a height down a day's column, snapped to `STEP` and kept inside the day. */
export function minutesAt(y: number, hourHeight: number, step = STEP): number {
  const minutes = Math.round(((y / hourHeight) * 60) / step) * step;
  return Math.max(0, Math.min(DAY_MINUTES - step, minutes));
}

/**
 * Where a key moves a row: Alt with ← or → a day, with ↑ or ↓ a step of time (a row with no time stays in its day's
 * strip, and moves a week in a month); null for a key that does not move one.
 */
export function moveByKey(when: When, key: string, span: Span): When | null {
  switch (key) {
    case 'ArrowLeft':
      return { date: dateMoved(when.date, -1), minutes: when.minutes };
    case 'ArrowRight':
      return { date: dateMoved(when.date, 1), minutes: when.minutes };
    case 'ArrowUp':
    case 'ArrowDown': {
      const by = key === 'ArrowUp' ? -1 : 1;
      if (span === 'month' || when.minutes === null) return span === 'month' ? { date: dateMoved(when.date, 7 * by), minutes: when.minutes } : null;
      const minutes = when.minutes + by * STEP;
      return minutes < 0 || minutes >= DAY_MINUTES ? null : { date: when.date, minutes };
    }
  }
  return null;
}

/** Where the keyboard goes from a day in a week or a day's span: a day either way, a week with Page Up or Down. */
export function spanDayStep(date: string, key: string, span: Span): string | null {
  if (key === 'ArrowLeft') return dateMoved(date, -1);
  if (key === 'ArrowRight') return dateMoved(date, 1);
  if (key === 'PageUp') return spanStep(date, span === 'month' ? 'month' : span, -1);
  if (key === 'PageDown') return spanStep(date, span === 'month' ? 'month' : span, 1);
  return null;
}
