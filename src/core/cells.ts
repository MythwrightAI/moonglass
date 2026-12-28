// Editing a table's cells, the pure part, as Mythwright's tables are edited (its `ui/src/gridkeys.ts` and
// `views/table.tsx`, read as a contract): a cell is chosen with the keys or a click; Enter, F2 or typing edits it;
// Enter saves and goes down, Tab saves and goes right (Shift+Tab left), Esc leaves it as it was. A column says what
// it holds (text, a number, a choice from a list, a checkbox, a date) and whether it may be changed; a New row at the
// end fills in a row to add. The table only asks: the app owns the data and answers yes, or no with a sentence.
//
// Every key is a command bound in the built-in layer (decision 0005), in two contexts: `table` (in a table) and
// `table-editing` (in a cell being edited), so the palette and the `?` sheet list them and a person rebinds them in
// their own layer. The table hears its own keys and resolves them through those bindings; the binding draws it
// (`preact/table.tsx`).

import { momentOf, since } from './moments.ts';
import type { MoonGlass } from './app.ts';
import type { Binding } from './commands.ts';
import { keysOf, resolve } from './commands.ts';
import type { Answer, Cell, Field, Row } from './windowed.ts';

/** A cell: its row (the New row is the row after the last) and its column, an index into the fields. */
export interface CellAt {
  row: number;
  col: number;
}

export const TABLE_CONTEXT = 'table';
export const EDITING_CONTEXT = 'table-editing';

export interface TableCommand {
  id: string;
  name: string;
  keys: string[];
  /** Heard in a cell being edited, not in the table around it. */
  editing?: boolean;
}

/** The table's commands and their keys. Tab moves only in a table that edits, so it leaves one that does not. */
export const TABLE_COMMANDS: readonly TableCommand[] = [
  { id: 'table.turn-next', name: 'Show the next page of rows', keys: ['alt+shift+pagedown'] },
  { id: 'table.turn-back', name: 'Show the previous page of rows', keys: ['alt+shift+pageup'] },
  { id: 'table.up', name: 'Go up a row', keys: ['up'] },
  { id: 'table.down', name: 'Go down a row', keys: ['down'] },
  { id: 'table.left', name: 'Go to the cell on the left', keys: ['left'] },
  { id: 'table.right', name: 'Go to the cell on the right', keys: ['right'] },
  { id: 'table.page-up', name: 'Go up a page', keys: ['pageup'] },
  { id: 'table.page-down', name: 'Go down a page', keys: ['pagedown'] },
  { id: 'table.first', name: 'Go to the first row', keys: ['home'] },
  { id: 'table.last', name: 'Go to the last row', keys: ['end'] },
  { id: 'table.next', name: 'Go to the next cell, in a table that edits', keys: ['tab'] },
  { id: 'table.prev', name: 'Go to the cell before, in a table that edits', keys: ['shift+tab'] },
  { id: 'table.edit', name: 'Edit the cell, or fill in the New row (or start typing)', keys: ['enter', 'f2'] },
  { id: 'table.toggle', name: 'Tick or untick a checkbox cell', keys: ['space'] },
  { id: 'table.pick-up', name: 'Choose rows up from here', keys: ['shift+up'] },
  { id: 'table.pick-down', name: 'Choose rows down from here', keys: ['shift+down'] },
  { id: 'table.pick', name: 'Choose this row, or let it go', keys: ['shift+space'] },
  { id: 'table.pick-all', name: 'Choose every row', keys: ['mod+a'] },
  { id: 'table.pick-none', name: 'Let the rows chosen go', keys: ['escape'] },
  { id: 'table.save-down', name: 'Save the cell and go down', keys: ['enter'], editing: true },
  { id: 'table.save-right', name: 'Save the cell and go right', keys: ['tab'], editing: true },
  { id: 'table.save-left', name: 'Save the cell and go left', keys: ['shift+tab'], editing: true },
  { id: 'table.cancel', name: 'Leave the cell as it was', keys: ['escape'], editing: true },
];

