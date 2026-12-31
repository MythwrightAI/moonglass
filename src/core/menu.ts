// Menus (decision 0027), pure: what a menu holds, how the keyboard moves through it (the arrows skipping what cannot be
// chosen, letters jumping to what starts with them), where it stands beside a point or a box and where a submenu
// stands beside its item, both kept inside the window, and whether a pointer on its way to a submenu is still
// heading there. `Menus` keeps the menus an app registers by name and the one open; the binding
// (`src/preact/menu.tsx`) draws it on the page's body, by presence, for anything that says `data-menu`.

import type { Named } from './registry.ts';
import type { Someone } from './avatar.ts';
import { Registry } from './registry.ts';
import type { Stands } from './stands.ts';
import { listShows } from './stands.ts';

/**
 * An item of a menu: a command's (its name and key from the command), its own, a submenu, or a line between. An item may
 * have a face at its start (`face`, the app's someone, as an avatar) and lines that wrap rather than being cut (`wrap`,
 * gap 75).
 */
/**
 * A menu's line. `said` is words at its end (gap 226, what a column is figured or filtered by now, as Mythwright's column
 * menu says it), before a › where it opens more; like its `hint` and its keys they are in an ink that can be read, stronger
 * on the lit line (moonglass-436). `quiet` draws its words in the faint ink and lets them wrap (a line at a menu's foot
 * that opens what declares a thing).
 */
export type MenuItem =
  | { kind?: 'item'; id: string; label?: string; hint?: string; said?: string; quiet?: boolean; face?: Someone; mark?: string; wrap?: boolean; command?: string; run?: () => void; key?: string; disabled?: boolean; checked?: boolean; danger?: boolean; items?: undefined }
  | { kind?: 'item'; id: string; label: string; hint?: string; said?: string; quiet?: boolean; face?: Someone; mark?: string; wrap?: boolean; items: readonly MenuItem[]; disabled?: boolean; command?: undefined; run?: undefined; key?: undefined; checked?: undefined; danger?: undefined }
  | { kind: 'separator'; id?: string }
  /**
   * A quiet heading over the items under it, never chosen (gap 62); with `note`, words said rather than a heading, at
   * 12 px and wrapping, in an ink that can be read and marked to be copied (moonglass-434), as Mythwright's column menu
   * says at its foot who keeps a table (gap 226).
   */
  | { kind: 'heading'; id?: string; label: string; note?: boolean };

/**
 * The head of a menu of one thing (decision 0135, gap 172), as Mythwright's column menu is headed: the thing's mark, its
 * name in a box that renames it where `onName` is given (a refusal is the sentence it answers), and under it a box of
 * what it is for where `onWords` is given. Over the items, never chosen: the arrows pass it by, Shift+Tab goes up into it.
 */
export interface MenuHead {
  /** A glyph of the kit's, by name. */
  mark?: string;
  name: string;
  /** Renames it: a sentence where the name is refused, which is said under it and the box kept. */
  onName?: (name: string) => string | void;
  /** What it is for, said under its name, and written in a box where `onWords` is given. */
  words?: string;
  /** The box's words while it is empty. */
  wordsHint?: string;
  onWords?: (words: string) => void;
  /**
   * The mark a button where given (gap 226, Mythwright's column menu choosing the column's icon): told the button, which
   * what it opens is placed under; `markLabel` names it.
   */
  onMark?: (from: HTMLElement) => void;
  markLabel?: string;
}

/**
 * How a menu is drawn (decision 0135): the kit's own where none is said; `row` as Mythwright's row menu (4 px in, lines
 * 28 px 8 px in with a mark's room before them, the check at the end, a heading at 12 px, words that wrap at 12 px);
 * `people` as its list of who takes part (a name in bold over what they are at 12 px, a line 49 px); `column` as its
 * column menu (252 px wide, 6 px in, lines 30 px with faint marks, a head of the column's mark and name); `kinds` as its list
 * of what a view may be (300 px wide, a name in bold over the sentence that says what it is, its `hint`, moonglass-224).
 */
