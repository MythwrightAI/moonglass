import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commentDrafts, keptBegun, keptOpen, keptReply, openAgain, wordsBack } from '../src/core/comments.ts';

const anchor = { start: 0, end: 4, quote: 'Kale' };
const other = { start: 9, end: 13, quote: 'gate' };

test('a store in memory begins with nothing kept and gives back what it was given', () => {
  const drafts = commentDrafts();
  assert.deepEqual(drafts.get(), { replies: {} });
  drafts.set(keptReply(drafts.get(), 'n1', 'Half a'));
  assert.deepEqual(drafts.get().replies, { n1: 'Half a' });
  assert.deepEqual(commentDrafts().get(), { replies: {} }, 'each store is its own');
});

test('a thread’s words are kept by its id, and let go once its box is empty', () => {
  const two = keptReply(keptReply({ replies: {} }, 'n1', 'one'), 'n2', 'two');
  assert.deepEqual(two.replies, { n1: 'one', n2: 'two' });
  assert.deepEqual(keptReply(two, 'n1', '').replies, { n2: 'two' });
  assert.deepEqual(keptReply(two, 'n1', ' \n').replies, { n2: 'two' });
});

test('a new comment is kept as its words and where it is, only while it has words', () => {
  const begun = keptBegun({ replies: {} }, anchor, 'Too near');
  assert.deepEqual(begun.begun, { words: 'Too near', anchor });
  assert.equal(keptBegun(begun, anchor, '').begun, undefined);
});

test('the thread that was open is open again only where words were left in its box', () => {
  const kept = keptReply({ replies: {} }, 'n1', 'Half');
  assert.equal(openAgain(keptOpen(kept, 'n1')), 'n1');
  assert.equal(openAgain(keptOpen(kept, 'n2')), null);
  assert.equal(openAgain(keptOpen(keptOpen(kept, 'n1'), null)), null);
});

test('words refused after their box was gone come back before what was typed since', () => {
  assert.deepEqual(wordsBack({ replies: {} }, 'n1', anchor, 'Sent').replies, { n1: 'Sent' });
  assert.deepEqual(wordsBack({ replies: { n1: 'since' } }, 'n1', anchor, 'Sent').replies, { n1: 'Sent\nsince' });
  assert.deepEqual(wordsBack({ replies: {} }, null, anchor, 'Sent').begun, { words: 'Sent', anchor });
  assert.deepEqual(wordsBack(keptBegun({ replies: {} }, other, 'since'), null, anchor, 'Sent').begun, { words: 'Sent\nsince', anchor: other });
});
