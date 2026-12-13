import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLineAt, fitNext, navOf, placeOf, SLIDE_DRIFT, SLIDE_EASE, SLIDE_MS, slideKey, slideKeyOf, slideLook, stageHears } from '../src/core/stage.ts';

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

test('a slide over its stage is fitted a step at a time, a step smaller and then cut short, and never further', () => {
  assert.equal(fitNext(0, false), 0);
  assert.equal(fitNext(0, true), 1);
  assert.equal(fitNext(1, true), 2);
  assert.equal(fitNext(2, true), 2, 'past the last level it scrolls in the stage');
  assert.equal(fitNext(1, false), 1, 'a level that fits is kept');
});

test('the ‹ and › go one slide along, and at an end there is none to go to', () => {
  assert.deepEqual(navOf(0, 3), { before: null, after: 1 });
  assert.deepEqual(navOf(1, 3), { before: 0, after: 2 });
  assert.deepEqual(navOf(2, 3), { before: 1, after: null });
  assert.deepEqual(navOf(0, 1), { before: null, after: null });
});

test('a first line measured from an element above is its gap under that element, or the share of the window, the lower', () => {
  assert.equal(firstLineAt({ stageTop: 100, windowHeight: 800, fromBottom: 60, gap: 64 }), 24, 'a gap under a header above the stage');
  assert.equal(firstLineAt({ stageTop: 100, windowHeight: 800, fromBottom: 60, gap: 64, share: 30 }), 140, 'the share of the window, lower');
  assert.equal(firstLineAt({ stageTop: 100, windowHeight: 800, gap: 20 }), 20, 'with nothing above, the gap from the stage');
  assert.equal(firstLineAt({ stageTop: 300, windowHeight: 800, share: 10 }), 0, 'never above the stage');
  assert.equal(firstLineAt({ stageTop: 0, windowHeight: 777, share: 16 }), 124, 'whole pixels');
});

test('a stage answers ← and → only where nothing inside it answered them, and never while typing', () => {
  assert.equal(stageHears({ defaultPrevented: false, inBox: false }), true);
  assert.equal(stageHears({ defaultPrevented: true, inBox: false }), false, 'a grid in a slide that moved along its own cells');
  assert.equal(stageHears({ defaultPrevented: false, inBox: true }), false);
});