export type MenuLook = 'row' | 'people' | 'column' | 'kinds';

/** A menu an app registers: its items for what it was opened on (`context`, the element's `data-menu-context`). */
export interface MenuSpec extends Named {
  /** Its name, said to a screen reader. */
  title: string;
  items: (context: string | null) => readonly MenuItem[];
  /** Drawn this many pixels wide, as Mythwright's menus each have a width of their own (gaps 150, 172, 179). */
  width?: number;
  /** How it is drawn (decision 0135): the kit's own where none is said. */
  look?: MenuLook;
  /** A face's letters, where an item has a face: the kit's `initialsOf` where none is given. */
  initials?: (name: string) => string;
  /** Its head over the items, for what it was opened on (decision 0135): none where it answers null. */
  head?: (context: string | null) => MenuHead | null;
  /**
   * How its items stand, where they are read as it opens (moonglass-214): it opens while they are, or where they could not be,
   * and is drawn anew as `listen` tells. With nothing said, a menu that holds nothing does not open.
   */
  stands?: (context: string | null) => Stands | undefined;
  again?: (context: string | null) => void;
  listen?: (heard: () => void) => () => void;
  /**
   * Its words are there to be read (moonglass-439): it opens too where it holds at least one heading with `note` and nothing that
   * can be chosen, such as why something was refused. It is then a dialog by its `title`, the keyboard on its first words, which
   * a screen reader so reads out, and nothing in it lit; Esc, Enter, Space, Tab and a press on its button or elsewhere close it, and the arrows scroll it. A plain heading, a line
   * between and a line that is `disabled` are no words to read. With a line to choose, now or as `listen` tells, it is a menu like
   * any other. With nothing said, a menu of words alone does not open.
   */
  toRead?: boolean;
}

/** Whether a menu that holds nothing yet opens all the same: one being read, or that could not be. */
const waits = (spec: MenuSpec, context: string | null): boolean => {
  const said = spec.stands?.(context);
  return said !== undefined && said !== 'here' && listShows(spec.items(context).length, said).shows !== 'lines';
};

/** Whether an item may be moved to and chosen. */
export function choosable(item: MenuItem | undefined): boolean {
  return Boolean(item && item.kind !== 'separator' && item.kind !== 'heading' && !item.disabled);
}

/** Which of items are the first words to read, a heading with `note` that says something; -1 with none. */
export const firstWords = (items: readonly MenuItem[]): number => items.findIndex((one) => one.kind === 'heading' && Boolean(one.note) && one.label.trim() !== '');

/** Whether items are only words to read (moonglass-439): at least one heading with `note`, and nothing that can be chosen. */
export function onlyToRead(items: readonly MenuItem[]): boolean {
  return !items.some(choosable) && firstWords(items) >= 0;
}

/**
 * Where the keyboard goes in `items` from `at` (−1 for none yet): ↓ and ↑ to the next that can be chosen, round the
 * ends; Home and End to the first and last. Null for a key that does not move, or where nothing can be chosen.
 */
export function menuStep(items: readonly MenuItem[], at: number, key: string): number | null {
  const ok = items.map((one, i) => (choosable(one) ? i : -1)).filter((i) => i >= 0);
  if (!ok.length) return null;
  if (key === 'Home') return ok[0]!;
  if (key === 'End') return ok[ok.length - 1]!;
  if (key === 'ArrowDown') return ok.find((i) => i > at) ?? ok[0]!;
  if (key === 'ArrowUp') return [...ok].reverse().find((i) => i < at) ?? ok[ok.length - 1]!;
  return null;
}

/**
 * The item a menu that is a choice of one rests on as the keys open it: the one checked, where every item may be and one
 * alone is; −1 for a menu of things to do, or of switches.
 */
export function chosenItem(items: readonly MenuItem[]): number {
  const checks = items.flatMap((one, i) => (choosable(one) ? [{ i, checked: (one as { checked?: boolean }).checked }] : []));
  const on = checks.filter((one) => one.checked);
  return on.length === 1 && checks.length > 1 && checks.every((one) => one.checked !== undefined) ? on[0]!.i : -1;
}

