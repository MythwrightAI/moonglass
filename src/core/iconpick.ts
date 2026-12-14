// Choosing an icon (gap 112), as plain values. An app gives the icons it has, each a name and the words it is found by;
// the picker finds among them by every word typed, the nearest names first, and moves its mark along the grid by the
// arrows. A page's icon is an emoji, an app's own emoji, or an icon by its name in a tint (`book-open:blue`), the
// tints the kit's nine tag tones by their names; anything else written there is the plain page's, and nothing fails
// (`preact/iconpick.tsx` draws).

/** An icon an app offers: its name (`calendar-days`), and the words it is found by, in lowercase, a comma between. */
export interface IconEntry {
  name: string;
  words?: string;
}

/**
 * The icons found by what was typed, by name: every word typed is in the icon's name, or begins a word it is found by.
 * The nearer its name is to what was typed the sooner it comes: one called just that, then those with every word typed
 * a part of their name, those with each beginning a part, those with each anywhere in the name, and last those found by
 * their words; within each in the order given. With nothing typed, all of them.
 */
export function iconsFound(icons: readonly IconEntry[], typed: string): string[] {
  const words = typed
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (words.length === 0) return icons.map((one) => one.name);
  const ranks: string[][] = [[], [], [], [], []];
  for (const icon of icons) {
    const name = icon.name;
    const parts = name.split('-');
    // A name is written with dashes, and typed with them, with spaces or with neither.
    const spelled = `${name} ${parts.join('')}`;
    // The words it is found by, each after a comma or a space: one typed begins a word, never looked for inside one.
    const by = `,${(icon.words ?? '').toLowerCase()}`;
    const rank =
      words.join('-') === name || words.join('') === name
        ? 0
        : words.every((word) => parts.includes(word))
          ? 1
          : words.every((word) => parts.some((part) => part.startsWith(word)))
            ? 2
            : words.every((word) => spelled.includes(word))
              ? 3
              : words.every((word) => spelled.includes(word) || by.includes(`,${word}`) || by.includes(` ${word}`))
                ? 4
                : -1;
    if (rank >= 0) ranks[rank]!.push(name);
  }
  return ranks.flat();
}

/** What an icon is called to whoever reads it: `calendar-days` is `Calendar days`. */
export function iconCalled(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ');
}

/**
 * Where the mark is after a key among things laid out in rows that need not be whole (the own emoji under their head,
 * the rest under theirs), each by where its box begins: ← and → along by one, ↑ and ↓ to the nearest of the row above or
 * below, Home and End to the first and the last. A row further than there is one leaves it where it is.
 */
export function markMoved(boxes: readonly { top: number; left: number }[], marked: number, key: string): number {
  if (boxes.length === 0) return 0;
  const at = Math.min(Math.max(0, marked), boxes.length - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return boxes.length - 1;
  if (key === 'ArrowLeft') return Math.max(0, at - 1);
  if (key === 'ArrowRight') return Math.min(boxes.length - 1, at + 1);
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return at;
  const here = boxes[at]!;
  const rows = [...new Set(boxes.map((box) => box.top))].sort((one, other) => one - other);
  const row = rows[rows.indexOf(here.top) + (key === 'ArrowDown' ? 1 : -1)];
  if (row === undefined) return at;
  let best = -1;
  boxes.forEach((box, nth) => {
    if (box.top === row && (best < 0 || Math.abs(box.left - here.left) < Math.abs(boxes[best]!.left - here.left))) best = nth;
  });
  return best < 0 ? at : best;
}

/** The tints an icon may be drawn in, by name, each the tag tone of its place (`data-tone`, 0 to 8); none is the text's. */
export const ICON_TINTS = ['grey', 'accent', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'] as const;

/** What a page's icon is: none of its own (the plain page's), an emoji, an app's own emoji, or an icon in a tint. */
export type PageIconSaid =
  | { kind: 'page' }
  | { kind: 'emoji'; emoji: string }
  | { kind: 'own'; name: string }
  | { kind: 'icon'; name: string; tint: string | null };

/** The most characters an emoji written as an icon holds, and an icon's name. */
const MOST_EMOJI = 16;
const MOST_NAME = 64;

/** Whether `said` is an icon's name as it is written: small letters, digits and dashes (`book-open`). */
export function isIconName(said: string): boolean {
  return said.length <= MOST_NAME && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(said);
}

/**
 * What an icon field says it is drawn with: an icon's name, with a tint after a colon (one not among `tints` is the
 * text's); an app's own emoji as `:name:`; an emoji, which has no letter, digit or space of plain text in it; anything
 * else the plain page's.
 */
export function pageIconOf(said: string | null | undefined, tints: readonly string[] = ICON_TINTS): PageIconSaid {
  const icon = (said ?? '').trim();
  if (icon === '') return { kind: 'page' };
  const own = /^:([a-z0-9][a-z0-9_-]*):$/.exec(icon);
  if (own) return { kind: 'own', name: own[1]! };
  const [name, tint, more] = icon.split(':');
  if (more === undefined && name !== undefined && isIconName(name) && tint !== '') {
    return { kind: 'icon', name, tint: tints.find((one) => one === tint) ?? null };
  }
  const letters = [...icon];
  if (letters.length <= MOST_EMOJI && !letters.some((one) => one.codePointAt(0)! < 128 || /\s/u.test(one))) return { kind: 'emoji', emoji: icon };
  return { kind: 'page' };
}

/** What an icon field keeps for an icon in a tint, or in the text's where none. */
export function iconWritten(name: string, tint: string | null): string {
  return tint ? `${name}:${tint}` : name;
}

/** The tag tone (0 to 8) a tint is drawn in, or none for the text's. */
export function tintTone(tint: string | null, tints: readonly string[] = ICON_TINTS): number | null {
  if (!tint) return null;
  const at = tints.indexOf(tint);
  return at < 0 ? null : at % 9;
}

/** A tint's name as a person reads it: `blue` is `Blue`, none the text's colour. */
export function tintCalled(tint: string | null): string {
  return tint ? tint.charAt(0).toUpperCase() + tint.slice(1) : 'Text colour';
}

/**
 * The picker's measures, as Mythwright's (`icons.css`): a panel 320 px wide and tall enough for whole rows of 32 px
 * cells 2 px apart under a pointer (40 px under a finger), with room for its tabs and its tints where it has them.
 */
export const ICON_PICK = { wide: 320, tall: 366, tallCoarse: 394, shelves: 36 + 30 } as const;

/** How large the panel is in a window: its measures, kept 8 px inside each edge. */
export function iconPickSize(window: { width: number; height: number }, coarse: boolean, shelved: boolean): { width: number; height: number } {
  const tall = (coarse ? ICON_PICK.tallCoarse : ICON_PICK.tall) + (shelved ? ICON_PICK.shelves : 0);
  return { width: Math.min(ICON_PICK.wide, window.width - 16), height: Math.min(tall, window.height - 16) };
}