/** The table's keys in the built-in layer, each in its context. */
export const TABLE_BINDINGS: readonly Binding[] = TABLE_COMMANDS.flatMap((one) =>
  one.keys.map((keys) => ({ keys, command: one.id, context: one.editing ? EDITING_CONTEXT : TABLE_CONTEXT, layer: 'builtin' as const })),
);

/** The command a press comes to in a table (or in a cell being edited, `editing`), as the bindings leave it; or none. */
export function tableAction(bindings: readonly Binding[], press: string, editing: boolean, mac = false): string | null {
  const here = new Set([editing ? EDITING_CONTEXT : TABLE_CONTEXT]);
  return resolve(bindings, press, here, () => 0, mac).find((one) => one.command!.startsWith('table.'))?.command ?? null;
}

/** The table's keys as a person reads them, with what each does, for an app that draws its own sheet. */
export function tableKeysSaid(bindings: readonly Binding[] = TABLE_BINDINGS, mac = false): { keys: string[]; name: string; editing: boolean }[] {
  return TABLE_COMMANDS.map((one) => ({ keys: keysOf(bindings, one.id, mac), name: one.name, editing: Boolean(one.editing) }));
}

/** Where a move from `at` goes in a table of `rows` rows (the New row among them) and `cols` columns; `null` for none. */
export function moveCell(at: CellAt, command: string, rows: number, cols: number, page = 10): CellAt | null {
  if (rows <= 0 || cols <= 0) return null;
  const row = Math.min(Math.max(at.row, 0), rows - 1);
  const col = Math.min(Math.max(at.col, 0), cols - 1);
  const held = (to: number) => Math.min(rows - 1, Math.max(0, to));
  switch (command) {
    case 'table.up':
      return { row: held(row - 1), col };
    case 'table.down':
      return { row: held(row + 1), col };
    case 'table.left':
      return { row, col: Math.max(0, col - 1) };
    case 'table.right':
      return { row, col: Math.min(cols - 1, col + 1) };
    case 'table.page-up':
      return { row: held(row - page), col };
    case 'table.page-down':
      return { row: held(row + page), col };
    case 'table.first':
      return { row: 0, col };
    case 'table.last':
      return { row: rows - 1, col };
    case 'table.next':
      if (col + 1 < cols) return { row, col: col + 1 };
      return row + 1 < rows ? { row: row + 1, col: 0 } : null;
    case 'table.prev':
      if (col > 0) return { row, col: col - 1 };
      return row > 0 ? { row: row - 1, col: cols - 1 } : null;
    default:
      return null;
  }
}

/** Where the keyboard goes once a cell is saved: down, right (on to the next row from the last cell) or left. */
export function afterSave(at: CellAt, how: 'down' | 'right' | 'left', rows: number, cols: number): CellAt {
  const command = how === 'down' ? 'table.down' : how === 'right' ? 'table.next' : 'table.prev';
  return moveCell(at, command, rows, cols) ?? at;
}

/** Whether a cell may be changed: its column's say, never a time's, which nobody writes. */
export const canEdit = (field: Field | undefined, takes: boolean): boolean => Boolean(field && takes && field.editable && field.kind !== 'time');

/** The next column from `col` that may be changed, going `by` (1 or -1); `null` past the end. */
export function nextEditable(fields: readonly Field[], col: number, by: 1 | -1, takes = true): number | null {
  for (let at = col + by; at >= 0 && at < fields.length; at += by) if (canEdit(fields[at], takes)) return at;
  return null;
}

/** The first column that may be changed, or `null`. */
export const firstEditable = (fields: readonly Field[], takes = true): number | null => nextEditable(fields, -1, 1, takes);

/** The first column a new row is written in, or `null`: a box is ticked and not written in, so a row never begins by ticking one. */
export function firstWritten(fields: readonly Field[]): number | null {
  const at = fields.findIndex((field) => canEdit(field, true) && field.kind !== 'checkbox');
  return at < 0 ? null : at;
}

