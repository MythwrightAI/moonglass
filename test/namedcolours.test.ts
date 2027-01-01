import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragPace } from '../src/core/drag.ts';
import type { NamedColour } from '../src/core/namedcolours.ts';
import { colourAdded, colourChanged, namedColour, colourRemoved, colourRenamed, coloursOrdered, knownUses, nameFree, nameRefused, offeredColours, sameColour, tiedTo, usesOf } from '../src/core/namedcolours.ts';

const colours: readonly NamedColour[] = [
  { id: 'a', name: 'Sky', value: '#4aa3df', uses: 2 },
  { id: 'b', name: 'Skin', value: '#e8b796' },
  { id: 'c', name: 'Leaf', value: '#3f8f5a', uses: 0 },
];
const names = (list: readonly NamedColour[]) => list.map((one) => one.name).join();

test('an id stands for its colour whatever it is called, and one that is gone for none', () => {
  assert.equal(namedColour(colourRenamed(colours, 'a', 'Heaven'), 'a')?.value, '#4aa3df');
  assert.equal(namedColour(colours, 'gone'), null);
  assert.equal(namedColour(colours, null), null);
});

test('uses are counted from the ids things hold, things that hold none left out', () => {
  const counts = usesOf(['a', 'b', null, 'a', undefined, '__proto__']);
  assert.deepEqual([...counts], [['a', 2], ['b', 1], ['__proto__', 1]]);
  assert.equal(counts.get('c'), undefined);
});

test('uses not known are told from none at all', () => {
  assert.deepEqual(colours.map(knownUses), [2, null, 0]);
  assert.equal(knownUses({ ...colours[0]!, uses: null }), null);
  assert.equal(knownUses({ ...colours[0]!, uses: Number.NaN }), null);
});

test('a name is free where no other colour has it, whatever its capitals and the spaces at its ends', () => {
  assert.equal(nameFree(colours, '  sKY '), false);
  assert.equal(nameFree(colours, 'SKY', 'a'), true);
  assert.equal(nameFree(colours, 'Sky blue'), true);
});

test('a name that is empty or taken is refused in a sentence', () => {
  assert.match(nameRefused(colours, '   ')!, /needs a name/);
  assert.match(nameRefused(colours, ' leaf ', 'a')!, /“leaf” already/);
  assert.equal(nameRefused(colours, 'Sea'), null);
});

test('one is changed, renamed, added, taken away and put in order, and the others stay as they were', () => {
  const changed = colourChanged(colours, 'a', '#112233');
  assert.equal(changed[0]!.value, '#112233');
  assert.equal(changed[1], colours[1]);
  assert.equal(names(colourRenamed(colours, 'b', ' Face ')), 'Sky,Face,Leaf');
  assert.equal(names(colourAdded(colours, { id: 'd', name: 'Sea', value: '#008080' })), 'Sky,Skin,Leaf,Sea');
  assert.equal(names(colourRemoved(colours, 'b')), 'Sky,Leaf');
  assert.equal(names(coloursOrdered(colours, ['c', 'a', 'b'])), 'Leaf,Sky,Skin');
});

test('an order that does not name one added meanwhile, or names one that is gone, loses nothing', () => {
  assert.equal(names(coloursOrdered(colours, ['c', 'gone', 'a', 'c'])), 'Leaf,Sky,Skin');
});

test('a change that changes nothing gives the very same list, so that it is no step of Undo', () => {
  assert.equal(colourChanged(colours, 'a', '#4aa3df'), colours);
  assert.equal(colourChanged(colours, 'gone', '#000000'), colours);
  assert.equal(colourRenamed(colours, 'a', ' Sky'), colours);
  assert.equal(colourAdded(colours, colours[0]!), colours);
  assert.equal(colourRemoved(colours, 'gone'), colours);
  assert.equal(coloursOrdered(colours, ['a', 'b', 'c']), colours);
});

test('a colour is the same however it is written, its transparency counted', () => {
  assert.equal(sameColour('#4AA3DF', 'rgb(74, 163, 223)'), true);
  assert.equal(sameColour('#4aa3df', '#4aa3df80'), false);
  assert.equal(sameColour('tomato', 'tomato'), true);
});

test('what a picker offers has its named colours apart from its bare ones, two of one colour two', () => {
  const twin = { id: 'd', name: 'Heaven', value: '#4aa3df' };
  const offered = offeredColours(['#ffffff', ...colours, twin, '#4aa3df']);
  assert.deepEqual(offered.named.map((one) => one.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(offered.bare, ['#ffffff', '#4aa3df']);
});

test('a value is tied by an id among the named ones offered, and by nothing once that one is gone', () => {
  assert.equal(tiedTo(['#ffffff', ...colours], 'b')?.name, 'Skin');
  assert.equal(tiedTo(colours, 'gone'), null);
  assert.equal(tiedTo(['#ffffff'], '#ffffff'), null);
  assert.equal(tiedTo(undefined, 'a'), null);
  assert.equal(tiedTo(colours, null), null);
});

test('what is dragged scrolls a list only near its edges, faster the further past them, and never past a limit', () => {
  const sight = { top: 100, bottom: 300 };
  assert.equal(dragPace(200, sight), 0);
  assert.ok(dragPace(290, sight) > 0 && dragPace(110, sight) < 0);
  assert.ok(dragPace(320, sight) > dragPace(290, sight));
  assert.equal(dragPace(5000, sight), dragPace(9000, sight));
  // A list too short for two edges: its middle still rests.
  assert.equal(dragPace(110, { top: 100, bottom: 120 }), 0);
});
