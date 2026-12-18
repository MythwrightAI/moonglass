// Replies drawn as a tree (gap 106), pure: each reply says which reply it answers (`parent`, the number that one was
// said at), and the tree is drawn from the list as the app hands it, oldest first at each level. No reply is drawn
// deeper than `REPLY_DEPTH`: one answering a reply that deep is drawn beside it. A chain longer than `LONG_CHAIN` starts
// folded past its `FOLDED_PAST`th reply, saying how many are under the fold, never where the fold would hide a reply
// that must be seen (the one that answered the page, the one the page was opened at). Mythwright's page discussion
// (`replies.ts` in its client) is the contract.

import type { SomeoneKind } from './avatar.ts';

/** A reply as the app hands it: the number it was said at, the one it answers, who said it, when and its words. */
export interface Reply {
  seq: number;
  parent: number | null;
  /** Who said it, as their name is shown. */
  who: string;
  /** Their id, for their face's colour and picture; their name where none is given. */
  by?: string;
  /** Their picture, where the app has one. */
  picture?: string;
  /** What they are, told by the ground of their face (moonglass-193); as a person's where not said. */
  faceKind?: SomeoneKind;
  /** When it was said (milliseconds). */
  at: number;
  body: string;
  /** Taken away: its place kept, its words not. */
  deleted?: boolean;
  /**
   * A mark after its time (gap 233, Mythwright's "public" on a comment that may be told outside the factory): its words,
   * and what it means in its tip.
   */
  mark?: { words: string; says?: string };
}

/** A reply in the tree: how deep it is drawn (the page's own replies at 1) and what answers it, oldest first. */
export interface ReplyNode {
  reply: Reply;
  depth: number;
  under: ReplyNode[];
}

/** The deepest a reply is drawn. */
export const REPLY_DEPTH = 8;
/** A chain longer than this starts folded past `FOLDED_PAST` of its replies. */
export const LONG_CHAIN = 5;
export const FOLDED_PAST = 3;

/**
 * The tree of replies: each under the one it answers, oldest first at each level, the page's own at the top. One whose
 * parent is not among them (taken away, not read yet, or said after it) is the page's own; one answering a reply drawn
 * as deep as replies go is drawn beside that one. Each reply is drawn once, whatever order they came in.
 */
export function replyTree(replies: readonly Reply[], depth = REPLY_DEPTH): ReplyNode[] {
  const sorted = [...new Map(replies.map((reply) => [reply.seq, reply])).values()].sort((one, other) => one.seq - other.seq);
  const by = new Map(sorted.map((reply) => [reply.seq, { reply, depth: 0, under: [] as ReplyNode[] }]));
  const top: ReplyNode[] = [];
  // Oldest first, so that a reply's parent, said before it, is placed before it is.
  for (const reply of sorted) {
    const node = by.get(reply.seq)!;
    let parent = reply.parent !== null && reply.parent !== reply.seq ? by.get(reply.parent) : undefined;
    if (parent && parent.reply.seq > reply.seq) parent = undefined;
    // As deep as replies go: beside its parent, under what that answers.
    let at: ReplyNode | undefined = parent;
    while (at && at.depth >= depth) at = at.reply.parent === null ? undefined : by.get(at.reply.parent);
    if (!at) {
      node.depth = 1;
      top.push(node);
      continue;
    }
    node.depth = at.depth + 1;
    at.under.push(node);
  }
  return top;
}

/** The chain `seq` is in, from the page's own reply down to it, by their numbers; empty where it is not listed. */
export function chainTo(replies: readonly Reply[], seq: number): number[] {
  const by = new Map(replies.map((reply) => [reply.seq, reply]));
  const chain: number[] = [];
  let at = by.get(seq);
  while (at && !chain.includes(at.seq)) {
    chain.unshift(at.seq);
    at = at.parent === null ? undefined : by.get(at.parent);
  }
  return chain;
}

const longest = (node: ReplyNode): number => 1 + Math.max(0, ...node.under.map(longest));

/**
 * The replies whose answers start folded: in a chain longer than `LONG_CHAIN`, the reply `FOLDED_PAST` deep, so that a
 * long exchange reads as its first three and how many more there are. Never one whose fold would hide a reply `kept`.
 */
export function foldedAtFirst(top: readonly ReplyNode[], kept: readonly number[] = []): Set<number> {
  const folded = new Set<number>();
  const holds = (node: ReplyNode): boolean => kept.includes(node.reply.seq) || node.under.some(holds);
  const visit = (node: ReplyNode, above: number) => {
    const chain = above + longest(node);
    if (node.depth === FOLDED_PAST && chain > LONG_CHAIN && node.under.length > 0 && !node.under.some(holds)) folded.add(node.reply.seq);
    for (const under of node.under) visit(under, above + 1);
  };
  for (const node of top) visit(node, 0);
  return folded;
}

/** How many replies are under a node, all the way down: what a fold says it holds. */
export function repliesUnder(node: ReplyNode): number {
  return node.under.reduce((sum, under) => sum + 1 + repliesUnder(under), 0);
}

/** What a fold says: `1 more reply`, `4 more replies`. */
export const moreReplies = (count: number): string => (count === 1 ? '1 more reply' : `${count} more replies`);

/** How many replies there are, in words, those taken away not counted: `1 reply`, `6 replies`. */
export function repliesSaid(replies: readonly Reply[]): string {
  const count = replies.filter((reply) => !reply.deleted).length;
  return count === 1 ? '1 reply' : `${count} replies`;
}

/** The reply that answered the page, to draw over the replies; null where it is not listed or was taken away. */
export function answerOf(replies: readonly Reply[], answer: number | null | undefined): Reply | null {
  return answer === null || answer === undefined ? null : (replies.find((reply) => reply.seq === answer && !reply.deleted) ?? null);
}

/**
 * The replies in the order they are drawn, as the keys walk them: each, then what answers it, but not under a fold.
 * `folded` holds the replies whose answers are folded away.
 */
export function drawnOrder(top: readonly ReplyNode[], folded: ReadonlySet<number>): ReplyNode[] {
  const order: ReplyNode[] = [];
  const visit = (node: ReplyNode) => {
    order.push(node);
    if (!folded.has(node.reply.seq)) node.under.forEach(visit);
  };
  top.forEach(visit);
  return order;
}

/**
 * What the app answers a file given to a discussion's box with (moonglass-198): the words to write in for it (Mythwright
 * writes `attachment:<id>`), a sentence that refuses it, or nothing where it writes nothing.
 */
export type FileWritten = { write: string } | string | null | void;

/** What an answer to a file comes to: words to write, a refusal said, or nothing. */
export function fileAnswer(answer: FileWritten): { write: string } | { refused: string } | null {
  if (typeof answer === 'string') return answer.trim() ? { refused: answer } : null;
  return answer && answer.write.trim() ? { write: answer.write } : null;
}

/** A file the app failed on, said in a sentence with its name. */
export function fileFailed(name: string, error: unknown): string {
  const why = (error instanceof Error ? error.message : String(error)).trim().replace(/\.?$/, '');
  return `${name} could not be added: ${why}.`;
}

/** `text` with `words` put where the caret is, a space between them and the words either side; and where the caret is then. */
export function putWords(text: string, caret: number, words: string): { text: string; caret: number } {
  const before = text.slice(0, caret);
  const put = `${before && !/\s$/.test(before) ? ' ' : ''}${words} `;
  return { text: before + put + text.slice(caret).replace(/^ +/, ''), caret: before.length + put.length };
}
