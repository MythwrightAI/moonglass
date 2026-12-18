// Room under some rows (gap 54): the app's own rows under a band's heading, the list still laid out by arithmetic.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstWhole, followedTall, scrollFor, scrollIn, spaced, windowIn, windowOf } from '../src/core/windowed.ts';

test('rows with no room stand where rows of one height stand', () => {
  const space = spaced(28, 100);
  assert.equal(space.top(10), 280);
  assert.equal(space.tall(10), 28);
  assert.equal(space.at(281), 10);
  assert.equal(space.height, 2800);
  assert.deepEqual(windowIn(space, 560, 280, 28, 100), windowOf(560, 280, 28, 100));
});

test('room under a row moves every row after it down, and none before it', () => {
  const space = spaced(36, 20, [
    { at: 5, px: 40 },
    { at: 0, px: 60 },
  ]);
  assert.equal(space.top(0), 0);
  assert.equal(space.tall(0), 96);
  assert.equal(space.top(1), 96);
  assert.equal(space.top(5), 5 * 36 + 60);
  assert.equal(space.top(6), 6 * 36 + 100);
  assert.equal(space.tall(6), 36);
  assert.equal(space.height, 20 * 36 + 100);
});

test('the row at a point is found among rows with room', () => {
  const space = spaced(36, 20, [{ at: 0, px: 60 }]);
  assert.equal(space.at(0), 0);
  assert.equal(space.at(95), 0);
  assert.equal(space.at(96), 1);
  assert.equal(space.at(5000), 19);
  assert.equal(space.at(-4), 0);
  assert.equal(spaced(36, 0).at(10), 0);
});

test('a row may be made shorter than the rest, but never of no height', () => {
  const space = spaced(100, 10, [
    { at: 2, px: -64 },
    { at: 5, px: -100 },
  ]);
  assert.equal(space.tall(2), 36);
  assert.equal(space.top(3), 236);
  assert.equal(space.at(236), 3);
  assert.equal(space.at(235), 2);
  assert.equal(space.tall(5), 100);
  assert.equal(space.height, 936);
});

test('room beyond the rows or of no height is left out', () => {
  const space = spaced(10, 5, [
    { at: 9, px: 40 },
    { at: 2, px: 0 },
  ]);
  assert.equal(space.height, 50);
});

test('the window drawn holds the rows in sight with their room', () => {
  const space = spaced(30, 1000, [
    { at: 0, px: 300 },
    { at: 500, px: 300 },
  ]);
  const at = windowIn(space, 0, 200, 30, 1000, 2);
  assert.equal(at.first, 0);
  assert.equal(at.last, 3);
  const far = windowIn(space, space.top(600), 300, 30, 1000, 2);
  assert.equal(far.first, 598);
  assert.equal(far.last, 613);
  assert.equal(far.top, space.top(598));
  assert.equal(far.height, 30_600);
});

test('a row is scrolled into sight with the room under it', () => {
  const space = spaced(30, 100, [{ at: 4, px: 90 }]);
  assert.equal(scrollIn(space, 4, 0, 200), 120 + 120 - 200);
  assert.equal(scrollIn(space, 2, 0, 200), null);
  assert.equal(scrollIn(space, 1, 100, 200), 30);
  // A row taller than the list is shown from its top.
  assert.equal(scrollIn(space, 4, 0, 60), 120);
  assert.equal(scrollIn(spaced(28, 100), 10, 0, 280), scrollFor(10, 0, 280, 28));
});

test('a list at its end follows as it grows, by its height', () => {
  assert.equal(followedTall(720, 280, 28, 1000, 1100), 820);
  assert.equal(followedTall(0, 280, 28, 1000, 1100), null);
  assert.equal(followedTall(720, 280, 28, 1000, 1000), null);
});

test('the keyboard comes to a table at the first row whole in sight, and to none where there are none', () => {
  const space = spaced(28, 100);
  assert.equal(firstWhole(space, 0, 100), 0);
  assert.equal(firstWhole(space, 280, 100), 10);
  assert.equal(firstWhole(space, 290, 100), 11, 'the tenth is cut off at its top');
  assert.equal(firstWhole(space, 99 * 28 + 5, 100), 99, 'the last where there is none under it');
  assert.equal(firstWhole(spaced(28, 0), 0, 0), null);
});
