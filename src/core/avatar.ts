// Avatars (decision 0069): a person or an agent as their initials or a picture, and a stack of them with how many
// more. Pure: the initials of a name, a colour of the look's eight kept for a name, and what a stack shows.

/** What somebody is, as the app says: a person, an agent, or a bot (a conductor, whatever else speaks for the app). */
export type SomeoneKind = 'person' | 'agent' | 'bot';

/** Someone shown by an avatar: their name, and a picture the app may give (an address the page may load). */
export interface Someone {
  id: string;
  name: string;
  picture?: string;
  /** What they are, told by their ground and after their name (moonglass-193); a person, or not said, as usual. */
  kind?: SomeoneKind;
}

/** Somebody as they are called for whoever cannot see their ground: an agent and a bot said to be one after the name. */
export const calledOf = ({ name, kind }: Pick<Someone, 'name' | 'kind'>): string => (kind === 'agent' || kind === 'bot' ? `${name} (${kind})` : name);

/** A name's initials, at most two: the first letters of its first and last words, or two of a single word. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (!words.length) return '?';
  const first = [...words[0]!][0]!;
  if (words.length === 1) return [...words[0]!].slice(0, 2).join('').toUpperCase();
  return `${first}${[...words.at(-1)!][0]!}`.toUpperCase();
}

/**
 * Initials by a name's first two words, as some apps make them (`shop-architect-1` is SA): of the name before what is
 * said after it (`conductor · Build times`, `Ada (with the key)`), the first letters of its first two words, or the
 * first two letters of one word. Give it to an avatar as its `initials` where an app makes them so.
 */
export function firstWordsInitials(name: string): string {
  const proper = name.split(/ · | \(/)[0]!.trim();
  const words = proper.split(/[\s\-_]+/).filter(Boolean);
  const letters = words.length > 1 ? `${[...words[0]!][0]}${[...words[1]!][0]}` : [...proper].slice(0, 2).join('');
  return letters.toUpperCase() || '?';
}

/** One of the look's eight colours (`--mg-cat-1` to `--mg-cat-8`) for a name, the same each time. */
export function colourOf(key: string): number {
  let hash = 0;
  for (const one of key) hash = (hash * 31 + one.codePointAt(0)!) >>> 0;
  return (hash % 8) + 1;
}

/** What a stack shows of `people`: the first `most` (one fewer where a "+N" takes the last place), and how many more. */
export function stackOf<T>(people: readonly T[], most: number): { shown: T[]; more: number } {
  if (people.length <= most) return { shown: [...people], more: 0 };
  const room = Math.max(0, most - 1);
  return { shown: people.slice(0, room), more: people.length - room };
}

/** A stack said as a person reads it: "Ana, Ben and 3 more". */
export function stackSaid(names: readonly string[], most: number): string {
  const { shown, more } = stackOf(names, most);
  if (!more) return shown.length < 2 ? (shown[0] ?? 'Nobody') : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
  return `${shown.join(', ')} and ${more} more`;
}

/** A workspace's tile: its first letter, or the first of its first two words; `most` 1 for one letter only. */
export function tileLetters(name: string, most: 1 | 2 = 2): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words.length > 1 && most > 1 ? [...words[0]!][0]! + [...words[1]!][0]! : [...words[0]!][0]!).toUpperCase();
}
