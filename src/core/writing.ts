// What a block editor's menus at the caret need, pure, as Mythwright's page editor has them (road step 9; its
// `write/blocks.ts`, `write/prosemirror.ts`, `write/atcaret.ts` and `write/barbuilt.ts`): the blocks `/` offers and
// how typed words find them, whether a line asks for the menu, where a menu at the caret stands, and where the bar over
// chosen words stands. The editor is the app's: these know nothing of it but the boxes it measures.

/** A block `/` offers: its id (the app's), its name, a few words of what it is, and other words it is found by. */
export interface BlockOffer {
  id: string;
  label: string;
  hint: string;
  also?: string;
}

/** The blocks Mythwright's page editor offers to every page, in its order. */
export const BLOCK_OFFERS: readonly BlockOffer[] = [
  { id: 'text', label: 'Text', hint: 'Plain writing', also: 'paragraph plain body' },
  { id: 'h1', label: 'Heading 1', hint: 'The title of a section', also: 'h1 title big' },
  { id: 'h2', label: 'Heading 2', hint: 'A part of a section', also: 'h2 subtitle medium' },
  { id: 'h3', label: 'Heading 3', hint: 'A smaller part', also: 'h3 small' },
  { id: 'bullets', label: 'Bulleted list', hint: 'Points in no order', also: 'unordered ul dash' },
  { id: 'numbers', label: 'Numbered list', hint: 'Steps in order', also: 'ordered ol steps' },
  { id: 'todo', label: 'To-do list', hint: 'Things to tick off', also: 'todo task checkbox checklist tick' },
  { id: 'quote', label: 'Quote', hint: "Someone else's words", also: 'blockquote cite' },
  { id: 'code', label: 'Code', hint: 'Kept exactly as typed', also: 'pre snippet monospace' },
  { id: 'divider', label: 'Divider', hint: 'A line between parts', also: 'rule hr line separator' },
];

/** The blocks typed words find: those whose name begins with them first, then those with a word that does. */
export function blocksMatching(typed: string, offers: readonly BlockOffer[] = BLOCK_OFFERS): BlockOffer[] {
  const wanted = typed.trim().toLowerCase();
  if (wanted === '') return [...offers];
  const words = (block: BlockOffer) => `${block.label} ${block.also ?? ''}`.toLowerCase().split(/\s+/);
  const starts = offers.filter((block) => block.label.toLowerCase().startsWith(wanted));
  const rest = offers.filter((block) => !starts.includes(block) && words(block).some((word) => word.startsWith(wanted)));
  return [...starts, ...rest];
}

/** What a line asks of the `/` menu: the words after a `/` that is all the line holds before the caret, or null. */
export function slashAsked(before: string): string | null {
  const found = /^\/([a-z0-9 -]{0,20})$/i.exec(before);
  return found ? (found[1] ?? '') : null;
}

/** A box on the screen. */
export interface Boxed {
  left: number;
  top: number;
  bottom: number;
  right?: number;
}

/** The part of the window a menu may lie in: its width, its foot, and what is fixed at its top. */
export interface Room {
  width: number;
  height: number;
  top?: number;
}

/**
 * Where a menu at the caret stands, as Mythwright puts one: its left at the caret's, under the line where it fits
 * whole, over it where only that fits, else on the side with more room as tall as that room (`most`), scrolling in
 * itself; never nearer the window's edge than `margin`.
 */
export function atCaret(caret: Boxed, size: { width: number; height: number }, room: Room, gap = 6, margin = 8): { left: number; top: number; most: number | null } {
  const left = Math.max(margin, Math.min(caret.left, room.width - size.width - margin));
  const above = caret.top - gap;
  const below = caret.bottom + gap;
  const overRoom = above - (room.top ?? 0) - margin;
  const underRoom = room.height - margin - below;
  if (size.height <= underRoom) return { left, top: below, most: null };
  if (size.height <= overRoom) return { left, top: above - size.height, most: null };
  if (overRoom > underRoom) return { left, top: (room.top ?? 0) + margin, most: Math.max(0, overRoom) };
  return { left, top: below, most: Math.max(0, underRoom) };
}

/** Where the bar over chosen words stands: over their first line, under their last where there is no room over it. */
export function overWords(words: Boxed, size: { width: number; height: number }, room: Room, gap = 6, margin = 8): { left: number; top: number } {
  let top = words.top - size.height - gap;
  if (top < (room.top ?? 0) + 2) top = words.bottom + gap;
  return { left: Math.max(margin, Math.min(words.left, room.width - margin - size.width)), top };
}

/** A block's span down the page, where the handle and a carried block go by. */
export interface Span {
  top: number;
  bottom: number;
}

/** The block a point down the page is at: the one it is in; in a gap, the nearer; none above the first or under the last. */
export function blockAtY(spans: readonly Span[], y: number, reach = 8): number | null {
  if (!spans.length || y < spans[0]!.top - reach || y > spans[spans.length - 1]!.bottom + reach) return null;
  let best: number | null = null;
  let nearest = Infinity;
  spans.forEach((span, at) => {
    const off = y < span.top ? span.top - y : y > span.bottom ? y - span.bottom : 0;
    if (off < nearest) [best, nearest] = [at, off];
  });
  return best;
}

/** Where a carried block lands: the gap before the first block whose middle is under the point (the end past the last). */
export function landingAt(spans: readonly Span[], y: number): number {
  const at = spans.findIndex((span) => y < (span.top + span.bottom) / 2);
  return at < 0 ? spans.length : at;
}

/** Where the line saying where a carried block lands stands down the page: midway in its gap, the line's middle there. */
export function dropLineAt(spans: readonly Span[], gap: number, thick = 3): number {
  if (!spans.length) return 0;
  const above = spans[gap - 1];
  const below = spans[gap];
  const y = above && below ? (above.bottom + below.top) / 2 : above ? above.bottom + 2 : below!.top - 2;
  return y - thick / 2;
}

/** A carried block's place once it lands in `gap`: its index in the list without it, which the app moves it to. */
export const landedIndex = (from: number, gap: number): number => (gap > from ? gap - 1 : gap);

/** What a block's handle draws in the room the margin left of its words has (moonglass-94, gaps 253 and 293). */
export type HandleFit = 'both' | 'grip' | 'none';

/** The handle's measures, in px times the look's `tall`: the `+`, the grip, the room between them and before the words. */
const HANDLE = { add: 22, grip: 18, gap: 2, pad: 6 } as const;

/**
 * What a block's handle draws in `room` px left of the words: the `+` and the grip where there is room for both and 4 px
 * over; the grip alone from its own width up, its room before the words what is left over (`handleClear`); else nothing,
 * since nothing lies over the text or past the margin's edge (decision 0194). The widths are the handle's at the size the
 * look draws it (`tall`).
 */
export function handleFit(room: number, tall = 1): HandleFit {
  if (room >= (HANDLE.add + HANDLE.gap + HANDLE.grip + HANDLE.pad) * tall + 4) return 'both';
  if (room >= HANDLE.grip * tall) return 'grip';
  return 'none';
}

/** How far the grip alone stands from the words in `room` px: 6 px (times `tall`) where there is room, else what is left over. */
export function handleClear(room: number, tall = 1): number {
  return Math.max(0, Math.min(HANDLE.pad * tall, room - HANDLE.grip * tall));
}