/** The label an item is shown with: its own, or its command's name. */
export function labelOf(item: MenuItem, commandName: (id: string) => string | undefined = () => undefined): string {
  if (item.kind === 'separator' || item.kind === 'heading') return '';
  return item.label ?? (item.command ? (commandName(item.command) ?? item.command) : item.id);
}

/**
 * The item typing `typed` goes to from `at`: the next, after it and round, whose label starts with what was typed
 * (letters typed within a moment of each other are one word); the same letter again goes on to the next. Null where
 * none starts so.
 */
export function typeahead(labels: readonly string[], items: readonly MenuItem[], at: number, typed: string): number | null {
  const word = typed.toLowerCase();
  if (!word) return null;
  const same = [...word].every((one) => one === word[0]);
  const count = labels.length;
  // One letter, or the same letter again: the next after this one; a longer word: this one too, if it still fits.
  const from = word.length === 1 || same ? at + 1 : at;
  const wanted = same ? word[0]! : word;
  for (let k = 0; k < count; k += 1) {
    const i = (((from + k) % count) + count) % count;
    if (choosable(items[i]) && labels[i]!.toLowerCase().startsWith(wanted)) return i;
  }
  return null;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Where a menu of `size` stands opened at `at` (the pointer's point, or the box of what it was opened on, below it):
 * its top-left corner, flipped up or to the left where it would leave the window, and kept `margin` inside it.
 */
export function menuPlace(at: { x: number; y: number } | Box, size: { width: number; height: number }, view: { width: number; height: number }, margin = 6): { x: number; y: number } {
  const box = 'x' in at ? { left: at.x, top: at.y, width: 0, height: 0 } : at;
  let x = box.left;
  let y = box.top + box.height + ('x' in at ? 0 : 2);
  if (x + size.width > view.width - margin) x = Math.max(margin, ('x' in at ? box.left : box.left + box.width) - size.width);
  if (y + size.height > view.height - margin) {
    const above = box.top - size.height - ('x' in at ? 0 : 2);
    y = above >= margin ? above : Math.max(margin, view.height - margin - size.height);
  }
  // Not rounded: what it opens under may stand at a half pixel, and the menu stands where CSS would put it (gap 232).
  return { x: Math.max(margin, x), y: Math.max(margin, y) };
}

/** Where a submenu stands beside its item's box: to the right, overlapping by 2 px, else to the left; kept inside. */
export function submenuPlace(item: Box, size: { width: number; height: number }, view: { width: number; height: number }, margin = 6): { x: number; y: number; side: 'right' | 'left' } {
  const right = item.left + item.width - 2;
  const side = right + size.width <= view.width - margin || item.left - size.width + 2 < margin ? 'right' : 'left';
  const x = side === 'right' ? Math.min(right, view.width - margin - size.width) : item.left - size.width + 2;
  const y = Math.min(item.top - 4, view.height - margin - size.height);
  return { x: Math.max(margin, x), y: Math.max(margin, y), side };
}

/**
 * Whether a pointer that moved from `from` to `to` is heading for a submenu at `box` (inside the triangle from `from` to
 * the submenu's near corners): while it is, crossing other items on the way leaves the submenu open.
 */
export function headingFor(from: { x: number; y: number }, to: { x: number; y: number }, box: Box, side: 'right' | 'left'): boolean {
  const edge = side === 'right' ? box.left : box.left + box.width;
  const a = { x: edge, y: box.top };
  const b = { x: edge, y: box.top + box.height };
  const sign = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
  const d1 = sign(to, from, a);
  const d2 = sign(to, a, b);
  const d3 = sign(to, b, from);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

type Heard = () => void;

/** What a menu was opened on: where, for which element's context, and by what (to give the keyboard back to). */
export interface Opened {
  id: string;
  context: string | null;
  at: { x: number; y: number } | Box;
  /** At least this wide and no narrower than the kit's least: a menu as wide as the line it opened under (gap 103). */
  wide?: number;
  /** Where a chosen item's check stands: before its words (the usual), or after them at the right (a line's choice, 103). */
  checks?: 'start' | 'end';
  /** Opened by the keyboard (Shift+F10, the menu key): its first item is chosen at once. */
  byKeys: boolean;
  /** What was pressed to open it (decision 0174): pressed again, it closes. None for one opened at a point. */
  from?: object | null;
  /** The press that opened it: asked for again in the same one, it is the app drawing it anew, not a second press. */
  press?: object | null;
  /** Which opening it is: the same number where it is only drawn anew, so that what is drawn stays and a press on it holds. */
  opening?: number;
}

const sameAt = (a: Opened['at'], b: Opened['at']) => {
  const of = (at: Opened['at']) => ('x' in at ? [at.x, at.y] : [at.left, at.top, at.width, at.height]);
  return of(a).join() === of(b).join();
};

/**
 * A menu on a right click, a button's press or Shift+F10: the menus an app has, by name, and the one open, one at a time.
 * @part
 * @also context menu, right click menu, dropdown menu, more actions
 * @use app.menus.add({ id: 'item', title: 'An item', items: (id) => [{ id: 'remove', label: 'Remove', run: () => remove(id) }] });
 *   <li data-menu="item" data-menu-context={item.id}>…</li>
 */
export class Menus {
  readonly registry = new Registry<MenuSpec>('menus');
  /** The press in hand and what it was on, said by the binding, so whoever opens a menu from a button need not say. */
  pressing: (() => { element: object } | null) | null = null;
  /** Whether the last one closed by a press on what opened it. */
  again = false;
  private opened: Opened | null = null;
  private openings = 0;
  private heard = new Set<Heard>();

  add(spec: MenuSpec): () => void {
    return this.registry.add(spec);
  }

  get(id: string): MenuSpec | undefined {
    return this.registry.get(id);
  }

  /** The menu open, or null. */
  get open(): Opened | null {
    return this.opened;
  }

  /**
   * Opens a registered menu at a point or beside a box; false for one not registered, or with nothing in it to choose (nor to
   * read, where it says `toRead`). Asked again by another press on what opened it, it closes (decision 0174); from anything
   * else it moves there. Asked again with no press since (what it holds has come), it is drawn anew where it is.
   */
  show(id: string, at: Opened['at'], context: string | null = null, byKeys = false, how: Pick<Opened, 'wide' | 'checks' | 'from'> = {}): boolean {
    const spec = this.registry.get(id);
    if (!spec) return false;
    const items = spec.items(context);
    if (!(items.some(choosable) || (spec.toRead && onlyToRead(items)) || waits(spec, context))) return false;
    const here = this.opened?.id === id && this.opened.context === context ? this.opened : null;
    const now = this.pressing?.() ?? null;
    const from = how.from ?? now?.element ?? here?.from ?? null;
    const press = now ?? (how.from ? null : (here?.press ?? null));
    // Asked by a press, or by somebody who says what it is opened from; by neither, it is the app, with what has come.
    const asked = now !== null || Boolean(how.from);
    if (here && from && here.from === from && asked && (press === null || press !== here.press)) {
      this.hide();
      this.again = true;
      return true;
    }
    // Drawn anew, and not opened again: the same thing asked for it in the same press, or where none did, at the same place.
    const anew = here !== null && here.from === from && here.press === press && (from !== null || sameAt(here.at, at));
    this.opened = { id, context, at, byKeys, ...how, from, press, opening: anew ? here.opening : (this.openings += 1) };
    this.tell();
    return true;
  }

  hide(): boolean {
    if (!this.opened) return false;
    this.opened = null;
    this.again = false;
    this.tell();
    return true;
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}

/** Keep just one separator between successive groups of items, none at either end. */
export function betweenItems<T>(items: readonly T[], separator: (item: T) => boolean): T[] {
  const kept: T[] = [];
  for (const item of items) {
    if (separator(item) && (!kept.length || separator(kept.at(-1)!))) continue;
    kept.push(item);
  }
  if (kept.length && separator(kept.at(-1)!)) kept.pop();
  return kept;
}
