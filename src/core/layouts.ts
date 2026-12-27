// A view's layouts and colours (decision 0036), pure: the same rows of a view shown as a table, a gallery of cards, a
// list or a month's calendar by one of their dates; and colours a view gives its rows by rules, the first a row keeps
// to winning. A gallery and a list are laid out in lines (a band's heading, or cards side by side) of known heights,
// so only those in sight are drawn; a calendar is six weeks of days from Monday, each with the rows of its date. The
// binding draws them (`src/preact/gallery.tsx`, `src/preact/calendar.tsx`).

import type { Rule, Shown, ViewedSource } from './views.ts';
import { rowKeeps } from './views.ts';
import type { Field, Row } from './windowed.ts';
import { momentOf } from './moments.ts';

export type ViewLayout = 'table' | 'gallery' | 'list' | 'calendar';
export const LAYOUTS: readonly ViewLayout[] = ['table', 'gallery', 'list', 'calendar'];
export const LAYOUT_NAMES: Record<ViewLayout, string> = { table: 'Table', gallery: 'Gallery', list: 'List', calendar: 'Calendar' };
/** What each is for, said under its name where a view is added (moonglass-224), in the classic client's words. */
export const LAYOUT_SAYS: Record<ViewLayout, string> = { table: 'A row a record, a column a field.', gallery: 'A card a record.', list: 'A line a record.', calendar: 'On the days one of their dates says.' };

/** The colours a rule may give, drawn as tints of the look (`--mg-tint-<name>`). */
export type Colour = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'violet' | 'grey';
export const COLOURS: readonly Colour[] = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'grey'];

/** A colour given to the rows that keep to a rule, or to the one cell of each that the rule looks at (moonglass-218). */
export interface ColourRule {
  rule: Rule;
  colour: Colour;
  /** What it colours: the whole row where none is said. */
  on?: 'row' | 'cell';
}

/** A row's colour: that of the first rule for rows it keeps to, or none. */
export function colourOf(row: Row, rules: readonly ColourRule[] | undefined, fields?: readonly Field[]): Colour | null {
  for (const one of rules ?? []) if (one.on !== 'cell' && rowKeeps(row, one.rule, fields)) return one.colour;
  return null;
}

/** A cell's colour: that of the first rule for cells that looks at its column and that it keeps to, or none. */
export function cellColourOf(row: Row, field: string, rules: readonly ColourRule[] | undefined, fields?: readonly Field[]): Colour | null {
  for (const one of rules ?? []) if (one.on === 'cell' && one.rule.field === field && rowKeeps(row, one.rule, fields)) return one.colour;
  return null;
}

/** An app's own answer of a colour: for a row where `field` is null, else for its cell in that column; none where it has none. */
export type Tint = (row: Row, field: Field | null) => Colour | null | undefined;

/** A view's source whose colours are the app's answers, in place of the view's rules (moonglass-218). */
export function tintedSource(viewed: ViewedSource, tint: Tint): ViewedSource {
  // Only a row of data that has come is asked of: never a band's heading, nor one still being fetched.
  const rowAt = (index: number): Row | null => (viewed.bandAt(index) !== null || viewed.loading?.(index) || viewed.failed?.(index) ? null : (viewed.read(index, index + 1)[0] ?? null));
  return {
    ...viewed,
    colourAt: (index) => {
      const row = rowAt(index);
      return (row && tint(row, null)) ?? null;
    },
    cellColourAt: (index, field) => {
      const of = viewed.fields.find((one) => one.id === field);
      const row = of ? rowAt(index) : null;
      return (row && tint(row, of!)) ?? null;
    },
  };
}

/** The field a card is titled by: the one asked for, or the first. */
export function titleField(fields: readonly Field[], asked?: string | null): Field | undefined {
  return fields.find((one) => one.id === asked) ?? fields[0];
}

/* The caller has already ordered the visible fields. A title is never repeated in the foot. */
export function cardFields(fields: readonly Field[], title?: Field) {
  const rest = fields.filter(field => field.id !== title?.id);
  const tags = rest.filter(field => field.kind === 'choice' || field.options || field.kind === 'link' || field.cardTags);
  const words = rest.find(field => (field.kind ?? 'text') === 'text' && !tags.includes(field));
  return { words, tags };
}

/** The field a calendar places rows by: the one asked for (its cells read as dates where they are), or the first date. */
export function dateField(fields: readonly Field[], asked?: string | null): Field | undefined {
  return fields.find((one) => one.id === asked) ?? fields.find((one) => one.kind === 'date') ?? fields.find((one) => one.kind === 'time');
}

/** A line of a gallery or a list: a band's heading, or the places (in what the view shows) of the cards side by side. */
export type Line = { band: string; height: number; top: number } | { cards: number[]; height: number; top: number };

/** How many cards fit across `width`, each at least `least` wide with `gap` between: one at the least. */
export function columnsIn(width: number, least: number, gap: number): number {
  return Math.max(1, Math.floor((width + gap) / (least + gap)));
}

/**
 * What a view shows, in lines of `columns` cards, a band's heading a line of its own; each line's height and top. The
 * first band's line may be of another height (`firstBand`: none where bands are drawn as rules between groups).
 */
