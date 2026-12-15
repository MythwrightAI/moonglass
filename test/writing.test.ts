import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atCaret, BLOCK_OFFERS, blocksMatching, handleFit, overWords, slashAsked } from '../src/core/writing.ts';

test('typed words find blocks by the start of their name first, then by a word they are known by', () => {
  assert.equal(blocksMatching('').length, BLOCK_OFFERS.length);
  assert.deepEqual(blocksMatching('he').map((one) => one.id), ['h1', 'h2', 'h3']);
  assert.deepEqual(blocksMatching('ti').map((one) => one.id), ['h1', 'todo']);
  assert.deepEqual(blocksMatching('to').map((one) => one.id), ['todo']);
  assert.deepEqual(blocksMatching('line').map((one) => one.id), ['divider']);
  assert.deepEqual(blocksMatching('zzz'), []);
});

test('a line asks for the menu where all before the caret is a slash and a few words', () => {
  assert.equal(slashAsked('/'), '');
  assert.equal(slashAsked('/head'), 'head');
  assert.equal(slashAsked('/to do'), 'to do');
  assert.equal(slashAsked('a /head'), null);
  assert.equal(slashAsked('/' + 'x'.repeat(21)), null);
  assert.equal(slashAsked('/h!'), null);
});

test('a menu at the caret stands under the line, over it where only that fits, else on the roomier side held to it', () => {
  const room = { width: 1000, height: 800 };
  assert.deepEqual(atCaret({ left: 100, top: 100, bottom: 120 }, { width: 264, height: 300 }, room), { left: 100, top: 126, most: null });
  assert.deepEqual(atCaret({ left: 100, top: 600, bottom: 620 }, { width: 264, height: 300 }, room), { left: 100, top: 294, most: null });
  assert.deepEqual(atCaret({ left: 900, top: 100, bottom: 120 }, { width: 264, height: 300 }, room).left, 728);
  const squeezed = atCaret({ left: 10, top: 300, bottom: 320 }, { width: 264, height: 700 }, room);
  assert.deepEqual(squeezed, { left: 10, top: 326, most: 466 });
});

test('the bar over chosen words stands over their first line, or under their last where the top is too near', () => {
  const room = { width: 1000, height: 800, top: 40 };
  assert.deepEqual(overWords({ left: 200, top: 300, bottom: 340 }, { width: 400, height: 34 }, room), { left: 200, top: 260 });
  assert.deepEqual(overWords({ left: 200, top: 60, bottom: 100 }, { width: 400, height: 34 }, room), { left: 200, top: 106 });
  assert.equal(overWords({ left: 900, top: 300, bottom: 340 }, { width: 400, height: 34 }, room).left, 592);
});

test('the block a point is at: the one it is in, the nearer across a gap, none far above or below', async () => {
  const { blockAtY, dropLineAt, landedIndex, landingAt } = await import('../src/core/writing.ts');
  const spans = [
    { top: 0, bottom: 20 },
    { top: 30, bottom: 70 },
    { top: 80, bottom: 100 },
  ];
  assert.equal(blockAtY(spans, 10), 0);
  assert.equal(blockAtY(spans, 23), 0);
  assert.equal(blockAtY(spans, 28), 1);
  assert.equal(blockAtY(spans, 104), 2);
  assert.equal(blockAtY(spans, 120), null);
  assert.equal(blockAtY([], 10), null);
  assert.equal(landingAt(spans, 5), 0);
  assert.equal(landingAt(spans, 60), 2);
  assert.equal(landingAt(spans, 99), 3);
  assert.equal(dropLineAt(spans, 1), 23.5);
  assert.equal(dropLineAt(spans, 3), 100.5);
  assert.equal(dropLineAt(spans, 0), -3.5);
  assert.equal(landedIndex(0, 3), 2);
  assert.equal(landedIndex(2, 0), 0);
});

test("a block's handle draws the + and the grip, the grip alone, the grip against the words, or nothing, by the room left of the words", () => {
  assert.deepEqual([64, 52, 51, 30, 25, 24, 19, 18, 0].map((room) => handleFit(room)), ['both', 'both', 'grip', 'grip', 'grip', 'none', 'none', 'none', 'none']);
  assert.equal(handleFit(30, 1.25), 'none', 'a taller look needs more room');
  assert.equal(handleFit(20), 'none', 'no grip against the words in a margin of 20 px, as Mythwright draws none');
});
