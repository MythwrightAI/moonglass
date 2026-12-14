import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerOf, chainTo, drawnOrder, foldedAtFirst, moreReplies, REPLY_DEPTH, repliesSaid, repliesUnder, replyTree } from '../src/core/replies.ts';
import type { Reply, ReplyNode } from '../src/core/replies.ts';

const said = (seq: number, parent: number | null, extra: Partial<Reply> = {}): Reply => ({ seq, parent, who: `P${seq}`, at: seq * 1000, body: `words ${seq}`, ...extra });
const shape = (nodes: readonly ReplyNode[]): unknown => nodes.map((node) => (node.under.length ? [node.reply.seq, shape(node.under)] : node.reply.seq));

test('each reply is drawn under the one it answers, oldest first at each level, whatever order they came in', () => {
  const top = replyTree([said(5, 1), said(2, 1), said(1, null), said(3, 2), said(4, null)]);
  assert.deepEqual(shape(top), [[1, [[2, [3]], 5]], 4]);
  assert.deepEqual(top[0]!.under[0]!.under[0]!.depth, 3);
});

test('a reply whose parent is missing, itself or said after it is the page’s own; each is drawn once', () => {
  const top = replyTree([said(1, 9), said(2, 2), said(3, 4), said(4, null), said(4, null)]);
  assert.deepEqual(shape(top), [1, 2, 3, 4]);
  assert.ok(top.every((node) => node.depth === 1));
});

test('no reply is drawn deeper than eight: one answering a reply that deep is drawn beside it', () => {
  const chain = Array.from({ length: 10 }, (_, at) => said(at + 1, at === 0 ? null : at));
  const order = drawnOrder(replyTree(chain), new Set());
  assert.deepEqual(order.map((node) => node.depth), [1, 2, 3, 4, 5, 6, 7, 8, 8, 8]);
  assert.equal(Math.max(...order.map((node) => node.depth)), REPLY_DEPTH);
  assert.deepEqual(replyTree(chain, 3).length, 1);
});

test('a chain longer than five starts folded past its third reply, saying how many are under the fold', () => {
  const chain = Array.from({ length: 7 }, (_, at) => said(at + 1, at === 0 ? null : at));
  const top = replyTree(chain);
  const folded = foldedAtFirst(top);
  assert.deepEqual([...folded], [3]);
  const third = top[0]!.under[0]!.under[0]!;
  assert.equal(repliesUnder(third), 4);
  assert.equal(moreReplies(4), '4 more replies');
  assert.equal(moreReplies(1), '1 more reply');
  assert.deepEqual(drawnOrder(top, folded).map((node) => node.reply.seq), [1, 2, 3]);
  // A chain of five is read whole.
  assert.equal(foldedAtFirst(replyTree(chain.slice(0, 5))).size, 0);
});

test('a fold never hides the reply that answered the page, nor the one the page was opened at', () => {
  const chain = Array.from({ length: 7 }, (_, at) => said(at + 1, at === 0 ? null : at));
  const top = replyTree(chain);
  assert.equal(foldedAtFirst(top, [6]).size, 0);
  assert.equal(foldedAtFirst(top, [2]).size, 1);
});

test('the chain a reply is in runs from the page’s own reply down to it', () => {
  const replies = [said(1, null), said(2, 1), said(3, 2), said(4, 1)];
  assert.deepEqual(chainTo(replies, 3), [1, 2, 3]);
  assert.deepEqual(chainTo(replies, 4), [1, 4]);
  assert.deepEqual(chainTo(replies, 9), []);
});

test('the answer is a reply listed and not taken away; the count leaves out those taken away', () => {
  const replies = [said(1, null), said(2, 1, { deleted: true }), said(3, 1)];
  assert.equal(answerOf(replies, 3)?.seq, 3);
  assert.equal(answerOf(replies, 2), null);
  assert.equal(answerOf(replies, null), null);
  assert.equal(repliesSaid(replies), '2 replies');
  assert.equal(repliesSaid(replies.slice(0, 1)), '1 reply');
});
