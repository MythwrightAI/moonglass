import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choiceColumns, choiceKey, choiceMoved, choiceOfKey, choicesFound, choicesLaid, choiceToggled } from '../src/core/choicelist.ts';
import type { ListedChoice } from '../src/core/choicelist.ts';

const GROUPS = ['Colour', 'Size', 'Finish', 'Wheels', 'Trim'];
const FORTY: ListedChoice[] = GROUPS.flatMap((group) => Array.from({ length: 8 }, (_, nth) => ({ id: `${group}-${nth}`, name: `${group} ${nth + 1}`, group })));

test('a list is a row up to four choices, two columns up to eight and three past them, as the decide grid', () => {
  assert.deepEqual([1, 4, 5, 8, 9, 60].map(choiceColumns), [null, null, 2, 2, 3, 3]);
});

test('forty choices in five groups are laid as five groups, each folded past its first six', () => {
  const laid = choicesLaid(FORTY);
  assert.deepEqual(laid.map((one) => one.name), GROUPS);
  assert.deepEqual(laid.map((one) => [one.shown.length, one.hidden, one.count]), GROUPS.map(() => [6, 2, 8]));
  const opened = choicesLaid(FORTY, { open: ['Size'] });
  assert.deepEqual(opened.map((one) => one.hidden), [2, 0, 2, 2, 2]);
});

test('choices of no group stand together where the first of them stands, under no heading, and are never folded', () => {
  const mixed: ListedChoice[] = [{ id: 'a', name: 'Alone' }, { id: 'b', name: 'Red', group: 'Colour' }, { id: 'c', name: 'Also alone' }];
  assert.deepEqual(choicesLaid(mixed).map((one) => [one.name, one.shown.map((it) => it.id)]), [[null, ['a', 'c']], ['Colour', ['b']]]);
  const many = Array.from({ length: 12 }, (_, nth) => ({ id: String(nth), name: `Choice ${nth}` }));
  assert.equal(choicesLaid(many, { foldPast: 3 })[0]!.hidden, 0);
});

test('typing narrows the choices to those with every word in their words or group, unfolded, the empty groups left out', () => {
  assert.deepEqual(choicesFound(FORTY, 'wheels 3').map((one) => one.id), ['Wheels-2']);
  assert.deepEqual(choicesFound(FORTY, '  ').length, 40);
  const laid = choicesLaid(FORTY, { typed: 'trim' });
  assert.deepEqual(laid.map((one) => [one.name, one.shown.length, one.hidden]), [['Trim', 8, 0]]);
  assert.deepEqual(choicesLaid(FORTY, { typed: 'nothing like it' }), []);
});

test('the first ten shown are pressed by 1 to 9 and 0, and none past them', () => {
  assert.deepEqual([0, 8, 9, 10].map(choiceKey), ['1', '9', '0', null]);
  assert.deepEqual(['1', '9', '0', 'a', 'Enter'].map(choiceOfKey), [0, 8, 9, null, null]);
});

test('the arrows walk the choices shown as they are laid, across the groups', () => {
  // Two groups of five and four in three columns: 0 1 2 / 3 4 | 5 6 7 / 8
  const sizes = [5, 4];
  assert.equal(choiceMoved(sizes, 3, 0, 'ArrowRight'), 1);
  assert.equal(choiceMoved(sizes, 3, 4, 'ArrowRight'), 5);
  assert.equal(choiceMoved(sizes, 3, 0, 'ArrowLeft'), 0);
  assert.equal(choiceMoved(sizes, 3, 1, 'ArrowDown'), 4);
  assert.equal(choiceMoved(sizes, 3, 2, 'ArrowDown'), 4, 'a short row below: its last');
  assert.equal(choiceMoved(sizes, 3, 4, 'ArrowDown'), 6, 'from the last row into the next group at the same column');
  assert.equal(choiceMoved(sizes, 3, 7, 'ArrowDown'), 8);
  assert.equal(choiceMoved(sizes, 3, 8, 'ArrowDown'), 8, 'it stays at the end');
  assert.equal(choiceMoved(sizes, 3, 6, 'ArrowUp'), 4, 'into the group above, at its last row');
  assert.equal(choiceMoved(sizes, 3, 7, 'ArrowUp'), 4, "the last row's last where its column is empty");
  assert.equal(choiceMoved(sizes, 3, 1, 'ArrowUp'), 1);
  assert.equal(choiceMoved(sizes, 3, 6, 'End'), 8);
  assert.equal(choiceMoved(sizes, 3, 6, 'Home'), 0);
  assert.equal(choiceMoved(sizes, 3, 6, 'Enter'), null);
  assert.equal(choiceMoved([3], null, 1, 'ArrowDown'), 2, 'in a row ↓ goes as →');
  assert.equal(choiceMoved([3], null, 1, 'ArrowUp'), 0);
  assert.equal(choiceMoved([], 3, 0, 'ArrowDown'), null);
});

test('a press chooses one alone, or of several puts it on or takes it off in the order the choices stand', () => {
  assert.deepEqual(choiceToggled(FORTY, ['Size-1'], 'Colour-0', false), ['Colour-0']);
  assert.deepEqual(choiceToggled(FORTY, ['Size-1'], 'Colour-0', true), ['Colour-0', 'Size-1']);
  assert.deepEqual(choiceToggled(FORTY, ['Colour-0', 'Size-1'], 'Colour-0', true), ['Size-1']);
});