export type Read = { ok: true; value: Cell } | { ok: false; why: string };

const realDay = (text: string) => {
  const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!found) return false;
  const day = new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3])));
  return day.getUTCFullYear() === Number(found[1]) && day.getUTCMonth() === Number(found[2]) - 1 && day.getUTCDate() === Number(found[3]);
};

const milliseconds = { ms: 1, s: 1000, m: 60000, min: 60000, h: 3600000, d: 86400000 };

const bareDuration = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

/** A bare number already uses the column's unit. Clocks count from the right, starting with seconds. */
function readDuration(text: string, unit: Field['unit'] = 'ms'): number | null {
  if (bareDuration.test(text)) return Number(text);
  if (text.includes(':')) {
    const clock = text.split(':').map((part) => part.trim());
    if (clock.length > 3 || !/^\d+$/.test(clock[0]!) || !clock.slice(1).every((part) => /^[0-5]?\d$/.test(part))) return null;
    const seconds = clock.reduce((total, part) => total * 60 + Number(part), 0);
    return seconds * milliseconds.s / milliseconds[unit];
  }
  // Consume the entire length, including both parts of a compact display such as 1d 2h.
  const part = /(\d+(?:\.\d+)?|\.\d+)\s*(ms|min|[smhd])\s*/y;
  const words = text.toLowerCase();
  let ms = 0;
  while (part.lastIndex < words.length) {
    const match = part.exec(words);
    if (!match) return null;
    ms += Number(match[1]) * milliseconds[match[2] as keyof typeof milliseconds];
  }
  // Remove decimal multiplication errors before converting the complete length to the stored unit.
  return Number(ms.toFixed(6)) / milliseconds[unit];
}

/** What was written in a cell's editor, read as its column holds it, or why it cannot be. Empty is `null`. */
export function readCell(field: Field, written: string | boolean, previous?: Cell): Read {
  if (field.kind === 'checkbox') return { ok: true, value: written === true || written === 'true' };
  const text = String(written).trim();
  if (text === '') return { ok: true, value: field.kind === 'text' || field.kind === undefined ? String(written) : null };
  switch (field.kind) {
    case 'duration': {
      // A short display may have rounded away part of the original length.
      if (typeof previous === 'number') {
        const shown = shownCell(field, previous);
        if (text === shown) return { ok: true, value: previous };
        const last = shown.match(/[a-z]+$/)?.[0];
        const unit = field.unit ?? 'ms';
        if (last && last !== (unit === 'min' ? 'm' : unit) && bareDuration.test(text)) {
          return { ok: false, why: `${text} what? Write ${text}${last} or ${text}${unit}.` };
        }
      }
      const value = readDuration(text, field.unit);
      return value !== null && Number.isFinite(value)
        ? { ok: true, value }
        : { ok: false, why: `${field.name} takes a non-negative duration like 2m 30s, 1.5h or 02:30.` };
    }
    case 'number': {
      const value = Number(text.replace(/,/g, ''));
      return Number.isFinite(value) ? { ok: true, value } : { ok: false, why: `${field.name} takes a number, as 12 or 3.5.` };
    }
    case 'date':
      return realDay(text) ? { ok: true, value: text } : { ok: false, why: `${field.name} takes a day, written as 2026-12-31.` };
    case 'choice': {
      const found = field.options?.find((one) => one.toLowerCase() === text.toLowerCase());
      return found !== undefined ? { ok: true, value: found } : { ok: false, why: `${field.name} is one of ${(field.options ?? []).join(', ') || 'nothing yet'}.` };
    }
    default:
      return { ok: true, value: String(written) };
  }
}

/** The ids a `link` cell names, in its order, written apart by commas (gap 208). */
export function linkedIds(value: Cell | undefined): string[] {
  if (value === null || value === undefined || typeof value === 'boolean') return [];
  return String(value)
    .split(',')
    .map((one) => one.trim())
    .filter(Boolean);
}

