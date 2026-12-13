import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLIDE_EASE, GLIDE_MS, glideLeft, glides, glideTo, markBox, snapped } from '../src/core/glide.ts';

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
  assert.equal(GLIDE_MS, 180);
  assert.match(GLIDE_EASE, /cubic-bezier\(0\.2, 0, 0, 1\)/);
});

test('a glide under way goes on when its segment changes size mid-move, for what was left of it', () => {
  // Half way along, the chosen segment grows (a mark leaving it): the same segment, but the mark is moving.
  assert.equal(glides({ shown: true, other: false, still: false, moving: true }), true);
  assert.equal(glides({ shown: true, other: false, still: true, moving: true }), false, 'calm motion still puts it at once');
  assert.equal(glideLeft(GLIDE_MS / 2), GLIDE_MS / 2);
  assert.equal(glideLeft(GLIDE_MS - 10), GLIDE_MS / 3, 'never less than a third of a glide');
});

test('the mark stands on the whole of the chosen one, along its foot, or down its left side, and rests on whole pixels', () => {
  const at = { left: 10, top: 4, width: 80, height: 30 };
  assert.deepEqual(markBox('box', at, { width: 0, height: 0 }), at);
  assert.deepEqual(markBox('x', at, { width: 100, height: 2 }), { left: 10, top: 32, width: 80, height: 2 });
  assert.deepEqual(markBox('y', at, { width: 2, height: 100 }), { left: 10, top: 4, width: 2, height: 30 });
  assert.equal(snapped(10.3, 1), 10);
  assert.equal(snapped(10.3, 1.25), 10.4);
  assert.equal(snapped(10.3, 0), 10);
});

test('a list that runs down reckons the mark from how far it is scrolled', () => {
  const row = { left: 0, top: 100, width: 200, height: 300, clientLeft: 0, clientTop: 0, scrollLeft: 0, scrollTop: 40 };
  assert.deepEqual(glideTo({ left: 0, top: 120, width: 200, height: 32 }, row), { left: 0, top: 60, width: 200, height: 32 });
});

test('a row drawn scaled by an ancestor (a dialog coming in) is measured in its own pixels, so the mark rests in place', () => {
  const row = { left: 100, top: 50, width: 192, height: 96, clientLeft: 0, clientTop: 0, scrollLeft: 0, scrollTop: 0, scale: 0.96 };
  const at = glideTo({ left: 100, top: 74.96, width: 192, height: 24 }, row);
  assert.deepEqual([at.left, Math.round(at.top * 1000) / 1000, at.width, at.height], [0, 26, 200, 25]);
  assert.ok(Math.abs(glideTo({ left: 100, top: 74.96, width: 192, height: 24 }, { ...row, scale: undefined }).top - 24.96) < 1e-9, "unscaled, as drawn");
});
