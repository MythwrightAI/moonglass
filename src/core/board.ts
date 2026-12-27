// A board (decision 0030), pure: columns as statuses and cards in them, as plain data an app gives through a
// `BoardSource`, knowing nothing of where they come from. Which card the keyboard goes to (the arrows across and
// along), where a card goes by keys (Alt and the arrows; `m` and a column's letter), a card waiting on others not done,
// a board searched, and a window of cards per column so a column draws only the cards in sight. The binding
// (`src/preact/board.tsx`) draws it, drags its cards, and asks the source to move them.

import type { SaysStands, Stands } from './stands.ts';
import type { Answer } from './windowed.ts';

/** A column: a status cards stand in, with how many it holds at most (`limit`), where it says. */
export interface BoardColumn {
  id: string;
  name: string;
  limit?: number;
  /** A column cards are done in: a card waiting only on cards here waits on nothing. */
  done?: boolean;
  /** A sentence under its name, from the app (what goes here, what happens next). */
  says?: string;
  /** Something so of it the app marks on its menu's button (a rule paused, a filter on), in words (gap 75). */
  marked?: string;
}

/** A card: its title, its column, and what an app says of it. */
export interface BoardCard {
  id: string;
  title: string;
  column: string;
  /** What kind of thing it is (a feature, a fix), drawn as a mark. */
  kind?: string;
  labels?: readonly string[];
  /** Who has it, by name; null for nobody. */
  assignee?: string | null;
  /** The cards it waits on, by id. */
  waitsOn?: readonly string[];
}

/**
 * Where a board's data comes from: its columns, the cards of each in order, a move asked for (answered yes, or no
 * with a sentence), and a way to hear them change. The board changes nothing itself.
 */
export interface BoardSource extends SaysStands {
  columns(): readonly BoardColumn[];
  cards(column: string): readonly BoardCard[];
  /** Asked to move a card into `column`, before the card `before` (at the end where null). */
  move(id: string, column: string, before: string | null): Answer | Promise<Answer>;
  /**
   * How the board stands, or one column of it where each is read by itself (moonglass-214). With nothing said, a board
   * that holds no card is taken as still being read, and a column with none beside others that have some as empty.
   */
  stands?(column?: string): Stands | undefined;
  listen?(heard: () => void): () => void;
}

/** A source that publishes cards without accepting moves from the board. */
export type ReadOnlyBoardSource = Omit<BoardSource, 'move'>;

/** A place on a board: a column, and a card's index in it. */
export interface Spot {
  column: number;
  index: number;
}

/**
 * Where the keyboard goes on a board of `counts` (cards in each column) from `at`: ↑ ↓ along a column, ← → to the
 * column beside (to the same index, or its last card), skipping empty columns; Home and End a column's ends. Null for a
 * key that does not move.
 */
export function boardStep(counts: readonly number[], at: Spot, key: string): Spot | null {
  const count = counts[at.column] ?? 0;
  if (key === 'ArrowUp') return at.index > 0 ? { ...at, index: at.index - 1 } : null;
  if (key === 'ArrowDown') return at.index < count - 1 ? { ...at, index: at.index + 1 } : null;
  if (key === 'Home') return count ? { ...at, index: 0 } : null;
  if (key === 'End') return count ? { ...at, index: count - 1 } : null;
  const way = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  if (!way) return null;
  for (let column = at.column + way; column >= 0 && column < counts.length; column += way) {
    if (counts[column]! > 0) return { column, index: Math.min(at.index, counts[column]! - 1) };
  }
  return null;
}

/** The letter a column is moved to by (`m` and the letter): a, b, c… in order. */
export function columnLetter(index: number): string {
  return String.fromCharCode(97 + index);
}

/** The column a letter names, or null. */
export function columnOf(letter: string, count: number): number | null {
  const index = letter.toLowerCase().charCodeAt(0) - 97;
  return letter.length === 1 && index >= 0 && index < count ? index : null;
}

