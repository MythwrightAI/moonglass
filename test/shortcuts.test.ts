import test from 'node:test';
import assert from 'node:assert/strict';
import { shortcutGroups } from '../src/core/shortcuts.ts';
import type { Binding } from '../src/core/commands.ts';

const commands = ['palette.open', 'copy', 'paste'].map(id => ({ id, name: id, run() {} }));
const bindings: Binding[] = [
  { keys: 'mod+p', context: 'anywhere', command: 'palette.open', layer: 'builtin' },
  { keys: 'mod+c', context: 'anywhere', command: 'copy', layer: 'builtin' },
  { keys: 'c', context: 'grid', command: 'copy', layer: 'package' },
];
const groups = (all = bindings, query = '', order: string[] = []) =>
  shortcutGroups(commands, all, id => id, false, query, { order });

test('A command appears in each place with just its own keys, anywhere first unless the app orders places.', () => {
  assert.deepEqual(groups().map(g => g.title), ['anywhere', 'grid', 'From the palette (Ctrl+P)']);
  assert.deepEqual(groups(bindings, 'copy', ['grid']).map(g => g.rows[0]!.keys), [['C'], ['Ctrl+C']]);
});

test('A personal binding replaces the built-in one and a removed key disappears even from the palette heading.', () => {
  const all: Binding[] = [...bindings,
    { ...bindings[1]!, command: 'paste', layer: 'own' },
    { ...bindings[0]!, command: null, layer: 'own' },
  ];
  assert.deepEqual(groups(all, 'Ctrl+C').map(g => g.rows.map(r => r.name)), [['paste']]);
  assert.equal(groups(all).at(-1)?.title, 'From the palette');
  assert.deepEqual(groups(all, 'Ctrl+P'), []);
});

test('Searching by key keeps only matching contexts and includes local rows after commands.', () => {
  const more = [{ title: 'Writing', rows: [{ name: 'Quote', keys: ['Ctrl+C'] }] }];
  const find = (query: string) => shortcutGroups(commands, bindings, id => id, false, query, { more, unbound: false });
  assert.deepEqual(find('ctrl+c').map(g => g.title), ['anywhere', 'Writing']);
  assert.deepEqual(find('Quote').map(g => g.title), ['Writing']);
  assert.deepEqual(find('paste'), []);
});

test('The unbound heading uses the current palette alternatives even when the palette hides its own command.', () => {
  const all: Binding[] = [...bindings,
    { ...bindings[0]!, command: null, layer: 'own' },
    { ...bindings[0]!, keys: 'mod+k', layer: 'own' },
    { ...bindings[0]!, keys: 'alt+p', layer: 'own' },
  ];
  const hidden = commands.map(command => ({ ...command, shown: () => command.id !== 'palette.open' }));
  const list = shortcutGroups(hidden, all, id => id, true, '', {});
  assert.equal(list.at(-1)?.title, 'From the palette (Cmd+K or Alt+P)');
  assert.ok(list.every(group => group.rows.every(row => row.name !== 'palette.open')));
});
