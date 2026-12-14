// Words commented on in a page that is drawn, found again by what they said (gap 101), pure. A page that other programs
// write keeps nothing of its comments, so a comment keeps its words (the quote), a few words either side and the headings
// over them, and whoever draws the page finds them by looking, as Mythwright does (its `anchors.ts`):
//
//   1. the quote with the words either side as they were, under the same headings first, then anywhere;
//   2. the quote under the same headings, the place whose neighbours are most like those kept;
//   3. the quote anywhere, the same way;
//   4. not found: the thread is said to be on words since changed, and is never dropped.
//
// A page is read as blocks of plain words (a paragraph, a heading, an item, a cell, a block of code), each with the
// headings over it; within a block any run of space is one space. A quote over several blocks is a line of each.

import type { Anchor } from './comments.ts';

/** A block of a drawn page as plain words, and the headings over it. */
export interface TextBlock {
  text: string;
  under: readonly string[];
}

/** Where a quote is: from a character of a block to just after one of the same block or, over several, of `toBlock`. */
export interface QuoteFound {
  block: number;
  from: number;
  to: number;
  toBlock?: number;
  how: 'exact' | 'heading' | 'anywhere';
}

/** The words kept either side of a quote, at most. */
export const BESIDE = 32;
/** The most characters a quote keeps. */
export const MOST_QUOTED = 4000;
/** The headings over a quote kept, the nearest last, and the characters of each. */
export const MOST_HEADINGS = 6;
export const MOST_HEADING = 200;

/** Words as a block reads them: a run of space one space. */
export const spaced = (words: string): string => words.replace(/\s+/g, ' ');

const sameHeadings = (one: readonly string[], other: readonly string[]) => one.length === other.length && one.every((heading, at) => heading === other[at]);

/** How alike the words either side of `from`..`to` are to those kept: characters in common, nearest first. */
function likeness(text: string, from: number, to: number, before: string, after: string): number {
  let score = 0;
  for (let back = 1; back <= before.length && from - back >= 0 && text[from - back] === before[before.length - back]; back += 1) score += 1;
  for (let on = 0; on < after.length && to + on < text.length && text[to + on] === after[on]; on += 1) score += 1;
  return score;
}

interface Place {
  block: number;
  from: number;
  toBlock: number;
  to: number;
  score: number;
  under: boolean;
  exact: boolean;
}

/** The place of `some` whose neighbours are most like those kept, the first of a tie. */
const best = (some: Place[]): Place | undefined => some.reduce<Place | undefined>((kept, one) => (kept && kept.score >= one.score ? kept : one), undefined);

function answer(place: Place | undefined, how: QuoteFound['how']): QuoteFound | null {
  if (!place) return null;
  return place.toBlock === place.block ? { block: place.block, from: place.from, to: place.to, how } : { block: place.block, from: place.from, toBlock: place.toBlock, to: place.to, how };
}

/** Where an anchor's words are in a page's blocks now, or null where they are no longer there. */
export function quoteFound(anchor: Pick<Anchor, 'quote' | 'before' | 'after' | 'under'>, blocks: readonly TextBlock[]): QuoteFound | null {
  const before = spaced(anchor.before ?? '');
  const after = spaced(anchor.after ?? '');
  const under = anchor.under ?? [];
  const lines = anchor.quote.split('\n').map((line) => spaced(line).trim());
  if (lines.some((line) => !line)) return null;
  const all: Place[] = [];
  if (lines.length === 1) {
    const quote = lines[0]!;
    blocks.forEach((block, index) => {
      for (let from = block.text.indexOf(quote); from >= 0; from = block.text.indexOf(quote, from + 1)) {
        const to = from + quote.length;
        const exact = block.text.slice(0, from).endsWith(before) && block.text.slice(to).startsWith(after);
        all.push({ block: index, from, toBlock: index, to, score: likeness(block.text, from, to, before, after), under: sameHeadings(block.under, under), exact });
      }
    });
  } else {
    // The end of one block, those between whole, the start of the last: a line of the quote each, in order.
    const [first, last] = [lines[0]!, lines.at(-1)!];
    blocks.forEach((block, index) => {
      if (!block.text.endsWith(first)) return;
      const end = index + lines.length - 1;
      const closing = blocks[end];
      if (!closing?.text.startsWith(last) || !lines.slice(1, -1).every((line, nth) => blocks[index + 1 + nth]!.text === line)) return;
      const from = block.text.length - first.length;
      const exact = block.text.slice(0, from).endsWith(before) && closing.text.slice(last.length).startsWith(after);
      all.push({ block: index, from, toBlock: end, to: last.length, score: likeness(block.text, from, block.text.length, before, '') + likeness(closing.text, 0, last.length, '', after), under: sameHeadings(block.under, under), exact });
    });
  }
  const exact = all.filter((one) => one.exact);
  if (exact.length) return answer(exact.find((one) => one.under) ?? exact[0], 'exact');
  return answer(best(all.filter((one) => one.under)), 'heading') ?? answer(best(all), 'anywhere');
}

/**
 * What a comment on words chosen in a page is about: from character `from` of block `first` to just before `to` of block
 * `last`, space at either end left out, a line of the quote for each block; a few words either side, the headings over
 * its first block, and where it is in the page's words, the blocks joined by a line each. Null where it says nothing or
 * more than is kept.
 */
export function quoteAnchorOf(blocks: readonly TextBlock[], first: number, from: number, last: number, to: number): Anchor | null {
  // A choice that begins at a block's very end begins at the next, and one that ends at a block's very start ends at the one before.
  while (first < last && !blocks[first]!.text.slice(from).trim()) [first, from] = [first + 1, 0];
  while (last > first && !blocks[last]!.text.slice(0, to).trim()) [last, to] = [last - 1, blocks[last - 1]!.text.length];
  if (last < first || !blocks[first] || !blocks[last]) return null;
  const opening = blocks[first]!.text;
  const closing = blocks[last]!.text;
  while (from < opening.length && opening[from] === ' ') from += 1;
  while (to > 0 && closing[to - 1] === ' ') to -= 1;
  const quote = first === last ? opening.slice(from, to) : [opening.slice(from), ...blocks.slice(first + 1, last).map((one) => one.text), closing.slice(0, to)].map((line) => line.trim()).join('\n');
  if (!quote.trim() || quote.length > MOST_QUOTED) return null;
  const start = blocks.slice(0, first).reduce((sum, one) => sum + one.text.length + 1, 0) + from;
  const anchor: Anchor = { start, end: start + quote.length, quote };
  const before = opening.slice(Math.max(0, from - BESIDE), from);
  const after = closing.slice(to, to + BESIDE);
  if (before) anchor.before = before;
  if (after) anchor.after = after;
  const under = blocks[first]!.under.slice(-MOST_HEADINGS).map((heading) => heading.slice(0, MOST_HEADING));
  if (under.length) anchor.under = under;
  return anchor;
}

/** What headings stand over a block, as a page is read: a heading of a level ends those of its level and below. */
export function headingsAfter(over: readonly { level: number; text: string }[], level: number, text: string): { level: number; text: string }[] {
  return [...over.filter((one) => one.level < level), { level, text }];
}
