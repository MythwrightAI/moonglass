// A table's data through an interface, read a window at a time (as Mythwright's `ui/src/window.ts` reads rows): a
// schema of fields, how many rows there are, and the rows from one place to another. Any editor feeds a table this
// way; the table draws only the rows in sight and a few around them, so 10,000 rows cost what 40 do.

import type { Someone } from './avatar.ts';
import type { ReaderClock } from './moments.ts';
import type { SaysStands } from './stands.ts';
import type { Op, OwnRule, View, ViewedSource } from './views.ts';

/** What a column holds, which is how it is shown and what it is edited with (`cells.ts`). */
/** A `duration` is a length displayed and edited in compact units. */
/** A `time` is a moment (milliseconds, or a time written ISO's way), shown as how long ago and never typed (`moments.ts`). */
/** A `link` names rows of another table by their ids, written apart by commas, each drawn by its title (gap 208). */
export type FieldKind = 'text' | 'number' | 'duration' | 'choice' | 'checkbox' | 'date' | 'time' | 'link';

export interface Field {
  id: string;
  name: string;
  /** Pixels; the table's default where none is said. */
  width?: number;
  /** The narrowest it goes where its table's columns give way (`gives`, moonglass-248): 96 px, the first 160, where none is said. */
  least?: number;
  /** Preferred width when the full columns do not fit. Still gives way down to `least`. */
  compact?: number;
  /** `text` where none is said. */
  kind?: FieldKind;
  /** The unit of numbers kept by a duration column and typed without a suffix. Defaults to milliseconds. */
  unit?: 'ms' | 's' | 'min';
  /** Whether a person may change its cells, where the source takes changes (`change`); not where none is said. */
  editable?: boolean;
  /** The browser's own spell check as its cells are written in; off until an app asks for it (moonglass-220). */
  spellcheck?: boolean;
  /** A `choice` column's options, in the order offered. */
  options?: readonly string[];
  /** In tagged cards, comma-separated labels or ids resolved to people by the app. */
  cardTags?: 'list' | ((id: string) => Someone | undefined);
  /**
   * The ways a rule may hold of it, in a filter and a colour by a rule, where the app's server takes only some: no other is
   * offered, and with an empty list it is not among the columns to filter by. Those its kind has where none is said (`waysOf`).
   */
  ways?: readonly Op[];
  /** The tone an option of a `choice` column is drawn in as a tag (`core/tone.ts`); the one its name comes to where none is said. */
  tones?: Readonly<Record<string, number | string>>;
  /** A `time` column's reader's zone and clock, for the moment exactly; the browser's where none is said. */
  clock?: ReaderClock;
  /**
   * How a `date` column's days read (gap 208): written as they are kept, 2026-03-01 (`kept`, where none is said), or in
   * words as the reader's language says a day, as Mythwright's cells do, Mar 1, 2026 (`words`).
   */
  dayAs?: 'kept' | 'words';
  /** How a `checkbox` column's cells are drawn: a box to tick (where none is said), or a switch that is on or off (moonglass-247). */
  tickAs?: 'box' | 'switch';
  /** A `link` column's title of a row it names, by its id; the id where none is given or it answers none. */
  linkTitle?: (id: string) => string | null | undefined;
  /** What a press on a row a `link` column names opens; with none, its titles are words and open nothing. */
  openLink?: (id: string) => void;
}

/** A cell's value: a checkbox's is a boolean, a date's is written `YYYY-MM-DD`, and an empty cell is `null`. */
export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

/**
 * What the app says to a change it was asked for: yes (nothing, or `true`), or no with a sentence that says why (a
 * string, or an error thrown or a promise refused with one). The table changes nothing itself: the app owns the data
 * and tells the table it changed (`listen`).
 */
export type Answer = void | boolean | string;

