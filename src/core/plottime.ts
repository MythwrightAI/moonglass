// A scatter along a time, pure (moonglass-19, decision 0095): an x axis of times (milliseconds) ruled at whole steps
// (the minute, the hour, midnight, a Monday, the first of a month or a year) by the shortest step that keeps to about
// so many rulings, each said as a person reads it at that step, and a point's time said in full on pointing at it.
// Times are read as they are written (UTC), as Mythwright's charts read a row's day and time (`charttime.ts`).

import type { Axis } from './plot.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A step a time axis is ruled at. */
export interface Step {
  unit: 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';
  every: number;
}

const STEPS: Step[] = [
  ...[1, 5, 15, 30].map((every) => ({ unit: 'second' as const, every })),
  ...[1, 5, 15, 30].map((every) => ({ unit: 'minute' as const, every })),
  ...[1, 3, 6, 12].map((every) => ({ unit: 'hour' as const, every })),
  { unit: 'day', every: 1 },
  { unit: 'week', every: 1 },
  ...[1, 3, 6].map((every) => ({ unit: 'month' as const, every })),
  { unit: 'year', every: 1 },
];

/** How long a step is, about: a month thirty days, a year 365. */
function lengthOf(step: Step): number {
  const of = { second: SECOND, minute: MINUTE, hour: HOUR, day: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY }[step.unit];
  return of * step.every;
}

/** The first Monday of time as it is counted (1970-01-05), from which weeks are ruled. */
const MONDAY = 4 * DAY;

/** The rulings of a step from `min` to `max`, each at a whole one of it. */
function ticksOf(min: number, max: number, step: Step): number[] {
  const ticks: number[] = [];
  if (step.unit === 'month' || step.unit === 'year') {
    const months = step.unit === 'year' ? 12 * step.every : step.every;
    const from = new Date(min);
    let month = Math.ceil((from.getUTCFullYear() * 12 + from.getUTCMonth()) / months) * months;
    for (;;) {
      const at = Date.UTC(Math.floor(month / 12), month % 12, 1);
      if (at > max) break;
      if (at >= min) ticks.push(at);
      month += months;
    }
    return ticks;
  }
  const size = lengthOf(step);
  const base = step.unit === 'week' ? MONDAY : 0;
  for (let at = Math.ceil((min - base) / size) * size + base; at <= max; at += size) ticks.push(at);
  return ticks;
}

/** An hour as it is written: `6 PM`, `6:30 PM`, `12 AM` at midnight, seconds where it has them. */
function hourSaid(at: Date, minutes: boolean): string {
  const hour = at.getUTCHours();
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  const minute = at.getUTCMinutes();
  const second = at.getUTCSeconds();
  const seconds = second !== 0 ? `:${String(second).padStart(2, '0')}` : '';
  return `${twelve}${minutes || minute !== 0 || seconds ? `:${String(minute).padStart(2, '0')}` : ''}${seconds} ${hour < 12 ? 'AM' : 'PM'}`;
}

const daySaid = (at: Date) => `${MONTHS[at.getUTCMonth()]} ${at.getUTCDate()}`;

/** A ruling as a person reads it at its step: the hour, or the day at midnight; the day; the month, the year at January; the year. */
export function tickTime(tick: number, step: Step): string {
  const at = new Date(tick);
  if (step.unit === 'year') return String(at.getUTCFullYear());
  if (step.unit === 'month') return at.getUTCMonth() === 0 ? String(at.getUTCFullYear()) : MONTHS[at.getUTCMonth()]!;
  if (step.unit === 'day' || step.unit === 'week') return daySaid(at);
  if (at.getUTCHours() === 0 && at.getUTCMinutes() === 0 && at.getUTCSeconds() === 0) return daySaid(at);
  return hourSaid(at, step.unit === 'minute' || step.unit === 'second');
}

/** A time as a point says it on pointing at it: `Dec 13, 2026`, and `6:05 PM` after it where it has a time of day. */
export function momentSaid(time: number): string {
  const at = new Date(time);
  const clocked = at.getUTCHours() !== 0 || at.getUTCMinutes() !== 0 || at.getUTCSeconds() !== 0;
  const day = `${daySaid(at)}, ${at.getUTCFullYear()}`;
  return clocked ? `${day}, ${hourSaid(at, true)}` : day;
}

/** A time axis: an axis whose ticks are times, with what each says and the step it is ruled at. */
export interface TimeAxis extends Axis {
  said: string[];
  step: Step;
}

/**
 * A time axis from `lo` to `hi`, ruled at about `count` places (at most so many) by the shortest step that keeps to it,
 * with a little room either side so the first and last point are off its edge (a day's room round one time alone);
 * held to a range (a zoom), from `lo` to `hi` exactly (`room` false).
 */
export function timeAxis(lo: number, hi: number, count = 5, room = true): TimeAxis {
  let [min, max] = lo === hi ? [lo - DAY / 2, hi + DAY / 2] : [Math.min(lo, hi), Math.max(lo, hi)];
  const extra = room ? (max - min) * 0.03 : 0;
  min -= extra;
  max += extra;
  const most = Math.max(2, count);
  const step = STEPS.find((one) => (max - min) / lengthOf(one) <= most) ?? STEPS[STEPS.length - 1]!;
  let ticks = ticksOf(min, max, step);
  if (step.unit === 'year' && ticks.length > most) {
    const every = Math.ceil(ticks.length / most);
    ticks = ticks.filter((tick) => new Date(tick).getUTCFullYear() % every === 0);
  }
  return { min, max, log: false, ticks, step, said: ticks.map((tick) => tickTime(tick, step)), at: (value) => (value - min) / (max - min || 1) };
}