export function linesOf(shown: readonly Shown[], columns: number, cardLine: number, bandLine: number, firstBand: number = bandLine, measured?: ReadonlyMap<number, number>): Line[] {
  const lines: Line[] = [];
  let top = 0;
  let cards: number[] = [];
  const flush = () => {
    if (!cards.length) return;
    const height = measured?.get(lines.length) ?? cardLine;
    lines.push({ cards, height, top });
    top += height;
    cards = [];
  };
  shown.forEach((one, at) => {
    if ('band' in one) {
      flush();
      const tall = lines.length ? bandLine : firstBand;
      lines.push({ band: `${one.band} · ${one.count}`, height: tall, top });
      top += tall;
      return;
    }
    cards.push(at);
    if (cards.length === columns) flush();
  });
  flush();
  return lines;
}

/** The lines in sight of a box `height` tall scrolled `scrollTop` down, with `over` more each way. */
export function linesInSight(lines: readonly Line[], scrollTop: number, height: number, over = 2): { first: number; last: number } {
  let low = 0;
  let high = lines.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (lines[mid]!.top + lines[mid]!.height <= scrollTop) low = mid + 1;
    else high = mid;
  }
  let last = low;
  while (last < lines.length && lines[last]!.top < scrollTop + height) last += 1;
  return { first: Math.max(0, low - over), last: Math.min(lines.length, last + over) };
}

/** Where a key goes from card `at` among the lines: across a line, to the card above or below, the first or last. */
export function cardStep(lines: readonly Line[], at: number, key: string): number | null {
  const cardLines = lines.filter((one): one is Extract<Line, { cards: number[] }> => 'cards' in one);
  const row = cardLines.findIndex((one) => one.cards.includes(at));
  if (row < 0) return cardLines[0]?.cards[0] ?? null;
  const col = cardLines[row]!.cards.indexOf(at);
  const all = cardLines.flatMap((one) => one.cards);
  switch (key) {
    case 'ArrowLeft':
      return all[all.indexOf(at) - 1] ?? null;
    case 'ArrowRight':
      return all[all.indexOf(at) + 1] ?? null;
    case 'ArrowUp': {
      const above = cardLines[row - 1];
      return above ? (above.cards[Math.min(col, above.cards.length - 1)] ?? null) : null;
    }
    case 'ArrowDown': {
      const below = cardLines[row + 1];
      return below ? (below.cards[Math.min(col, below.cards.length - 1)] ?? null) : null;
    }
    case 'Home':
      return all[0] ?? null;
    case 'End':
      return all.at(-1) ?? null;
  }
  return null;
}

/** A date as `YYYY-MM-DD`. */
export function dateSaid(year: number, month: number, day: number): string {
  const at = new Date(Date.UTC(year, month - 1, day));
  return at.toISOString().slice(0, 10);
}

/** A date moved by `days` (and `months`), as `YYYY-MM-DD`; a month moved keeps its day where the month has it. */
export function dateMoved(date: string, days: number, months = 0): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  if (months) {
    const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
    return dateSaid(y, m + months, Math.min(d, last));
  }
  return dateSaid(y, m, d + days);
}

export interface Day {
  date: string;
  /** The day of the month shown. */
  day: number;
  /** In the month shown, not one either side of it. */
  inMonth: boolean;
}

/** The six weeks shown for the month of `date`, from the Monday on or before its first. */
export function monthDays(date: string, weeks: 'six' | 'touched' = 'six'): Day[] {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const back = (first.getUTCDay() + 6) % 7;
  // Only the weeks the month touches (gap 201, as Mythwright's month): four, five or six.
  const length = weeks === 'touched' ? Math.ceil((back + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7) * 7 : 42;
  return Array.from({ length }, (_, i) => {
    const at = new Date(Date.UTC(y, m - 1, 1 - back + i));
    return { date: at.toISOString().slice(0, 10), day: at.getUTCDate(), inMonth: at.getUTCMonth() === m - 1 };
  });
}

/** The month of a date said as a person reads it: "January 2027". */
export function monthSaid(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** The day a value is on: a date written as words (`2026-12-14`), or a moment's day where it is on the page (gap 176). */
export function dayOf(value: unknown): string | null {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ms = momentOf(value);
  if (ms === null) return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
  const at = new Date(ms);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
}

/** The places of the rows a view shows by their date or moment in `field`, day by day; rows with none left out. */
export function rowsByDay(shown: readonly Shown[], field: string): Map<string, number[]> {
  const days = new Map<string, number[]>();
  shown.forEach((one, at) => {
    if ('band' in one) return;
    const day = dayOf(one.row[field]);
    if (!day) return;
    const list = days.get(day);
    if (list) list.push(at);
    else days.set(day, [at]);
  });
  return days;
}

/** Where a key goes from day `date` in a calendar: a day either way, a week up or down, a month with Page Up or Down. */
export function dayStep(date: string, key: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return dateMoved(date, -1);
    case 'ArrowRight':
      return dateMoved(date, 1);
    case 'ArrowUp':
      return dateMoved(date, -7);
    case 'ArrowDown':
      return dateMoved(date, 7);
    case 'PageUp':
      return dateMoved(date, 0, -1);
    case 'PageDown':
      return dateMoved(date, 0, 1);
  }
  return null;
}