export interface TableSource extends SaysStands {
  groups?(): readonly { band: string; count: number }[] | null | undefined;
  readWithin?(from: number, to: number, low: number, high: number): Row[];
  atLeast?(): boolean;
  locateRow?(key: string): Promise<number | null>;
  retryRows?(): void;
  fields: Field[];
  count(): number;
  /** The rows from `from` up to but not including `to`. */
  read(from: number, to: number): Row[];
  /** Hears the rows change (rows added, values changed), so a table showing them is drawn again. */
  listen?(heard: () => void): () => void;
  /** Asked to change a cell of an `editable` column; with none, no cell is edited. */
  change?(index: number, field: string, value: Cell): Answer | Promise<Answer>;
  /** Asked to add the row filled in on the New row, which the table shows at its end only where this is given. */
  add?(row: Row): Answer | Promise<Answer>;
  /** What the New row says: `New` where none is said. */
  adding?: string;
  /** A band's heading drawn across row `index` (a view grouped by a column), or null for a row of data. */
  bandAt?(index: number): string | null;
  /** A band's heading as its parts, its value and how many rows it holds, for a table that draws them apart. */
  bandOf?(index: number): { band: string; count: number } | null;
  /** Zero-based place within the band, for alternating grounds when the heading is outside the window. */
  indexInBand?(index: number): number;
  /** The number row `index` is shown with: its place among the rows of data (bands not counted). `index + 1` where none. */
  numberAt?(index: number): number | null;
  /** Whether row `index` is still being fetched (`paged.ts`): drawn as loading. */
  loading?(index: number): boolean;
  /** Why row `index` could not be had, said in it; null where it was. */
  failed?(index: number): string | null;
  /** The colour a view's rules give row `index` (`layouts.ts`), drawn as a tint; null for none. */
  colourAt?(index: number): string | null;
  /** The colour of its cell in column `field`, over its row's (moonglass-218); null for none. */
  cellColourAt?(index: number, field: string): string | null;
  /**
   * The source's rows as a view shows them, where its server shows views itself (decision 0064): a table's views read
   * through it and never load the rows. With none, a view is kept on the page (`viewedSource`).
   */
  viewed?(view: View, words: string): ViewedSource;
  /**
   * Whether a row keeps to a condition of the app's own in a view's filter (moonglass-234), where the view is kept on the page. With
   * none, the rows given are taken as those that do; the condition is said over them either way.
   */
  holds?(row: Row, rule: OwnRule): boolean;
}

/** Rows are visited in order in one window. For custom sources without offsets, find the first heading once. */
export function stripesOf(source: TableSource): (index: number) => boolean {
  if (source.indexInBand) return (index) => source.indexInBand!(index) % 2 === 1;
  if (!source.bandAt) return (index) => index % 2 === 1;
  let previous = -2;
  let start = 0;
  return (index) => {
    if (index !== previous + 1) {
      start = index;
      while (start > 0 && source.bandAt!(start - 1) == null) start--;
    }
    previous = index;
    return (index - start) % 2 === 1;
  };
}

/** Where a table scrolled to its end goes as rows are added: to the new end, if it was at the end before. */
export function followed(scrollTop: number, height: number, rowHeight: number, before: number, after: number): number | null {
  const atEnd = scrollTop + height >= before * rowHeight - rowHeight / 2;
  return atEnd && after > before ? Math.max(0, after * rowHeight - height) : null;
}

/** How wide a table's columns are where nothing says: the first, which is what a row is called, and the rest. */
export interface UsualWidths {
  first: number;
  rest: number;
}

/** Each column's width (moonglass-209): as it was made, by its id, so it goes with its column; as its field says; or the usual. */
export function columnWidths(fields: readonly Field[], made: Readonly<Record<string, number>>, usual: UsualWidths): number[] {
  return fields.map((field, at) => made[field.id] ?? field.width ?? (at === 0 ? usual.first : usual.rest));
}

/**
 * The columns' widths in a room `room` px wide (moonglass-248): as they are while there is room; with less, each closer by its share of
 * what it can spare, down to its least and one made by hand not at all; and `over` where even that does not fit, and is scrolled.
 */
export function layWidths(fields: readonly Field[], made: Readonly<Record<string, number>>, usual: UsualWidths, room: number): { widths: number[]; over: boolean } {
  const full = columnWidths(fields, made, usual);
  if (full.reduce((sum, one) => sum + one, 0) <= room) return { widths: full, over: false };
  const minimum = fields.map((field, at) => made[field.id] ?? field.least ?? (at === 0 ? 160 : 96));
  const widths = full.map((one, at) => Math.min(one, Math.max(minimum[at]!, fields[at]!.compact ?? one)));
  const lacks = widths.reduce((sum, one) => sum + one, 0) - room;
  if (lacks <= 0) return { widths, over: false };
  const spare = widths.map((one, at) => Math.max(0, one - minimum[at]!));
  const all = spare.reduce((sum, one) => sum + one, 0);
  if (all <= lacks) return { widths: widths.map((one, at) => one - spare[at]!), over: all < lacks };
  return { widths: widths.map((one, at) => Math.floor(one - (spare[at]! * lacks) / all)), over: false };
}

/** Column widths after the edge of column `index` is dragged `dx` pixels, none narrower than `least`. */
export function widened(widths: readonly number[], index: number, dx: number, least = 48): number[] {
  return widths.map((width, at) => (at === index ? Math.max(least, Math.round(width + dx)) : width));
}

