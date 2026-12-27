import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeOf, MOST_TOASTS, TOAST_LONG_MS, TOAST_MS, Toasts } from '../src/core/toast.ts';

function clocked() {
  let now = 0;
  const toasts = new Toasts(() => now);
  return { toasts, at: (ms: number) => ((now = ms), toasts.tick()) };
}

test('a word stays 3.5 s; an error or one with an action 7 s; one may say its own time, or none', () => {
  assert.equal(lifeOf({}), TOAST_MS);
  assert.equal(lifeOf({ kind: 'error' }), TOAST_LONG_MS);
  assert.equal(lifeOf({ action: { label: 'Undo', run: () => {} } }), TOAST_LONG_MS);
  assert.equal(lifeOf({ ms: 0 }), 0);
});

test('a toast leaves when its time has gone, and not before', () => {
  const { toasts, at } = clocked();
  toasts.add('Saved');
  at(3400);
  assert.equal(toasts.list.length, 1);
  at(3600);
  assert.equal(toasts.list.length, 0);
});

test('held while the pointer is on the stack, no time goes by', () => {
  const { toasts, at } = clocked();
  toasts.add('Saved');
  at(1000);
  toasts.hold(true);
  at(9000);
  assert.equal(toasts.list.length, 1, 'held');
  assert.equal(toasts.nextIn(), null);
  toasts.hold(false);
  at(10000);
  assert.equal(toasts.list.length, 1, 'a second more of its time');
  at(11600);
  assert.equal(toasts.list.length, 0);
});

test('its action runs once and the toast goes; at most four at once, the oldest leaving', () => {
  const { toasts } = clocked();
  let undone = 0;
  const id = toasts.add('Removed', { action: { label: 'Undo', run: () => (undone += 1) } });
  assert.equal(toasts.act(id), true);
  assert.equal(undone, 1);
  assert.equal(toasts.act(id), false);
  for (let i = 0; i < 6; i += 1) toasts.add(`n${i}`);
  assert.equal(toasts.list.length, MOST_TOASTS);
  assert.equal(toasts.list[0]!.text, 'n2');
});

test('the page waits for its server with a word, and stops waiting', () => {
  const { toasts } = clocked();
  let told = 0;
  toasts.listen(() => (told += 1));
  toasts.wait('Waiting for the server…');
  assert.equal(toasts.waiting, 'Waiting for the server…');
  toasts.wait('Waiting for the server…');
  toasts.wait(null);
  assert.equal(toasts.waiting, null);
  assert.equal(told, 2);
});

test('a toast keeps the full name beside its short text', () => {
  const toasts = new Toasts();
  toasts.add('Line…', { tip: 'Line four' });
  assert.equal(toasts.list[0]!.tip, 'Line four');
  assert.equal(toasts.list[0]!.text, 'Line…');
});