/** Where Alt and an arrow move a card: ← → to the column beside (its end), ↑ ↓ one place along its own. */
export function moveKey(counts: readonly number[], at: Spot, key: string): Spot | null {
  if (key === 'ArrowLeft' && at.column > 0) return { column: at.column - 1, index: counts[at.column - 1] ?? 0 };
  if (key === 'ArrowRight' && at.column < counts.length - 1) return { column: at.column + 1, index: counts[at.column + 1] ?? 0 };
  const count = counts[at.column] ?? 0;
  if (key === 'ArrowUp' && at.index > 0) return { ...at, index: at.index - 1 };
  if (key === 'ArrowDown' && at.index < count - 1) return { ...at, index: at.index + 1 };
  return null;
}

/**
 * The card a move puts a card before: in its own column, the card now at `index` among the others; in another, the
 * card at `index` there. Null for the end.
 */
export function beforeOf(cards: readonly BoardCard[], moving: string, index: number): string | null {
  const others = cards.filter((one) => one.id !== moving);
  return others[index]?.id ?? null;
}

/** The cards a card waits on that are not done (not in a column that says `done`, and still on the board). */
export function waitingOn(card: BoardCard, byId: ReadonlyMap<string, BoardCard>, columns: readonly BoardColumn[]): string[] {
  const done = new Set(columns.filter((one) => one.done).map((one) => one.id));
  return (card.waitsOn ?? []).filter((id) => {
    const other = byId.get(id);
    return other !== undefined && !done.has(other.column);
  });
}

/** Whether a card matches a search: every word in its title, kind, labels or assignee (`@name` for the assignee). */
export function matches(card: BoardCard, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const said = [card.title, card.kind ?? '', ...(card.labels ?? [])].join(' ').toLowerCase();
  return words.every((word) => (word.startsWith('@') ? (card.assignee ?? '').toLowerCase().startsWith(word.slice(1)) : said.includes(word)));
}

/**
 * A card's words cut where a search's words are found in them (gap 151), each piece said found or not: every word of
 * the search but an `@name`, as `matches` reads them, case aside; the pieces put together are the words as they were.
 */
export function foundPieces(text: string, query: string): { text: string; found: boolean }[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter((one) => one && !one.startsWith('@'));
  if (!words.length || !text) return [{ text, found: false }];
  const lower = text.toLowerCase();
  const marked = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + word.length)) marked.fill(true, at, at + word.length);
  }
  const pieces: { text: string; found: boolean }[] = [];
  for (let at = 0; at < text.length; at += 1) {
    const last = pieces[pieces.length - 1];
    if (last && last.found === marked[at]) last.text += text[at];
    else pieces.push({ text: text[at]!, found: marked[at]! });
  }
  return pieces;
}

/** What a column's count says (gap 151): how many it shows, and of how many while a search hides some; its limit after. */
export function countSaid(shown: number, all: number, limit?: number, finding = false): string {
  const count = finding && shown !== all ? `${shown} of ${all}` : String(shown);
  return limit !== undefined ? `${count} / ${limit}` : count;
}

/** A column's height of cards: each card is `CARD_HEIGHT` tall with `CARD_GAP` below, so a column is windowed. */
export const CARD_HEIGHT = 76;
export const CARD_GAP = 6;

/** Where each card stands down a column, from each card's height and the gap below it, and the column's whole height. */
export interface Stack {
  tops: number[];
  heights: number[];
  height: number;
}

/**
 * A column's cards stacked from their heights (decision 0074): a card as tall as its face where it was measured, else
 * `CARD_HEIGHT`, each with `gap` below. With every card the usual height it is the fixed board's own arithmetic.
 */
export function stacked(heights: readonly number[], gap = CARD_GAP): Stack {
  const tops: number[] = [];
  let at = 0;
  for (const one of heights) {
    tops.push(at);
    at += one + gap;
  }
  return { tops, heights: [...heights], height: at };
}

