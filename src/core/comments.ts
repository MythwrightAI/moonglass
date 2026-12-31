// Comments on a text (decision 0037), pure: a thread on chosen words (its anchor: where they are and what they said),
// its comments in order, the first and the last two shown and those between folded once there are more than three;
// `@` names in a comment found as mentions of the people a page knows; the threads placed in a margin beside their
// words, none covering another, the one chosen at its words and the rest pushed off it; the words a thread is on found
// again after the text changed, or said to be gone. Fed through a `CommentSource`, which answers yes or a sentence.

import { wordsRefused } from './sentwhile.ts';
import type { Answer } from './windowed.ts';

/** What a comment's field says of files its source takes none of. */
export const NO_FILES = 'Comments here take words only: the files were not added.';

/** The sentence files are refused with, or nothing where the source takes them. */
export const filesRefused = (source: Pick<CommentSource, 'takesFiles' | 'noFiles'>): string | undefined => (source.takesFiles ? undefined : (source.noFiles ?? NO_FILES));

/**
 * Where a thread is: the words chosen, by where they start and end in the text, and what they said. On a page drawn by
 * Prose (`CommentedProse`, gap 101) the words are found again by their quote, a few words either side of them
 * (`before`, `after`) and the headings over them (`under`), never by a place: other programs write the page.
 */
export interface Anchor {
  start: number;
  end: number;
  quote: string;
  before?: string;
  after?: string;
  under?: readonly string[];
}

/** A file said with a comment: where it is (`url`), or its bytes while it is on its way. */
export interface SaidFile {
  name: string;
  type: string;
  size?: number;
  url?: string;
  file?: Blob;
}

export interface Said {
  id: string;
  /** Who said it, as the page names them. */
  who: string;
  text: string;
  /** When, as the page shows it ("10:42", "Yesterday"). */
  at?: string;
  /** Files said with it, drawn under its words as a message's are: a picture as itself, the rest chips, each opened. */
  files?: readonly SaidFile[];
  /** On its way to the source: drawn faint. */
  sending?: boolean;
}

export interface Thread {
  id: string;
  anchor: Anchor;
  said: readonly Said[];
  resolved: boolean;
}

/** Where a text's threads come from, and where what is said on them goes; each answer yes, or no with a sentence. */
export interface CommentSource {
  threads(): readonly Thread[];
  /**
   * Whether it takes files with a comment: pasted, dropped or chosen, they are handed to `start` and `reply`. One that does
   * not has none offered, and files pasted or dropped are refused in `noFiles`, or the kit's own sentence.
   */
  takesFiles?: boolean;
  noFiles?: string;
  /** A new thread on the words of `anchor`, with its first comment and the files with it. */
  start(anchor: Anchor, text: string, files: readonly File[]): Answer | Promise<Answer>;
  reply(thread: string, text: string, files: readonly File[]): Answer | Promise<Answer>;
  resolve(thread: string, resolved: boolean): Answer | Promise<Answer>;
  listen?(heard: () => void): () => void;
}

/**
 * What is half written on a text's comments (moonglass-438): the words in each thread's box by its id, a new comment's
 * words and where it is, and the thread that was open. Words only: files added and not sent are not kept.
 */
export interface KeptComments {
  readonly replies: Readonly<Record<string, string>>;
  readonly begun?: { readonly words: string; readonly anchor: Anchor };
  readonly open?: string;
}

/**
 * Where it is kept while the comments are not drawn. An app that keeps one for each text it can open gives it to
 * `CommentedProse` or `CommentedText` (`drafts`); a new one in its place lets go of everything, as when somebody signs out.
 */
export interface CommentDrafts {
  get(): KeptComments;
  set(kept: KeptComments): void;
}

/** A store that lasts as long as it is held, in memory. */
export function commentDrafts(): CommentDrafts {
  let kept: KeptComments = { replies: {} };
  return { get: () => kept, set: (next) => void (kept = next) };
}

/** With a thread's box holding `words`: an empty one is kept no more. */
export function keptReply(kept: KeptComments, thread: string, words: string): KeptComments {
  const { [thread]: _, ...others } = kept.replies;
  return { ...kept, replies: words.trim() ? { ...others, [thread]: words } : others };
}

/** With a new comment's box holding `words` on `anchor`: an empty one is kept no more. */
export function keptBegun(kept: KeptComments, anchor: Anchor, words: string): KeptComments {
  const { begun: _, ...rest } = kept;
  return words.trim() ? { ...rest, begun: { words, anchor } } : rest;
}

/** With `thread` the one open, or none. */
export function keptOpen(kept: KeptComments, thread: string | null): KeptComments {
  const { open: _, ...rest } = kept;
  return thread === null ? rest : { ...rest, open: thread };
}

/** The thread to open again: the one that was open, where words were left in its box. */
export function openAgain(kept: KeptComments): string | null {
  return kept.open !== undefined && kept.replies[kept.open] !== undefined ? kept.open : null;
}

/**
 * With `sent` refused after its box had gone: the words are kept again, before any typed since, for a thread (`of`) or
 * for a new comment (null), which stays where one begun since stands.
 */
export function wordsBack(kept: KeptComments, of: string | null, anchor: Anchor, sent: string): KeptComments {
  const since = (of === null ? kept.begun?.words : kept.replies[of]) ?? '';
  const words = wordsRefused(sent, { text: since, start: 0, end: 0 })?.text ?? since;
  return of === null ? keptBegun(kept, kept.begun?.anchor ?? anchor, words) : keptReply(kept, of, words);
}

