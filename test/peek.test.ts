import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canPeekStep, PEEK_MOST, peekOpen, Peeks, peekShown, peekStep, peekWithout } from '../src/core/peek.ts';

test('a peek opens on one thing, and a thing opened in it is a step of its trail', () => {
  const one = peekOpen(null, '/dealers/lyon');
  assert.deepEqual(one, { trail: ['/dealers/lyon'], at: 0 });
  const two = peekOpen(one, '/dealers/lyon/orders/A1');
  assert.deepEqual(two, { trail: ['/dealers/lyon', '/dealers/lyon/orders/A1'], at: 1 });
  assert.equal(peekOpen(two, '/dealers/lyon/orders/A1'), two, 'the thing shown again changes nothing');
  assert.equal(peekShown(two), '/dealers/lyon/orders/A1');
  assert.equal(peekShown(null), null);
});

test('back and on go along the trail, and a thing opened after going back lets go of what was ahead', () => {
  const walked = peekOpen(peekOpen(peekOpen(null, '/a'), '/b'), '/c');
  const back = peekStep(peekStep(walked, -1), -1);
  assert.equal(peekShown(back), '/a');
  assert.equal(canPeekStep(back, -1), false);
  assert.equal(peekStep(back, -1), back, 'no step before the first');
  assert.equal(peekShown(peekStep(back, 1)), '/b');
  assert.deepEqual(peekOpen(back, '/d'), { trail: ['/a', '/d'], at: 1 });
  assert.equal(canPeekStep(null, 1), false);
});

test('a trail keeps its last steps, the oldest let go', () => {
  let peek = null;
  for (let i = 0; i < PEEK_MOST + 5; i += 1) peek = peekOpen(peek, `/${i}`);
  assert.equal(peek!.trail.length, PEEK_MOST);
  assert.equal(peek!.trail[0], '/5');
  assert.equal(peekShown(peek), `/${PEEK_MOST + 4}`);
});

test('a thing taken away is let go of the trail, the peek walked back to the nearest left, or shut', () => {
  const peek = { trail: ['/a', '/b', '/c'], at: 2 };
  assert.deepEqual(peekWithout(peek, (one) => one === '/c'), { trail: ['/a', '/b'], at: 1 });
  assert.deepEqual(peekWithout({ ...peek, at: 1 }, (one) => one === '/a'), { trail: ['/b', '/c'], at: 0 });
  assert.equal(peekWithout(peek, () => true), null);
});

test('each tab keeps a peek of its own, and whoever listens is told the tab that changed', () => {
  const peeks = new Peeks();
  const heard: string[] = [];
  peeks.listen((tab) => heard.push(tab));
  peeks.open('dealers', '/dealers/lyon');
  peeks.open('orders', '/orders/A1');
  peeks.open('dealers', '/dealers/lyon/orders/A1');
  assert.equal(peeks.shown('dealers'), '/dealers/lyon/orders/A1');
  assert.equal(peeks.shown('orders'), '/orders/A1');
  assert.equal(peeks.step('dealers', -1), true);
  assert.equal(peeks.step('dealers', -1), false);
  assert.equal(peeks.shown('dealers'), '/dealers/lyon');
  assert.deepEqual(peeks.tabs().sort(), ['dealers', 'orders']);
  assert.equal(peeks.close('orders'), true);
  assert.equal(peeks.close('orders'), false);
  assert.equal(peeks.of('orders'), null);
  assert.deepEqual(heard, ['dealers', 'orders', 'dealers', 'dealers', 'orders']);
});
