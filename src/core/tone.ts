// A tag's tone (gap 51): one of nine a look colours, 0 its quiet one, chosen by the app or worked out from the tag's
// name, the same name the same tone in every look and every session.

/** How many tones a tag may take: 0, the quiet one, and 1 to 8. */
export const TAG_TONES = 9;

/** The tone a name comes to, 1 to 8 (never the quiet 0), without regard to case: a stable hash of its letters. */
export function tagTone(name: string): number {
  let sum = 2166136261;
  for (const letter of name.toLowerCase()) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0;
  sum ^= sum >>> 15;
  sum = Math.imul(sum, 3266489917) >>> 0;
  sum ^= sum >>> 13;
  return 1 + ((sum >>> 0) % (TAG_TONES - 1));
}

/** A tone the app gave, kept to 0 to 8, or the one a name comes to. */
export function toneOf(tag: number | string): number {
  if (typeof tag === 'string') return tagTone(tag);
  return Number.isInteger(tag) && tag >= 0 && tag < TAG_TONES ? tag : 0;
}

/**
 * The tone a choice's option is drawn in (moonglass-209): the one the app says for it (a tone, or another name whose tone it
 * takes), else the one its own name comes to, so that it is the same in a table, in the row opened and in its list.
 */
export const choiceTone = (tones: Readonly<Record<string, number | string>> | undefined, option: string): number => toneOf(tones?.[option] ?? option);

/** The tones' names, in their order: 0 the quiet grey, then the accent and the rest, as Mythwright names its kinds' colours. */
export const TONE_NAMES = ['grey', 'accent', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'] as const;

/**
 * Where the keys go in a choice of `count` tones from `at` (gap 128): → and ↓ to the next, ← and ↑ to the one before,
 * round the ends, Home and End to the first and last; null for a key that moves nothing.
 */
export function toneStep(at: number, key: string, count: number = TAG_TONES): number | null {
  if (count <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (at + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (at - 1 + count) % count;
  return null;
}