/** A day kept as `YYYY-MM-DD`, in words as `locale` says one (Mar 1, 2026), or as it was where it is no day. */
export function dayInWords(value: string, locale?: string): string {
  const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!found) return value;
  return new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]))).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Round only at the precision shown, carrying into the next unit at each boundary. */
function duration(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const length = Math.abs(ms);
  const sign = ms <= -0.5 ? '-' : '';
  const pair = (whole: number, unit: string, rest: number, smaller: string) =>
    sign + whole + unit + (rest ? ` ${rest}${smaller}` : '');
  if (Math.round(length) < 1000) return sign + Math.round(length) + 'ms';
  const tenths = Math.round(length / 100);
  if (tenths < 600) return sign + tenths / 10 + 's';
  const seconds = Math.round(length / 1000);
  if (seconds < 3600) return pair(Math.floor(seconds / 60), 'm', seconds % 60, 's');
  const minutes = Math.round(length / 60000);
  if (minutes < 1440) return pair(Math.floor(minutes / 60), 'h', minutes % 60, 'm');
  const hours = Math.round(length / 3600000);
  return pair(Math.floor(hours / 24), 'd', hours % 24, 'h');
}

/**
 * A cell as it reads: a checkbox's as Yes or No, or On or Off where it is a switch, a time's as how long ago (gap 109), a day in words where its column says
 * so and a link's by its rows' titles (gap 208), an empty one as nothing.
 */
export function shownCell(field: Field, value: Cell | undefined, now = Date.now()): string {
  if (field.kind === 'checkbox') return field.tickAs === 'switch' ? (value ? 'On' : 'Off') : value ? 'Yes' : 'No';
  if (field.kind === 'date' && field.dayAs === 'words' && typeof value === 'string') return dayInWords(value);
  if (field.kind === 'link') return linkedIds(value).map((id) => field.linkTitle?.(id) || id).join(', ');
  if (field.kind === 'duration') return typeof value === 'number' ? duration(value * milliseconds[field.unit ?? 'ms']) : '';
  if (field.kind === 'time') {
    const ms = momentOf(value);
    return ms === null ? '' : since(ms, now);
  }
  return value === null || value === undefined ? '' : String(value);
}

/** What a cell's editor starts with. */
export const editText = (value: Cell | undefined): string => (value === null || value === undefined || typeof value === 'boolean' ? '' : String(value));

/**
 * What a key typed on a cell does: a text or a number begins with it, a choice opens on the first option that begins
 * with it, a date opens as it was; a checkbox takes no typing (`null`).
 */
export function typedStart(field: Field, key: string, value: Cell | undefined): string | null {
  switch (field.kind) {
    case 'checkbox':
      return null;
    case 'date':
      return editText(value);
    case 'choice':
      return field.options?.find((one) => one.toLowerCase().startsWith(key.toLowerCase())) ?? editText(value);
    default:
      return key;
  }
}

/** Whether two cells hold the same, so saving one unchanged asks nothing. */
export const sameCell = (a: Cell | undefined, b: Cell | undefined): boolean => (a ?? null) === (b ?? null);

export interface Answered {
  ok: boolean;
  /** Why not, as the app said it. */
  why?: string;
}

/** What the app's answer comes to: yes, or no with its sentence (`false` with none says that it was not taken). */
export function answered(said: unknown): Answered {
  if (said === undefined || said === null || said === true) return { ok: true };
  if (said === false) return { ok: false, why: 'That change was not taken.' };
  if (typeof said === 'string') return { ok: false, why: said || 'That change was not taken.' };
  if (said instanceof Error) return { ok: false, why: said.message || 'That change was not taken.' };
  return { ok: true };
}

/** Asks the app, whether it answers at once, later, or by throwing. */
export async function ask(asking: () => Answer | Promise<Answer>): Promise<Answered> {
  try {
    return answered(await asking());
  } catch (failed) {
    return answered(failed instanceof Error ? failed : String(failed));
  }
}

/** The row the New row adds: only what was written in it. */
export const drafted = (draft: Row | null, field: Field, value: Cell): Row => ({ ...(draft ?? {}), [field.id]: value });