/**
 * Whether a card as tall as its face got shorter by itself (a picture that fails, words taken away): at the same width.
 * One that changed width with it may only have made room for its column's scroll bar.
 */
export function shrankAlone(was: { width: number; height: number } | undefined, now: { width: number; height: number }): boolean {
  return was !== undefined && was.width === now.width && now.height < was.height;
}

/**
 * Whether a column of cards as tall as their faces keeps its scroll bar (moonglass-381). The bar makes cards narrower,
 * and a card with a picture shorter with it: they may fit with the bar and not without, so that deciding it at every
 * draw goes round. A column too tall without the bar keeps it while `of` stays the same (its cards, the box's size, how
 * often a card shrank by itself); only then is `tooTall` asked, which looks without the bar. Answers what the bar is
 * kept for from now on, or null for no bar kept.
 */
export function keptBar(kept: string | null, of: string, tooTall: () => boolean): string | null {
  if (kept === of) return kept;
  return tooTall() ? of : null;
}

/** The cards in sight of a column scrolled to `top` and `height` tall, `over` more either way: from `first` to `last`. */
export function inSight(stack: Stack, top: number, height: number, over = 4, gap = CARD_GAP): { first: number; last: number } {
  const count = stack.tops.length;
  // The card holding `top` (its slot, the card and the gap under it), and how many begin above the bottom.
  let holding = 0;
  while (holding < count - 1 && stack.tops[holding]! + stack.heights[holding]! + gap <= top) holding += 1;
  let above = 0;
  while (above < count && stack.tops[above]! < top + height) above += 1;
  const first = Math.max(0, holding - over);
  return { first, last: Math.max(first, Math.min(count, above + over)) };
}

/** Where a column scrolls to show as much of card `index` as fits (its gap with it), or null where it is in sight. */
export function scrollToCard(stack: Stack, index: number, top: number, height: number, gap = CARD_GAP): number | null {
  const at = stack.tops[index];
  if (at === undefined) return null;
  const slot = stack.heights[index]! + gap;
  // Aligning the top and aligning the foot bound all the positions that show
  // as much as possible. For a tall card they swap order. Inside that range
  // leave the wheel free instead of jumping between the two ends.
  const foot = at + slot - height;
  const first = Math.min(at, foot);
  const last = Math.max(at, foot);
  return top < first ? first : top > last ? last : null;
}

/**
 * Where a card dropped at `y` (down the column's cards) lands: before the first card the pointer is not half a slot
 * past the middle of.
 */
export function landingAt(stack: Stack, y: number, gap = CARD_GAP): number {
  let index = 0;
  while (index < stack.tops.length && stack.tops[index]! + stack.heights[index]! / 2 + (stack.heights[index]! + gap) / 2 <= y) index += 1;
  return index;
}

/** A press on a card as it ends: its button, which of a quick few it is, and what else is so of it. */
export interface CardPress {
  /** The press landed on the title or a search match inside it. */
  title: boolean;
  button: number;
  /** 1 for a press, 2 for the second of a double one, 0 for one a program or a screen reader made. */
  detail: number;
  /** Ctrl, Shift, Alt or the command key was held. */
  held: boolean;
  /** The card was carried since the button went down, wherever it was let go. */
  dragged: boolean;
  /** It was on a button, a link or a field of the card's face, whose press it is. */
  control: boolean;
}

/** Whether a press opens the card it is on (moonglass-205): only the first click on its title. */
export function opensCard(press: CardPress): boolean {
  return press.title && press.button === 0 && press.detail <= 1 && !press.held && !press.dragged && !press.control;
}

/**
 * How far a board scrolls across for a column to be in sight, the least way: 0 where it is, its start where it is wider
 * than the board. Only across: what stands over the columns is never scrolled by a card (moonglass-205).
 */
export function acrossTo(column: { left: number; right: number }, view: { left: number; right: number }): number {
  if (column.left < view.left || column.right - column.left > view.right - view.left) return column.left - view.left;
  return Math.max(0, column.right - view.right);
}
