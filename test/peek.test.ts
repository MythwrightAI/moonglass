import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canPeekStep, PEEK_MOST, peekOpen, Peeks, peekShown, peekStep, peekWidth, peekWidthWithin, peekWithout } from '../src/core/peek.ts';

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

test('an opening may say its width, kept with its address in the trail and held to the token\'s bounds', () => {
  const lyon = peekOpen(null, '/dealers/lyon', PEEK_MOST, { width: 388 });
  assert.equal(peekWidth(lyon), 388);
  const order = peekOpen(lyon, '/dealers/lyon/orders/A1');
  assert.equal(peekWidth(order), null, 'a step that says no width is the token\'s');
  assert.equal(peekWidth(peekStep(order, -1)), 388, 'Back comes to the width it was opened at');
  assert.equal(peekOpen(lyon, '/dealers/lyon', PEEK_MOST, { width: 388 }), lyon, 'the same width again changes nothing');
  assert.equal(peekWidth(peekOpen(lyon, '/dealers/lyon')), null, 'opened again with none, it is the token\'s');
  assert.equal(peekWidthWithin(60), 200);
  assert.equal(peekWidthWithin(5000), 1200);
  assert.equal(peekWidthWithin(Number.NaN), null);
  assert.deepEqual(peekOpen(null, '/a'), { trail: ['/a'], at: 0 }, 'no widths where none is said');
});

test('a width is let go with its address, as the trail lets go of what was ahead or what is gone', () => {
  const walked = peekOpen(peekOpen(null, '/a', PEEK_MOST, { width: 300 }), '/b', PEEK_MOST, { width: 500 });
  const again = peekOpen(peekStep(walked, -1), '/c');
  assert.deepEqual(again, { trail: ['/a', '/c'], at: 1, widths: { '/a': 300 } });
  assert.deepEqual(peekWithout(walked, (one) => one === '/a'), { trail: ['/b'], at: 0, widths: { '/b': 500 } });
  const peeks = new Peeks();
  peeks.open('dealers', '/a', { width: 410 });
  assert.equal(peeks.width('dealers'), 410);
  assert.equal(peeks.width('orders'), null);
});

test('a peek opened by its address alone may say where Back goes, a way up to its list before it', () => {
  const alone = peekOpen(null, '/tables/notes/settings', PEEK_MOST, { up: '/tables/notes' });
  assert.deepEqual(alone, { trail: ['/tables/notes', '/tables/notes/settings'], at: 1 });
  assert.equal(canPeekStep(alone, -1), true);
  assert.equal(peekShown(peekStep(alone, -1)), '/tables/notes');
  assert.deepEqual(peekOpen(null, '/a', PEEK_MOST, { up: '/a' }), { trail: ['/a'], at: 0 }, 'no way up to itself');
  const inside = peekOpen(peekOpen(null, '/a'), '/b', PEEK_MOST, { up: '/up' });
  assert.deepEqual(inside.trail, ['/a', '/b'], 'a step inside a peek keeps its trail');
  const peeks = new Peeks();
  peeks.open('tables', '/tables/notes/settings', { up: '/tables/notes', width: 388 });
  assert.equal(peeks.width('tables'), 388);
  assert.equal(peeks.step('tables', -1), true);
  assert.equal(peeks.shown('tables'), '/tables/notes');
});

test('a width a person drags peeks to stands over an opening\'s, for every tab, held to the bounds, and is let go of', () => {
  const peeks = new Peeks();
  const told: string[] = [];
  peeks.listen((tab) => told.push(tab));
  peeks.open('board', '/shop/board/shop-1', { width: 520 });
  peeks.open('inbox', '/inbox/1');
  told.length = 0;
  peeks.resize(700);
  assert.equal(peeks.resized(), 700);
  assert.equal(peeks.width('board'), 700);
  assert.equal(peeks.width('inbox'), 700);
  assert.deepEqual(told.sort(), ['board', 'inbox']);
  peeks.resize(50);
  assert.equal(peeks.resized(), peekWidthWithin(50));
  peeks.resize(null);
  assert.equal(peeks.resized(), null);
  assert.equal(peeks.width('board'), 520);
  assert.equal(peeks.width('inbox'), null);
});