/** What brought a column into sight: the keys going to it, a press on one of its cells, or writing beginning in one. */
export type CameBy = 'keys' | 'press' | 'write';

/** Where writing begins in a cell wider than what is free, this much of its beginning in sight leaves it where it is. */
const BEGINNING = 60;

/**
 * Where to scroll across so column `col` is in sight beside the frozen columns (`frozen` pixels wide) and what is held
 * at the right (`right`), or `null` where it is to stay. The keys bring it clear of the `fade` before those too, and a
 * column wider than what is free from its left edge. A press scrolls no further than it has to, so that a second press
 * finds the same cell, and leaves a column wider than what is free where it is, as writing does while its beginning is
 * in sight.
 */
export function scrollAcross(col: number, widths: readonly number[], frozen: number, scrollLeft: number, width: number, { right = 0, fade = 0, by = 'keys' as CameBy } = {}): number | null {
  const left = widths.slice(0, col).reduce((a, b) => a + b, 0);
  const wide = widths[col] ?? 0;
  const room = width - frozen - right;
  // Nothing is free: no place to scroll to would show any of it.
  if (room <= 0) return null;
  let to = scrollLeft;
  if (by !== 'keys' && wide > room) {
    if (by === 'write' && (left < scrollLeft || left + BEGINNING > scrollLeft + room)) to = left;
  } else {
    const clear = by === 'keys' ? fade : 0;
    if (left < scrollLeft) to = left;
    else if (left + wide + clear > scrollLeft + room) to = Math.max(0, Math.min(left, left + wide + clear - room));
  }
  return to === scrollLeft ? null : to;
}

/**
 * The table's commands in an app, for the palette and the sheet, while any table of the app is drawn: each acts on
 * the table that last had the keyboard. Counted, so the last table taken away takes them away.
 */
interface Held {
  pages: number;
  count: number;
  remove: () => void;
  active: ((command: string) => boolean) | null;
}
const held = new WeakMap<MoonGlass, Held>();

export interface TableKeys {
  /** The table that has the keyboard: the commands act on it. */
  activate(act: (command: string) => boolean): void;
  release(): void;
}

export function tableKeys(app: MoonGlass, pages = false): TableKeys {
  let one = held.get(app);
  if (!one) {
    const made: Held = { pages: 0, count: 0, remove: () => {}, active: null };
    const undo = [
      // A button or a link in a table (a row's menu, the foot's +) is pressed as any is, not a cell's key.
      app.contexts.add({ id: TABLE_CONTEXT, name: 'In a table', depth: 2, applies: (at) => Boolean(at?.closest('.mg-table')) && !at?.closest('.mg-table button, .mg-table a') }),
      app.contexts.add({ id: EDITING_CONTEXT, name: 'Editing a cell of a table', depth: 3, applies: (at) => Boolean(at?.closest('.mg-cell-edit')) }),
      ...TABLE_COMMANDS.map((command) => app.commands.add({ id: command.id, shown: command.id.startsWith('table.turn-') ? () => made.pages > 0 : undefined, name: `Table: ${command.name}`, context: command.editing ? EDITING_CONTEXT : TABLE_CONTEXT, run: () => made.active?.(command.id) ?? false })),
      app.keymaps.add({ id: 'moonglass.table', bindings: [...TABLE_BINDINGS] }),
    ];
    made.remove = () => undo.forEach((take) => take());
    held.set(app, made);
    one = made;
  }
  const mine = one;
  if (pages) mine.pages++;
  mine.count += 1;
  let act: ((command: string) => boolean) | null = null;
  let released = false;
  return {
    activate(next) {
      act = next;
      mine.active = next;
    },
    release() {
      if (released) return;
      released = true;
      if (mine.active === act) mine.active = null;
      if (pages) mine.pages--;
      mine.count -= 1;
      if (mine.count === 0) {
        mine.remove();
        held.delete(app);
      }
    },
  };
}
