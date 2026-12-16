import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Binding, Command } from '../src/core/commands.ts';
import { commandsWithoutKeys, keysSaid, takenKeys } from '../src/core/commands.ts';
import { usesPress } from '../src/core/keyboard.ts';

const kits: Binding = { keys: 'alt+up', command: 'place.up', context: 'anywhere', layer: 'builtin' };
const yours = (more: Partial<Binding> = {}): Binding => ({ keys: 'alt+up', command: 'item.up', context: 'anywhere', layer: 'package', ...more });
const commands: Command[] = [{ id: 'place.up', name: 'Go up', run: () => {} }, { id: 'item.up', name: 'Move it up', run: () => {} }];

test("a key of the kit's bound to something else is taken, in its own place or while nothing is typed", () => {
  assert.deepEqual(takenKeys([kits, yours()]).map((one) => [one.keys, one.yours.command]), [['alt+up', 'item.up']]);
  assert.equal(takenKeys([kits, yours({ context: 'not-typing' })]).length, 1);
  assert.equal(takenKeys([kits, yours({ context: 'table' })]).length, 0, 'in a table of its own it is another key');
  assert.equal(takenKeys([kits, yours({ command: 'place.up' })]).length, 0, 'bound to the same, it is not taken');
  assert.equal(takenKeys([kits, yours({ keys: 'alt+n' })]).length, 0);
});

test('taken on purpose, nothing is said of it, and the command it was is not missed', () => {
  assert.equal(takenKeys([kits, yours({ takes: true })]).length, 0);
  assert.deepEqual(commandsWithoutKeys(commands, [kits, yours({ takes: true })]), []);
  assert.deepEqual(commandsWithoutKeys(commands, [kits, yours()]).map((one) => one.id), ['place.up']);
  assert.equal(keysSaid('alt+pagedown'), 'Alt+PgDn');
});

/** An element as far as `closest` goes: which of the selectors' roles and names it is. */
const on = (...is: string[]) => ({ closest: (selector: string) => (selector.split(', ').some((one) => is.includes(one)) ? {} : null) }) as unknown as Element;

test('a button keeps Space and Enter, a link Enter, and a list its letters and its arrows', () => {
  assert.deepEqual(['space', 'enter', 'n', 'delete', 'down'].map((press) => usesPress(on('button'), press)), [true, true, false, false, false]);
  assert.deepEqual(['space', 'enter'].map((press) => usesPress(on('a[href]'), press)), [false, true]);
  assert.deepEqual(['space', 'n', 'down', 'end', 'delete', 'mod+z', 'ctrl+n'].map((press) => usesPress(on('[role="listbox"]'), press)), [true, true, true, true, false, false, false]);
  assert.equal(usesPress(null, 'space'), false);
  assert.equal(usesPress(on('div'), 'space'), false);
});
