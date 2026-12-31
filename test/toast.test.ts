import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeOf, MOST_TOASTS, TOAST_LONG_MS, TOAST_MS, TOAST_WORD_MS, Toasts } from '../src/core/toast.ts';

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

/** A notice of so many words, with the marks a sentence has. */
const wordy = (many: number) => `${Array.from({ length: many }, (_, i) => (i % 4 ? 'word' : 'word,')).join(' ')}.`;

test('a notice stays a third of a second for each word, and never less than the least of its kind (moonglass-442)', () => {
  assert.equal(TOAST_WORD_MS, 1000 / 3);
  assert.equal(lifeOf({}, 'Saved'), 3500);
  assert.equal(lifeOf({}, wordy(10)), 3500);
  assert.equal(lifeOf({}, wordy(11)), 3667);
  assert.equal(lifeOf({}, wordy(18)), 6000);
  assert.equal(lifeOf({ kind: 'done' }, wordy(18)), 6000);
  for (const ask of [{ kind: 'error' as const }, { action: { label: 'Undo', run: () => {} } }]) {
    assert.equal(lifeOf(ask, wordy(3)), 7000);
    assert.equal(lifeOf(ask, wordy(21)), 7000);
    assert.equal(lifeOf(ask, wordy(22)), 7333);
  }
});

test('a time of the app’s own wins over the words, shorter, longer or none', () => {
  assert.equal(lifeOf({ ms: 1200 }, wordy(18)), 1200);
  assert.equal(lifeOf({ ms: 20000 }, wordy(18)), 20000);
  assert.equal(lifeOf({ ms: 0 }, wordy(18)), 0);
  assert.equal(lifeOf({ ms: 1200, kind: 'error' }, wordy(40)), 1200);
});

test('without its words a notice has the least of its kind, and neither its tip nor its button is counted', () => {
  assert.equal(lifeOf({ tip: wordy(40) }), 3500);
  const toasts = new Toasts(() => 0);
  toasts.add('Line…', { tip: wordy(40) });
  toasts.add('Removed', { action: { label: wordy(40), run: () => {} } });
  toasts.add(wordy(18));
  assert.deepEqual(toasts.list.map((one) => one.life), [3500, 7000, 6000]);
});

test('the words of a sentence written without spaces are counted, and marks alone are none', () => {
  const life = lifeOf({}, '注文は保存されましたが、倉庫の在庫がまだ更新されていないため、しばらくしてからもう一度確認してください。');
  assert.ok(life > 4000 && life < 15000, `${life} ms`);
  assert.equal(lifeOf({}, '— · … '.repeat(20)), 3500);
});

test('where the browser cannot tell words apart, they are counted by the spaces', async () => {
  const intl = Intl as { Segmenter?: typeof Intl.Segmenter };
  const had = intl.Segmenter;
  // A copy of the file of its own, since the segmenter is made once.
  const copy = '../src/core/toast.ts?without';
  try {
    delete intl.Segmenter;
    const without = (await import(copy)) as typeof import('../src/core/toast.ts');
    assert.equal(without.lifeOf({}, `  ${wordy(18)}\n`), 6000);
    assert.equal(without.lifeOf({}, ''), 3500);
  } finally {
    intl.Segmenter = had;
  }
});

test('a long notice held in the middle of its time has the rest of it afterwards', () => {
  const { toasts, at } = clocked();
  toasts.add(wordy(18));
  at(3000);
  toasts.hold(true);
  at(20000);
  toasts.hold(false);
  assert.equal(toasts.nextIn(), 3000);
  at(22900);
  assert.equal(toasts.list.length, 1);
  at(23100);
  assert.equal(toasts.list.length, 0);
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
