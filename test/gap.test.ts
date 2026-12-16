// A bubble or a petal caught between two places, in a gap narrower than itself (moonglass-173): there is no way out of it, and
// it stood over the words for as long as it lived. It fades where it is, without a jump; one with the room for it stays.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BubbleField, FADE_SECONDS } from '../src/core/bubbles.ts';
import { EVICT, evictStep, stuck } from '../src/core/evict.ts';
import type { Escape } from '../src/core/evict.ts';
import { PetalField } from '../src/core/flowers.ts';

const PACE = { speed: 1, breaks: true, count: 1 };
/** A question over an answer, as wide as a page's column, `gap` px between them. */
const between = (gap: number) => [{ x: 420, y: 331, width: 1080, height: 132 }, { x: 600, y: 463 + gap, width: 720, height: 75 }];

test('a bubble in a gap narrower than itself fades within a moment, and does not stand over the words', () => {
  for (const gap of [60, 107, 150, 200]) {
    const keep = between(gap);
    const field = new BubbleField({ keepClear: () => keep, density: 0.01, passEvery: 0, pops: 0 });
    field.resize(1920, 1080);
    field.step(1 / 60, PACE);
    const id = field.place(960, 463 + gap / 2 - 5, 71);
    let was = field.bubbles.find((one) => one.id === id)!;
    let gone = 0;
    for (let at = 1 / 60; !gone && at < 10; at += 1 / 60) {
      const before = { x: was.x, y: was.y };
      field.step(1 / 60, PACE);
      const now = field.bubbles.find((one) => one.id === id);
      if (!now) gone = at;
      else {
        assert.ok(Math.hypot(now.x - before.x, now.y - before.y) < 6, `${gap}: no jump`);
        was = now;
      }
    }
    assert.ok(gone > FADE_SECONDS && gone < EVICT.patience + FADE_SECONDS + 1, `a gap of ${gap}: gone after ${gone.toFixed(1)} s`);
  }
});

test('one with the room for it in a gap stays there', () => {
  const keep = between(260);
  const field = new BubbleField({ keepClear: () => keep, density: 0.01, passEvery: 0, pops: 0 });
  field.resize(1920, 1080);
  field.step(1 / 60, PACE);
  const id = field.place(960, 588, 71);
  for (let frame = 0; frame < 600; frame += 1) field.step(1 / 60, PACE);
  assert.equal(field.bubbles.find((one) => one.id === id)?.state, 'live');
});

test('content that closes round a bubble lets it go as well, however slowly the frames come', () => {
  for (const dt of [1 / 60, 0.1]) {
    let keep = between(400);
    const field = new BubbleField({ keepClear: () => keep, density: 0.01, passEvery: 0, pops: 0 });
    field.resize(1920, 1080);
    field.step(dt, PACE);
    const id = field.place(960, 600, 71);
    for (let at = 0; at < 1; at += dt) field.step(dt, PACE);
    keep = between(120);
    field.clearChanged();
    for (let at = 0; at < 4; at += dt) field.step(dt, PACE);
    assert.equal(field.bubbles.find((one) => one.id === id), undefined);
    assert.equal(field.clearInside(), false, 'and a layer at rest has nothing left to draw for');
  }
});

test('a petal near the page is let go the same way', () => {
  const keep = between(40);
  const field = new PetalField({ keepClear: () => keep, density: 0.01 });
  field.resize(1920, 1080);
  const pace = { ...PACE, lively: true };
  field.step(1 / 60, pace);
  const id = field.place(960, 483, 30);
  for (let frame = 0; frame < 60 * 5; frame += 1) {
    field.step(1 / 60, pace);
    const one = field.petals.find((each) => each.id === id);
    if (!one) return;
  }
  assert.fail('it is still there after five seconds');
});

test('one on its way out of wide content is never taken for stuck, however far it has to go', () => {
  const place = { x: 0, y: 0, width: 4000, height: 900 };
  let [y, escape] = [460, null as Escape | null];
  for (let frame = 0; frame < 60 * 8; frame += 1) {
    const moved = evictStep(2000, y, 90, [place], escape, 1 / 60);
    [y, escape] = [moved.y, moved.escape];
    assert.equal(stuck(escape), false);
  }
  assert.ok(y >= 990 - EVICT.tolerance);
});
