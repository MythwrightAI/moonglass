import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLIDE_EASE, GLIDE_MS, glideLeft, glides, glideTo } from '../src/core/glide.ts';

test("the mark stands for a segment from the row's padding edge, as wide and tall as the segment", () => {
  const row = { left: 100, top: 50, width: 300, height: 30, clientLeft: 1, clientTop: 1, scrollLeft: 0 };
  assert.deepEqual(glideTo({ left: 180, top: 53, width: 70, height: 24 }, row), { left: 79, top: 2, width: 70, height: 24 });
});

test('a row scrolled sideways keeps the mark under its segment', () => {
  const row = { left: 0, top: 0, width: 200, height: 30, clientLeft: 0, clientTop: 0, scrollLeft: 40 };
  assert.equal(glideTo({ left: 60, top: 0, width: 50, height: 30 }, row).left, 100);
});

test('it glides only from where it was shown, to another segment, with motion allowed; else it is put at once', () => {
  assert.equal(glides({ shown: true, other: true, still: false }), true);
  assert.equal(glides({ shown: false, other: true, still: false }), false, 'first paint');
  assert.equal(glides({ shown: true, other: false, still: false }), false, 'the same segment resized');
  assert.equal(glides({ shown: true, other: true, still: true }), false, 'calm motion');
  assert.equal(GLIDE_MS, 280);
  assert.match(GLIDE_EASE, /cubic-bezier\(0\.65, 0, 0\.35, 1\)/);
});

test('a glide under way goes on when its segment changes size mid-move, for what was left of it', () => {
  // Half way along, the chosen segment grows (a mark leaving it): the same segment, but the mark is moving.
  assert.equal(glides({ shown: true, other: false, still: false, moving: true }), true);
  assert.equal(glides({ shown: true, other: false, still: true, moving: true }), false, 'calm motion still puts it at once');
  assert.equal(glideLeft(GLIDE_MS / 2), GLIDE_MS / 2);
  assert.equal(glideLeft(GLIDE_MS - 10), GLIDE_MS / 3, 'never less than a third of a glide');
});
