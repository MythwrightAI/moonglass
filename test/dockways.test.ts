import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dock, group, openBeside, split } from '../src/core/dock.ts';
import { drawnGroups } from '../src/core/dockways.ts';

const root = split('a', 'row', { ratio: 0.5 }, group('one', ['box']), split('b', 'row', { ratio: 0.5 }, group('two', ['mid']), group('three', ['other'])));
const ways = (node: typeof root, away = new Map<string, 'first' | 'second'>()) => drawnGroups(node, away).map((one) => `${one.key}:${one.way}`);

test('each group is found by its way from the root', () => {
  assert.deepEqual(ways(root), ['one:0', 'two:10', 'three:11']);
});

test('a group split off beside another changes that one’s way and no other', () => {
  const after = openBeside(dock(root), 'extra', 'one', 'left').root;
  assert.deepEqual(drawnGroups(after, new Map()).map((one) => one.way), ['00', '01', '10', '11']);
});

test('a part put away is not drawn in the tree, and the others keep their ways', () => {
  assert.deepEqual(ways(root, new Map([['b', 'second']])), ['one:0', 'two:10']);
});

test('a layout that says one id twice draws both', () => {
  const twice = split('a', 'row', { ratio: 0.5 }, group('one', ['box']), group('one', ['mid']));
  assert.deepEqual(drawnGroups(twice, new Map()).map((one) => one.key), ['one', 'one 1']);
});
