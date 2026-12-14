import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagTone, TAG_TONES, TONE_NAMES, toneOf, toneStep } from '../src/core/tone.ts';

test('a name comes to the same tone each time, whatever its case, never the quiet one', () => {
  assert.equal(tagTone('coupe'), tagTone('Coupe'));
  assert.equal(tagTone('coupe'), tagTone('coupe'));
  const names = ['coupe', 'estate', 'hatch', 'roadster', 'van', 'bug', 'feature', 'chore', 'docs', 'blocked', 'red', 'gold'];
  for (const one of names) assert.ok(tagTone(one) >= 1 && tagTone(one) < TAG_TONES, one);
  // A few names spread over several tones, not all one.
  assert.ok(new Set(names.map(tagTone)).size >= 4);
});

test("a tone the app gives is kept to the nine, and a name's is worked out", () => {
  assert.equal(toneOf(0), 0);
  assert.equal(toneOf(8), 8);
  assert.equal(toneOf(9), 0);
  assert.equal(toneOf(2.5), 0);
  assert.equal(toneOf('van'), tagTone('van'));
});

test('the keys go along a choice of tones and round its ends', () => {
  assert.equal(toneStep(0, 'ArrowRight'), 1);
  assert.equal(toneStep(8, 'ArrowRight'), 0);
  assert.equal(toneStep(0, 'ArrowLeft'), 8);
  assert.equal(toneStep(3, 'ArrowDown', 4), 0);
  assert.equal(toneStep(2, 'ArrowUp', 4), 1);
  assert.equal(toneStep(5, 'Home'), 0);
  assert.equal(toneStep(5, 'End'), 8);
  assert.equal(toneStep(5, 'a'), null);
  assert.equal(toneStep(0, 'ArrowRight', 0), null);
});

test('the tones are named as many as there are, grey first', () => {
  assert.equal(TONE_NAMES.length, TAG_TONES);
  assert.equal(TONE_NAMES[0], 'grey');
});
