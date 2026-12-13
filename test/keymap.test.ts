import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Binding } from '../src/core/commands.ts';
import { effective, fits, Holds, keysKept, keysOf, onKeyboard, pressOf, resolve } from '../src/core/commands.ts';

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
  assert.equal(pressOf({ key: 'K', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }), 'k', 'a capital alone is its letter');
  assert.equal(pressOf({ key: 'ArrowDown', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }), 'shift+down');
  assert.equal(pressOf({ key: ' ', ctrlKey: false, metaKey: false, altKey: false, shiftKey: true }), 'shift+space', 'Space is a named key: Shift is kept with it');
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

test('Shift held with Ctrl, Alt or Command is kept with a letter, so mod+shift+z can be pressed', () => {
  const press = pressOf({ key: 'Z', ctrlKey: true, metaKey: false, altKey: false, shiftKey: true });
  assert.equal(press, 'ctrl+shift+z');
  assert.equal(pressOf({ key: 'Z', ctrlKey: false, metaKey: true, altKey: false, shiftKey: true }), 'shift+meta+z');
  const bindings = [bound('mod+z', 'undo', 'anywhere', 'builtin'), bound('mod+shift+z', 'redo', 'anywhere', 'builtin')];
  assert.deepEqual(resolve(bindings, press!, here, depth).map((one) => one.command), ['redo']);
  assert.deepEqual(resolve(bindings, 'shift+meta+z', here, depth, true).map((one) => one.command), ['redo']);
  assert.deepEqual(resolve(bindings, pressOf({ key: 'z', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false })!, here, depth).map((one) => one.command), ['undo']);
});

test('a held key runs its release once when let go, and a repeat while held runs nothing more', () => {
  const holds = new Holds();
  assert.equal(holds.down('Backslash', 'before.off'), false);
  assert.equal(holds.down('Backslash', 'before.off'), true, 'the repeat is known as one');
  assert.ok(holds.isHeld('Backslash'));
  assert.equal(holds.up('Backslash'), 'before.off');
  assert.equal(holds.up('Backslash'), null, 'let go once');
});

test('everything held is let go when the window loses the keyboard', () => {
  const holds = new Holds();
  holds.down('Period', 'slow.off');
  holds.down('Backslash', 'before.off');
  assert.deepEqual(holds.leave(), ['slow.off', 'before.off']);
  assert.equal(holds.isHeld('Period'), false);
});