/** The anchor of the words from `start` to `end` of `text` (either way round), trimmed of spaces at their ends. */
export function anchorOf(text: string, start: number, end: number): Anchor | null {
  let [from, to] = start <= end ? [start, end] : [end, start];
  from = Math.max(0, from);
  to = Math.min(text.length, to);
  while (from < to && /\s/.test(text[from]!)) from += 1;
  while (to > from && /\s/.test(text[to - 1]!)) to -= 1;
  return to > from ? { start: from, end: to, quote: text.slice(from, to) } : null;
}

/**
 * Where an anchor's words are in `text` now: where they were, if they still say the same; else the place nearest it
 * that says them; else null (the words were changed or taken away).
 */
export function anchorNow(text: string, anchor: Anchor): Anchor | null {
  if (text.slice(anchor.start, anchor.end) === anchor.quote) return anchor;
  let best: number | null = null;
  for (let at = text.indexOf(anchor.quote); at >= 0; at = text.indexOf(anchor.quote, at + 1)) {
    if (best === null || Math.abs(at - anchor.start) < Math.abs(best - anchor.start)) best = at;
  }
  return best === null ? null : { start: best, end: best + anchor.quote.length, quote: anchor.quote };
}

/** A stretch of the text, and the threads whose words it is part of (none for words no one commented on). */
export interface Stretch {
  text: string;
  start: number;
  threads: string[];
}

/** The text cut where threads' words begin and end, each stretch with the threads it is part of (they may overlap). */
export function stretchesOf(text: string, anchors: readonly { id: string; anchor: Anchor }[]): Stretch[] {
  const cuts = new Set([0, text.length]);
  for (const one of anchors) {
    cuts.add(Math.max(0, Math.min(text.length, one.anchor.start)));
    cuts.add(Math.max(0, Math.min(text.length, one.anchor.end)));
  }
  const at = [...cuts].sort((a, b) => a - b);
  const out: Stretch[] = [];
  for (let i = 0; i + 1 < at.length; i += 1) {
    const [from, to] = [at[i]!, at[i + 1]!];
    if (to <= from) continue;
    out.push({ text: text.slice(from, to), start: from, threads: anchors.filter((one) => one.anchor.start <= from && one.anchor.end >= to).map((one) => one.id) });
  }
  return out;
}

/** A thread's comments as shown: past three, the first and the last two, the rest folded and counted. */
export function folded(said: readonly Said[], open = false): { shown: Said[]; folded: number; after: number } {
  if (open || said.length <= 3) return { shown: [...said], folded: 0, after: said.length };
  return { shown: [said[0]!, ...said.slice(-2)], folded: said.length - 3, after: 1 };
}

/** What folded replies say: "Show 1 more reply", "Show 4 more replies". */
export function foldSaid(n: number): string {
  return `Show ${n} more ${n === 1 ? 'reply' : 'replies'}`;
}

/** A comment's words cut at `@` names: those of people the page knows are mentions; any other `@` word is words. */
export function mentionsIn(text: string, people: readonly string[]): ({ text: string } | { mention: string })[] {
  const known = new Map(people.map((one) => [one.toLowerCase(), one]));
  const out: ({ text: string } | { mention: string })[] = [];
  let last = 0;
  for (const found of text.matchAll(/(^|[\s(])@([\p{L}\p{N}][\p{L}\p{N}._-]*)/gu)) {
    const name = known.get(found[2]!.toLowerCase());
    if (!name) continue;
    const at = found.index! + found[1]!.length;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ mention: name });
    last = at + 1 + found[2]!.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** The `@` names in a comment that are no one the page knows: for a source to refuse with a sentence. */
export function strangersIn(text: string, people: readonly string[]): string[] {
  const known = new Set(people.map((one) => one.toLowerCase()));
  return [...text.matchAll(/(^|[\s(])@([\p{L}\p{N}][\p{L}\p{N}._-]*)/gu)].map((one) => one[2]!).filter((one) => !known.has(one.toLowerCase()));
}

/**
 * Where each thread stands in a margin beside the text: as near its words (`y`) as it can be, none covering another
 * (`gap` between); the one chosen exactly at its words, those above it pushed up and those below pushed down; none
 * above the margin's top (`least`), every thread moved down together where they would be.
 */
export function marginTops(threads: readonly { id: string; y: number; height: number }[], chosen: string | null = null, gap = 8, least = 0): Map<string, number> {
  const tops = placedTops(threads, chosen, gap, least);
  // Pushed above the margin's top: each from the top down instead, the one chosen as near its words as that lets it.
  return Math.min(Infinity, ...tops.values()) < least ? placedTops(threads, null, gap, least) : tops;
}

function placedTops(threads: readonly { id: string; y: number; height: number }[], chosen: string | null, gap: number, least: number): Map<string, number> {
  const order = [...threads].sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  const tops = new Map<string, number>();
  const pin = order.findIndex((one) => one.id === chosen);
  if (pin < 0) {
    let floor = least;
    for (const one of order) {
      const top = Math.max(one.y, floor);
      tops.set(one.id, top);
      floor = top + one.height + gap;
    }
    return tops;
  }
  const at = order[pin]!;
  tops.set(at.id, at.y);
  let floor = at.y + at.height + gap;
  for (const one of order.slice(pin + 1)) {
    const top = Math.max(one.y, floor);
    tops.set(one.id, top);
    floor = top + one.height + gap;
  }
  let ceiling = at.y - gap;
  for (const one of order.slice(0, pin).reverse()) {
    const top = Math.min(one.y, ceiling - one.height);
    tops.set(one.id, top);
    ceiling = top - gap;
  }
  return tops;
}
