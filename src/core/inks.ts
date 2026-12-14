// What the bar over chosen words offers beyond its marks, and what a block's menu holds, pure, as Mythwright's page
// editor has them (road step 9; its `inks.ts`, `write/barbuilt.ts` and `write/handled.ts`): the colours words may be
// written in or on, by name, the menus that offer them and Turn into, where a menu of the bar stands, and the lines of a
// block's menu. The editor is the app's: these are values it draws with.

import type { MenuItem } from './menu.ts';

/** The colours words may be in, or on, in the order offered: Mythwright's palette, each a colour of the look by name. */
export const WORD_INKS = ['grey', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'] as const;
export type WordInk = (typeof WORD_INKS)[number];

/** Whether words are coloured themselves or on a colour. */
export type InkSide = 'text' | 'ground';

/** What a colour is called where it is offered. */
export const inkSaid = (ink: WordInk): string => ink[0]!.toUpperCase() + ink.slice(1);

/** A name of the palette, or null for anything else: only a name of it is ever drawn. */
export function wordInkOf(name: unknown): WordInk | null {
  return typeof name === 'string' && (WORD_INKS as readonly string[]).includes(name) ? (name as WordInk) : null;
}

/** A line of a menu the bar opens: its id, its words, a swatch drawn before them (`ink`), and whether it is what the words are. */
export interface BarMenuLine {
  id: string;
  label: string;
  /** Drawn with a swatch of this colour on this side ("A" in it, or on it); `null` the default's swatch. */
  ink?: { side: InkSide; colour: WordInk | null };
  checked?: boolean;
}

/** A menu the bar opens under one of its tools: a quiet heading over its lines. */
export interface BarMenu {
  heading?: string;
  label: string;
  lines: readonly BarMenuLine[];
}

/** The Text colour or Background menu: Default, then each colour of the palette, the one the words all have checked. */
export function inkMenu(side: InkSide, chosen: WordInk | null): BarMenu {
  const label = side === 'text' ? 'Text colour' : 'Background colour';
  return {
    label,
    heading: side === 'text' ? 'Text colour' : 'Background',
    lines: [
      { id: '', label: 'Default', ink: { side, colour: null }, checked: chosen === null },
      ...WORD_INKS.map((ink) => ({ id: ink, label: inkSaid(ink), ink: { side, colour: ink }, checked: chosen === ink })),
    ],
  };
}

/** What a line may be turned into from the bar, in Mythwright's order. */
export const TURN_INTO: readonly { id: string; label: string }[] = [
  { id: 'text', label: 'Text' },
  { id: 'h1', label: 'Heading 1' },
  { id: 'h2', label: 'Heading 2' },
  { id: 'h3', label: 'Heading 3' },
  { id: 'bullets', label: 'Bulleted list' },
  { id: 'numbers', label: 'Numbered list' },
  { id: 'todo', label: 'To-do list' },
  { id: 'quote', label: 'Quote' },
];

/** The Turn into menu, what the line is checked. */
export function turnMenu(line: string | null, turns: readonly { id: string; label: string }[] = TURN_INTO): BarMenu {
  return { label: 'Turn into', lines: turns.map((one) => ({ ...one, checked: one.id === line })) };
}

/**
 * Where a menu of the bar stands, in the bar's own measure: under it 4 px, or over it where the window has no room
 * under it and has over it; across, at the tool's left, kept 8 px inside the window.
 */
export function barMenuAt(bar: { left: number; top: number; bottom: number }, tool: { left: number }, menu: { width: number; height: number }, view: { width: number; height: number }, margin = 8): { left: number; above: boolean } {
  const above = bar.bottom + Math.min(320, menu.height) + margin > view.height && bar.top > menu.height + margin;
  let left = tool.left - bar.left;
  if (bar.left + left + menu.width > view.width - margin) left = Math.max(-bar.left + margin, view.width - margin - menu.width - bar.left);
  return { left, above };
}

/** The blocks a block may be turned into from its menu: every block that holds words, as Mythwright's; a divider is turned into nothing. */
export const BLOCK_TURNS: readonly { id: string; label: string }[] = [...TURN_INTO, { id: 'code', label: 'Code' }];

/**
 * The lines of a block's menu, as the kit's menu draws them: what it may be turned into under a quiet heading, the one it
 * is checked; then, apart, Duplicate, Move up where it is not the first, Move down where it is not the last, Comment where
 * the page takes comments, and Delete in the error ink. A line is there only where pressing it does something.
 */
export function blockMenuItems(block: { kind: string | null; at: number; of: number; comments?: boolean }, turns: readonly { id: string; label: string }[] = BLOCK_TURNS): MenuItem[] {
  const turning = block.kind === 'divider' ? [] : turns;
  const items: MenuItem[] = turning.length ? [{ kind: 'heading', label: 'Turn into' }, ...turning.map((one) => ({ id: `turn:${one.id}`, label: one.label, checked: one.id === block.kind }))] : [];
  if (items.length) items.push({ kind: 'separator' });
  items.push({ id: 'duplicate', label: 'Duplicate' });
  if (block.at > 0) items.push({ id: 'up', label: 'Move up' });
  if (block.at < block.of - 1) items.push({ id: 'down', label: 'Move down' });
  if (block.comments) items.push({ id: 'comment', label: 'Comment' });
  items.push({ id: 'delete', label: 'Delete', danger: true });
  return items;
}
