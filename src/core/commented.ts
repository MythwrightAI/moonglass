// Comments under the words they are about, in a narrow place (decision 0234), pure: what a folded line says, seen and
// heard, and which part of a page a thread stands under.

import type { Said } from './comments.ts';

/** The most characters of a quote a folded line is heard with. */
export const HEARD_QUOTE = 100;

/** A folded line's end: how many comments, never cut, and who spoke last, left out where there is no room. */
export function countSaid(said: readonly Said[], me: string): { count: string; who: string } {
  const count = said.length === 1 ? '1 comment' : `${said.length} comments`;
  const last = said.at(-1)?.who;
  if (!last) return { count, who: '' };
  const name = last === me ? 'you' : last;
  return { count, who: said.length === 1 ? ` by ${name}` : `, the last by ${name}` };
}

/** The whole line as one sentence, whatever of it is cut where it is seen. */
export function heardSaid(quote: string, said: readonly Said[], me: string, resolved: boolean): string {
  const words = quote.replace(/\s+/g, ' ').trim();
  const end = words.lastIndexOf(' ', HEARD_QUOTE);
  const cut = words.length > HEARD_QUOTE ? `${words.slice(0, end > 0 ? end : HEARD_QUOTE)}…` : words;
  const { count, who } = countSaid(said, me);
  return `${resolved ? 'Resolved: ' : ''}“${cut}”: ${count}${who}`;
}

/**
 * Which of the elements round a thread's last words it stands under, given their names from the words' own up to the
 * page's block: the innermost list item (a footnote is one), else the block. -1 where there is none.
 */
export function placeOf(names: readonly string[]): number {
  const item = names.indexOf('LI');
  return item >= 0 ? item : names.length - 1;
}
