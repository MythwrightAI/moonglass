import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dock, group, openBeside, split } from '../src/core/dock.ts';
import { builtViews, drawnGroups } from '../src/core/dockways.ts';

const root = split('a', 'row', { ratio: 0.5 }, group('one', ['box']), split('b', 'row', { ratio: 0.5 }, group('two', ['mid']), group('three', ['other'])));
const ways = (node: typeof root, away = new Map<string, 'first' | 'second'>()) => drawnGroups(node, away).map((one) => `${one.key}:${one.way}`);

test('each group is found by its way from the root', () => {
  assert.deepEqual(ways(root), ['one:0', 'two:10', 'three:11']);
});

test('a group split off beside another changes that one’s way and no other', () => {
  const after = openBeside(dock(root), 'extra', 'one', 'left').root;
  assert.deepEqual(drawnGroups(after, new Map()).map((one) => one.way), ['00', '01', '10', '11']);
});

test('a group in a part put away says the split it is put away from, and the others keep their ways', () => {
  const away = new Map<string, 'first' | 'second'>([['b', 'second']]);
  assert.deepEqual(drawnGroups(root, away).map((one) => [one.key, one.way, one.away]), [['one', '0', undefined], ['two', '10', undefined], ['three', '', 'b']]);
  assert.deepEqual(drawnGroups(root, new Map([['a', 'second']])).map((one) => [one.way, one.away]), [['0', undefined], ['0', 'a'], ['1', 'a']]);
});

test('a group in sight has all its views drawn', () => {
  assert.deepEqual([...builtViews(['a', 'b'], new Set(), true, () => true)], ['a', 'b']);
});

test('a hidden group draws only what it drew before, less what is closed and what the app has taken down', () => {
  const none = () => false;
  assert.deepEqual([...builtViews(['a', 'b'], new Set(), false, none)], []);
  assert.deepEqual([...builtViews(['a', 'c'], new Set(['a', 'b']), false, none)], ['a']);
  assert.deepEqual([...builtViews(['a', 'b'], new Set(['a', 'b']), false, (view) => view === 'a')], ['b']);
});

test('a layout that says one id twice draws both', () => {
  const twice = split('a', 'row', { ratio: 0.5 }, group('one', ['box']), group('one', ['mid']));
  assert.deepEqual(drawnGroups(twice, new Map()).map((one) => one.key), ['one', 'one 1']);
});
