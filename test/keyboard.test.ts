import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mayFocusLater } from '../src/core/keyboard.ts';

const body = { name: 'body' };
const field = { name: 'the palette field' };
const card = { name: 'a card' };

test('a focus asked for a frame ago is given where the keyboard still is where it was asked', () => {
  assert.equal(mayFocusLater(body, body, body, false), true);
  assert.equal(mayFocusLater(card, card, body, false), true);
});

test('a focus asked for a frame ago is given where what held the keyboard has left the page', () => {
  assert.equal(mayFocusLater(field, body, body, false), true);
  assert.equal(mayFocusLater(field, null, body, false), true);
});

test('a focus asked for a frame ago never takes the keyboard from a box opened since', () => {
  assert.equal(mayFocusLater(body, field, body, false), false);
  assert.equal(mayFocusLater(card, field, body, false), false);
});

test('a focus asked for a frame ago never takes the keyboard out of a modal open now', () => {
  assert.equal(mayFocusLater(body, body, body, true), false);
  assert.equal(mayFocusLater(field, field, body, true), false);
});
