import assert from 'node:assert/strict';
import { test } from 'node:test';
import { marksWords } from '../src/core/ownwords.ts';

const press = (key: string, held: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}, code?: string) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...held,
  ...(code ? { code } : {}),
});

test('Ctrl+A marks words, and Cmd+A does on a Mac', () => {
  assert.equal(marksWords(press('a', { ctrlKey: true }), false), true);
  assert.equal(marksWords(press('a', { metaKey: true }), true), true);
  assert.equal(marksWords(press('A', { ctrlKey: true }), false), true, 'with Caps Lock on');
});

test('the other machine’s key marks nothing: Ctrl+A on a Mac goes to the start of a line, and Meta+A elsewhere is the system’s', () => {
  assert.equal(marksWords(press('a', { ctrlKey: true }), true), false);
  assert.equal(marksWords(press('a', { metaKey: true }), false), false);
  assert.equal(marksWords(press('a', { ctrlKey: true, metaKey: true }), false), false);
});

test('a press with Shift or Alt, with no key held, or of another letter marks nothing', () => {
  assert.equal(marksWords(press('a', { ctrlKey: true, shiftKey: true }), false), false);
  assert.equal(marksWords(press('a', { ctrlKey: true, altKey: true }), false), false);
  assert.equal(marksWords(press('a'), false), false);
  assert.equal(marksWords(press('c', { ctrlKey: true }), false), false);
});

test('the key where A is counts on a keyboard of another script, and not where that key types another Latin letter', () => {
  assert.equal(marksWords(press('ф', { ctrlKey: true }, 'KeyA'), false), true);
  assert.equal(marksWords(press('q', { ctrlKey: true }, 'KeyA'), false), false, 'a French keyboard has Q there');
});