export interface Window {
  /** The first row drawn. */
  first: number;
  /** One past the last row drawn. */
  last: number;
  /** How far down the first row drawn is, in pixels. */
  top: number;
  /** How tall all the rows are together. */
  height: number;
}

/** The rows to draw for a list scrolled `scrollTop` down, `height` tall, with `over` rows more on each side. */
export function windowOf(scrollTop: number, height: number, rowHeight: number, count: number, over = 8): Window {
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - over);
  const last = Math.min(count, Math.ceil((scrollTop + height) / rowHeight) + over);
  return { first, last: Math.max(first, last), top: first * rowHeight, height: count * rowHeight };
}

/** Where to scroll so that row `index` is in sight, or `null` where it is already. */
export function scrollFor(index: number, scrollTop: number, height: number, rowHeight: number): number | null {
  const top = index * rowHeight;
  if (top < scrollTop) return top;
  if (top + rowHeight > scrollTop + height) return top + rowHeight - height;
  return null;
}

/**
 * Room drawn under a row (the app's own rows under a band's heading, gap 54): the row's index and how tall it is. Less
 * than none makes a row shorter than the rest (a band's heading a line tall among cards, gap 56), never of no height.
 */
export interface Room {
  at: number;
  px: number;
}

/** Rows of one height with room under some: where each stands, how tall it is with its room, and which is at a point. */
export interface Spaced {
  /** How far down row `index` stands. */
  top(index: number): number;
  /** How tall row `index` is, with the room under it. */
  tall(index: number): number;
  /** The row standing at `y` pixels down (the last where past the end, 0 where above). */
  at(y: number): number;
  /** How tall all the rows are together. */
  height: number;
}

/** `count` rows `rowHeight` tall with `rooms` under some of them, still laid out by arithmetic: no row is measured. */
export function spaced(rowHeight: number, count: number, rooms: readonly Room[] = []): Spaced {
  const kept = rooms.filter((one) => one.at >= 0 && one.at < count && one.px !== 0 && rowHeight + one.px > 0).sort((a, b) => a.at - b.at);
  const sums = [0];
  for (const one of kept) sums.push(sums.at(-1)! + one.px);
  // How many rooms stand above row `index`, by halves.
  const above = (index: number) => {
    let low = 0;
    let high = kept.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (kept[mid]!.at < index) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const top = (index: number) => index * rowHeight + sums[above(index)]!;
  const roomOf = (index: number) => {
    const at = above(index);
    return kept[at]?.at === index ? kept[at]!.px : 0;
  };
  return {
    top,
    tall: (index) => rowHeight + roomOf(index),
    at: (y) => {
      if (count === 0 || y <= 0) return 0;
      let low = 0;
      let high = count - 1;
      while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (top(mid) <= y) low = mid;
        else high = mid - 1;
      }
      return low;
    },
    height: count * rowHeight + sums.at(-1)!,
  };
}

/** The rows to draw of rows laid out with room under some, `over` more on each side; as `windowOf` where there is none. */
export function windowIn(space: Spaced, scrollTop: number, height: number, rowHeight: number, count: number, over = 8): Window {
  if (space.height === count * rowHeight) return windowOf(scrollTop, height, rowHeight, count, over);
  const first = Math.max(0, space.at(scrollTop) - over);
  const last = Math.min(count, space.at(scrollTop + height) + 1 + over);
  return { first, last: Math.max(first, last), top: space.top(first), height: space.height };
}

/** Where to scroll so that row `index`, with the room under it, is in sight, or `null` where it is already. */
export function scrollIn(space: Spaced, index: number, scrollTop: number, height: number): number | null {
  const top = space.top(index);
  const bottom = top + space.tall(index);
  if (top < scrollTop) return top;
  if (bottom > scrollTop + height) return Math.min(top, bottom - height);
  return null;
}

/** The row the keyboard begins at as it comes to a table with none chosen: the first whole in sight; none where there are none. */
export function firstWhole(space: Spaced, scrollTop: number, count: number): number | null {
  if (count <= 0) return null;
  const at = space.at(scrollTop);
  return space.top(at) < scrollTop - 0.5 && at + 1 < count ? at + 1 : at;
}

/** Where a list scrolled to its end goes as it grows from `before` to `after` pixels tall: the new end, if it was at the end. */
export function followedTall(scrollTop: number, height: number, rowHeight: number, before: number, after: number): number | null {
  const atEnd = scrollTop + height >= before - rowHeight / 2;
  return atEnd && after > before ? Math.max(0, after - height) : null;
}

/** A measured list may be as tall as all its rows before the layout settles. Keep a hidden list at zero. */
export function windowHeight(height: number, viewport: number): number {
  return height > Math.max(5000, 2 * viewport) ? Math.floor(viewport * 0.8) : height;
}
