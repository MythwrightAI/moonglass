// A tag that stands for a thing known by more than its name (moonglass-235), pure: a faint number before its title and where it
// stands after it, as a card's parent and children are. The box it is chosen in keeps ids; what each is called is the app's
// answer, and what is typed is looked for in all of it. The binding is `src/preact/cardtag.tsx`, and `TagBox face`.

/** What such a tag says. */
export interface TagFace {
  title: string;
  /** Faint before the title: its number. */
  before?: string;
  /** Faint after it: the column it is in. */
  after?: string;
  /** What stands after it in the go ink: it is done. */
  tone?: 'good';
}

/** It in words, as it is read out and as its tip says one too long for its room: "127 A guard on the key, Ready". */
export const faceSaid = ({ before, title, after }: TagFace): string => `${before ? `${before} ` : ''}${title}${after ? `, ${after}` : ''}`;

const said = (face: TagFace) => [face.title, face.before ?? ''].map((one) => one.trim().toLowerCase());

/**
 * The ids offered as words are typed: none that is chosen; those whose title or number starts with them first, then those that
 * hold every word of them somewhere, where it stands too.
 */
export function offeredFaces(all: readonly string[], chosen: readonly string[], words: string, face: (id: string) => TagFace | null, most = 8): string[] {
  const left = all.filter((one) => !chosen.includes(one));
  const typed = words.trim().toLowerCase();
  if (!typed) return left.slice(0, most);
  const of = (id: string) => face(id) ?? { title: id };
  const starts = left.filter((one) => said(of(one)).some((each) => each.startsWith(typed)));
  const holds = left.filter((one) => !starts.includes(one) && typed.split(/\s+/).every((word) => faceSaid(of(one)).toLowerCase().includes(word)));
  return [...starts, ...holds].slice(0, most);
}

/** The one among `all` called exactly what was typed, by its title or its number; null for what would be made anew. */
export function faceNamed(all: readonly string[], words: string, face: (id: string) => TagFace | null): string | null {
  const typed = words.trim().toLowerCase();
  return (typed && all.find((one) => said(face(one) ?? { title: one }).includes(typed))) || null;
}
