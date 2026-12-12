import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Binding } from '../src/core/commands.ts';
import { effective, fits, keysKept, keysOf, onKeyboard, pressOf, resolve } from '../src/core/commands.ts';

const depth = (context: string) => ({ anywhere: 0, dock: 1, table: 2 })[context] ?? 0;
const here = new Set(['anywhere', 'dock', 'table']);
const bound = (keys: string, command: string | null, context: string, layer: Binding['layer']): Binding => ({ keys, command, context, layer });

test("a package's binding takes the built-in's place, and the person's own takes the package's", () => {
  const bindings = [bound('mod+k', 'palette', 'anywhere', 'builtin'), bound('mod+k', 'search', 'anywhere', 'package')];
  assert.deepEqual(resolve(bindings, 'ctrl+k', here, depth).map((one) => one.command), ['search']);
  const own = [...bindings, bound('mod+k', 'palette', 'anywhere', 'own')];
  assert.deepEqual(resolve(own, 'ctrl+k', here, depth).map((one) => one.command), ['palette']);
});

test('the layer order holds whatever order the bindings come in', () => {
  const bindings = [bound('p', 'own', 'anywhere', 'own'), bound('p', 'built', 'anywhere', 'builtin')];
  assert.deepEqual(effective(bindings).map((one) => one.command), ['own']);
});

test('keys bound to nothing by a later layer unbind them', () => {
  const bindings = [bound('space', 'pause', 'anywhere', 'builtin'), bound('space', null, 'anywhere', 'own')];
  assert.deepEqual(resolve(bindings, 'space', here, depth), []);
});

test('of the same keys in two contexts, the narrower is heard first, and only where it applies', () => {
  const bindings = [bound('down', 'next-tab', 'dock', 'builtin'), bound('down', 'next-row', 'table', 'builtin')];
  assert.deepEqual(resolve(bindings, 'down', here, depth).map((one) => one.command), ['next-row', 'next-tab']);
  assert.deepEqual(resolve(bindings, 'down', new Set(['anywhere', 'dock']), depth).map((one) => one.command), ['next-tab']);
});

test('mod is Ctrl, or Command on a Mac', () => {
  assert.equal(onKeyboard('mod+shift+p', false), 'ctrl+shift+p');
  assert.equal(onKeyboard('mod+shift+p', true), 'shift+meta+p');
  assert.equal(resolve([bound('mod+k', 'palette', 'anywhere', 'builtin')], 'meta+k', here, depth, true).length, 1);
});

test('a press is kept as a binding is written', () => {
  assert.equal(pressOf({ key: 'K', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true }), 'ctrl+k');
  assert.equal(pressOf({ key: 'ArrowDown', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }), 'shift+down');
  assert.equal(pressOf({ key: 'Shift', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }), null);
  assert.equal(keysKept('Shift+Ctrl+P'), 'ctrl+shift+p');
  assert.equal(keysKept('hyper+p'), null);
  assert.deepEqual(keysOf([bound('mod+k', 'palette', 'anywhere', 'builtin')], 'palette'), ['Ctrl+K']);
});

test('the palette finds a command by its letters in order, a whole word first', () => {
  assert.equal(fits('Open view: Stations', 'stat'), 11);
  assert.ok(fits('Open view: Stations', 'ovs') > 100);
  assert.equal(fits('Open view: Stations', 'xyz'), -1);
});
