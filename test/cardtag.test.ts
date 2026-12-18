// A tag of a number, a title and where it stands (moonglass-235): what it says, and how one is found by what is typed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TagFace } from '../src/core/cardtag.ts';
import { faceNamed, faceSaid, offeredFaces } from '../src/core/cardtag.ts';

const CARDS: Record<string, TagFace> = {
  'shop-127': { before: '127', title: 'A guard on the press', after: 'Ready' },
  'shop-128': { before: '128', title: 'A fresh start', after: 'Backlog' },
  'shop-118': { before: '118', title: 'Plain words when it stops', after: 'Done', tone: 'good' },
};
const face = (id: string) => CARDS[id] ?? null;
const ALL = Object.keys(CARDS);

test('it is said whole: the number, the title, then where it stands', () => {
  assert.equal(faceSaid(CARDS['shop-127']!), '127 A guard on the press, Ready');
  assert.equal(faceSaid({ title: 'Only a title' }), 'Only a title');
});

test('one is found by its number, by how its title starts, and by any of its words, none that is chosen', () => {
  assert.deepEqual(offeredFaces(ALL, [], '118', face), ['shop-118']);
  assert.deepEqual(offeredFaces(ALL, [], 'a ', face), ['shop-127', 'shop-128', 'shop-118'], 'those that start with it first');
  assert.deepEqual(offeredFaces(ALL, [], 'press ready', face), ['shop-127']);
  assert.deepEqual(offeredFaces(ALL, ['shop-127'], '', face), ['shop-128', 'shop-118']);
  assert.deepEqual(offeredFaces(['gone'], [], 'go', face), ['gone'], 'one the app has no words for is called by its id');
});

test('a title typed whole is that card and not another made, and one nobody has is made', () => {
  assert.equal(faceNamed(ALL, 'a fresh START ', face), 'shop-128');
  assert.equal(faceNamed(ALL, '127', face), 'shop-127');
  assert.equal(faceNamed(ALL, 'A fresh', face), null);
  assert.equal(faceNamed(ALL, '  ', face), null);
});
