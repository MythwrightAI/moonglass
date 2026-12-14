import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICON_TINTS, iconCalled, markMoved, iconPickSize, iconsFound, iconWritten, isIconName, pageIconOf, tintCalled, tintTone } from '../src/core/iconpick.ts';

const icons = [
  { name: 'book', words: 'read,library' },
  { name: 'book-open', words: 'read,page' },
  { name: 'calendar-days', words: 'date,schedule' },
  { name: 'calendar', words: 'date' },
  { name: 'notebook', words: 'notes' },
  { name: 'rocket', words: 'launch,ship' },
];

test('with nothing typed every icon is offered, in the order given', () => {
  assert.deepEqual(iconsFound(icons, ''), icons.map((one) => one.name));
  assert.deepEqual(iconsFound(icons, '  , '), icons.map((one) => one.name));
});

test('an icon called just what was typed comes first, then names holding every word, then words it is found by', () => {
  assert.deepEqual(iconsFound(icons, 'calendar'), ['calendar', 'calendar-days']);
  assert.deepEqual(iconsFound(icons, 'book'), ['book', 'book-open', 'notebook']);
  assert.deepEqual(iconsFound(icons, 'book open'), ['book-open']);
  assert.deepEqual(iconsFound(icons, 'bookopen'), ['book-open']);
  assert.deepEqual(iconsFound(icons, 'cal day'), ['calendar-days']);
  assert.deepEqual(iconsFound(icons, 'ship'), ['rocket']);
  assert.deepEqual(iconsFound(icons, 'date'), ['calendar-days', 'calendar']);
});

test('a word typed begins a word an icon is found by and is never looked for inside one', () => {
  assert.deepEqual(iconsFound(icons, 'aunch'), []);
  assert.deepEqual(iconsFound(icons, 'READ'), ['book', 'book-open']);
});

test('an icon is called by its name in words', () => {
  assert.equal(iconCalled('calendar-days'), 'Calendar days');
  assert.equal(iconCalled('x'), 'X');
});

test('the arrows move the mark along a row and to the nearest of the next, Home and End to the ends, an edge keeping it', () => {
  // Two own emoji under their head, then a grid of four to a row under the next.
  const boxes = [
    { top: 0, left: 0 },
    { top: 0, left: 34 },
    { top: 60, left: 0 },
    { top: 60, left: 34 },
    { top: 60, left: 68 },
    { top: 60, left: 102 },
    { top: 94, left: 0 },
    { top: 94, left: 34 },
  ];
  assert.equal(markMoved(boxes, 0, 'ArrowRight'), 1);
  assert.equal(markMoved(boxes, 1, 'ArrowRight'), 2);
  assert.equal(markMoved(boxes, 0, 'ArrowLeft'), 0);
  assert.equal(markMoved(boxes, 1, 'ArrowDown'), 3);
  assert.equal(markMoved(boxes, 5, 'ArrowDown'), 7);
  assert.equal(markMoved(boxes, 5, 'ArrowUp'), 1);
  assert.equal(markMoved(boxes, 7, 'ArrowDown'), 7);
  assert.equal(markMoved(boxes, 0, 'ArrowUp'), 0);
  assert.equal(markMoved(boxes, 4, 'Home'), 0);
  assert.equal(markMoved(boxes, 4, 'End'), 7);
  assert.equal(markMoved(boxes, 40, 'x'), 7);
  assert.equal(markMoved([], 3, 'ArrowDown'), 0);
});

test('a page icon is an icon in a tint, an emoji, an app’s own, or the plain page’s', () => {
  assert.deepEqual(pageIconOf('book-open'), { kind: 'icon', name: 'book-open', tint: null });
  assert.deepEqual(pageIconOf('book-open:blue'), { kind: 'icon', name: 'book-open', tint: 'blue' });
  assert.deepEqual(pageIconOf('book-open:teal'), { kind: 'icon', name: 'book-open', tint: null });
  assert.deepEqual(pageIconOf('🚀'), { kind: 'emoji', emoji: '🚀' });
  assert.deepEqual(pageIconOf(':shipit:'), { kind: 'own', name: 'shipit' });
  assert.deepEqual(pageIconOf(''), { kind: 'page' });
  assert.deepEqual(pageIconOf(null), { kind: 'page' });
  assert.deepEqual(pageIconOf('Book Open'), { kind: 'page' });
  assert.deepEqual(pageIconOf('book:'), { kind: 'page' });
  assert.deepEqual(pageIconOf('a:b:c'), { kind: 'page' });
  assert.deepEqual(pageIconOf('🚀 go'), { kind: 'page' });
  assert.equal(isIconName('x'.repeat(65)), false);
});

test('an icon in a tint is written with it, and a tint is drawn in its tag tone', () => {
  assert.equal(iconWritten('book', 'green'), 'book:green');
  assert.equal(iconWritten('book', null), 'book');
  assert.equal(ICON_TINTS.length, 9);
  assert.equal(tintTone('grey'), 0);
  assert.equal(tintTone('olive'), 8);
  assert.equal(tintTone(null), null);
  assert.equal(tintTone('teal'), null);
  assert.equal(tintCalled('blue'), 'Blue');
  assert.equal(tintCalled(null), 'Text colour');
});

test('the panel is Mythwright’s size, taller with its tabs and for a finger, and kept inside a small window', () => {
  assert.deepEqual(iconPickSize({ width: 1920, height: 1080 }, false, false), { width: 320, height: 366 });
  assert.deepEqual(iconPickSize({ width: 1920, height: 1080 }, false, true), { width: 320, height: 432 });
  assert.deepEqual(iconPickSize({ width: 1920, height: 1080 }, true, false), { width: 320, height: 394 });
  assert.deepEqual(iconPickSize({ width: 300, height: 400 }, false, true), { width: 284, height: 384 });
});
