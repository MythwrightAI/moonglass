// Comments under the words they are about, in a narrow place (decision 0234), pure: what a folded line says, seen and
// heard, and which part of a page a thread stands under.

import type { Said } from './comments.ts';
import { steps } from './diff.ts';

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

/** How alike two blocks' words are, from 0 to 1: the share of their words that both have. */
function alike(one: string, other: string): number {
  const words = one.split(' ');
  const left = other.split(' ');
  const all = words.length + left.length;
  let both = 0;
  for (const word of words) {
    const at = left.indexOf(word);
    if (at >= 0) (left.splice(at, 1), (both += 1));
  }
  return (2 * both) / all;
}

/**
 * Where the block read at `at` stands in a new version of the page (moonglass-452), by the words of its blocks before and
 * after: the same words, and of several alike the one the comparison pairs; changed words, the one between the same
 * neighbours. `gone` where it was taken away: then the block that came after it, else the one before. -1 where none is left.
 */
export function readNow(before: readonly string[], after: readonly string[], at: number): { at: number; gone: boolean } {
  if (!after.length || before[at] === undefined) return { at: -1, gone: true };
  // The run of changes round it, up to the next block kept: what was taken out of it and put in.
  let removed: number[] = [];
  let added: number[] = [];
  const put: number[] = [];
  let i = 0;
  let j = 0;
  let found = false;
  let past = false;
  /** Where the next block kept after the run stands. */
  let next = 0;
  for (const step of steps(before, after)) {
    if (step === '=') {
      if (i === at) return { at: j, gone: false };
      if (found && !past) (past = true), (next = j);
      if (!past) (removed = []), (added = []);
      i += 1;
      j += 1;
    } else if (step === '-') {
      found ||= i === at;
      if (!past) removed.push(i);
      i += 1;
    } else {
      if (!past) added.push(j);
      put.push(j++);
    }
  }
  // Put in further on or further back than the run: a block moved with its words.
  const moved = put.find((each) => after[each] === before[at]);
  if (moved !== undefined) return { at: moved, gone: false };
  let best = -1;
  let most = 0.5;
  for (const each of added) {
    const share = alike(before[at]!, after[each]!);
    if (share >= most) (best = each), (most = share);
  }
  if (best >= 0) return { at: best, gone: false };
  const same = added[removed.indexOf(at)];
  if (same !== undefined) return { at: same, gone: false };
  return { at: Math.min(past ? next : j, after.length - 1), gone: true };
}

/** A plain text's paragraphs: what each says, and where in the text its first and its last letter are. */
export interface Paragraphs {
  words: string[];
  first: number[];
  last: number[];
}

/** A paragraph of a plain text is a line of it, up to a line break; one with no words is none (moonglass-459). */
export function paragraphsOf(text: string): Paragraphs {
  const all: Paragraphs = { words: [], first: [], last: [] };
  for (const line of text.matchAll(/[^\n]+/g)) {
    const words = line[0].trim();
    if (!words) continue;
    const first = line.index + line[0].indexOf(words);
    all.words.push(words);
    all.first.push(first);
    all.last.push(first + words.length - 1);
  }
  return all;
}

/**
 * Which of the elements round a thread's last words it stands under, given their names from the words' own up to the
 * page's block: the innermost list item (a footnote is one), else the block. -1 where there is none.
 */
export function placeOf(names: readonly string[]): number {
  const item = names.indexOf('LI');
  return item >= 0 ? item : names.length - 1;
}
