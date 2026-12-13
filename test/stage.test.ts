import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOf, SLIDE_DRIFT, SLIDE_EASE, SLIDE_MS, slideKey, slideKeyOf, slideLook } from '../src/core/stage.ts';

test('only the slide at the stage is shown; those before drift left, those after drift right', () => {
  assert.deepEqual(slideLook(2, 2), { opacity: 1, x: 0 });
  assert.deepEqual(slideLook(1, 2), { opacity: 0, x: -SLIDE_DRIFT });
  assert.deepEqual(slideLook(3, 2), { opacity: 0, x: SLIDE_DRIFT });
  assert.equal(placeOf(0, 2), 'before');
});

test('a far jump is one move: the slides between stay hidden and drift no further than one', () => {
  // From 0 to 4: 1, 2 and 3 were "after" and are now "before", hidden throughout; only 0 and 4 are ever shown.
  for (const between of [1, 2, 3]) {
    assert.equal(slideLook(between, 0).opacity, 0);
    assert.equal(slideLook(between, 4).opacity, 0);
  }
  assert.equal(Math.abs(slideLook(0, 4).x), SLIDE_DRIFT);
});

test('← → go one along without going round, Home and End to the ends, and a key that goes nowhere is none', () => {
  assert.equal(slideKey('ArrowRight', 1, 4), 2);
  assert.equal(slideKey('ArrowLeft', 0, 4), null);
  assert.equal(slideKey('ArrowRight', 3, 4), null);
  assert.equal(slideKey('End', 0, 4), 3);
  assert.equal(slideKey('Home', 2, 4), 0);
  assert.equal(slideKey('x', 2, 4), null);
});

test('the slow motion is 560 ms, eased in and out', () => {
  assert.equal(SLIDE_MS, 560);
  assert.equal(SLIDE_EASE, 'cubic-bezier(0.65, 0, 0.35, 1)');
});

test("a slide is kept by its own key, so one inserted before it leaves its state where it was; its place where it has none", () => {
  assert.equal(slideKeyOf('q-7', 3), 'q-7');
  assert.equal(slideKeyOf(12, 0), 12);
  assert.equal(slideKeyOf(null, 2), 'at-2');
  assert.equal(slideKeyOf(undefined, 2), 'at-2');
});
