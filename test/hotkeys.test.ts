import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Binding } from '../src/core/commands.ts';
import { effective, resolve } from '../src/core/commands.ts';
import { changed, clashesOf, clashSaid, keptFromPress, ownFromJson, ownToJson, paneStep, rebind, reset } from '../src/core/hotkeys.ts';

const builtin: Binding[] = [
  { keys: 'mod+k', command: 'palette.open', context: 'anywhere', layer: 'builtin' },
  { keys: 'mod+shift+p', command: 'palette.open', context: 'anywhere', layer: 'builtin' },
  { keys: 'f', command: 'nav.frame', context: 'navigable', layer: 'builtin' },
  { keys: 'mod+j', command: 'panel.toggle', context: 'anywhere', layer: 'builtin' },
];
const depth = (context: string) => (context === 'anywhere' ? 0 : 2);
const runs = (own: Binding[], press: string) => resolve([...builtin, ...own], press, new Set(['anywhere', 'navigable']), depth).map((one) => one.command);

test('a command given other keys answers to them, and no longer to the keys it had', () => {
  const own = rebind([], builtin, 'palette.open', 'anywhere', 'mod+p');
  assert.deepEqual(runs(own, 'ctrl+p'), ['palette.open']);
  assert.deepEqual(runs(own, 'ctrl+k'), []);
  assert.deepEqual(runs(own, 'ctrl+shift+p'), []);
  assert.equal(changed(own, builtin, 'palette.open'), true);
  const again = rebind(own, builtin, 'palette.open', 'anywhere', 'mod+e');
  assert.deepEqual(runs(again, 'ctrl+p'), [], 'given other keys again, the last ones go');
  assert.deepEqual(runs(again, 'ctrl+e'), ['palette.open']);
  assert.equal(again.filter((one) => one.command === 'palette.open').length, 1);
});

test('put back, a command answers to the keys it came with', () => {
  const own = rebind(rebind([], builtin, 'palette.open', 'anywhere', 'mod+p'), builtin, 'nav.frame', 'navigable', 'g');
  const back = reset(own, builtin, 'palette.open');
  assert.deepEqual(runs(back, 'ctrl+k'), ['palette.open']);
  assert.deepEqual(runs(back, 'g'), ['nav.frame'], 'the other change is kept');
  assert.equal(changed(back, builtin, 'palette.open'), false);
});

test('new keys clash with a command bound to them in the same place, or one heard before or after', () => {
  assert.deepEqual(clashesOf(builtin, 'palette.open', 'anywhere', 'mod+j', depth), [{ command: 'panel.toggle', context: 'anywhere', kind: 'replaces' }]);
  assert.deepEqual(clashesOf(builtin, 'palette.open', 'anywhere', 'f', depth), [{ command: 'nav.frame', context: 'navigable', kind: 'before' }]);
  assert.deepEqual(clashesOf(builtin, 'nav.frame', 'navigable', 'mod+j', depth), [{ command: 'panel.toggle', context: 'anywhere', kind: 'after' }]);
  assert.deepEqual(clashesOf(builtin, 'palette.open', 'anywhere', 'mod+k', depth), [], 'its own keys are no clash');
  assert.equal(clashSaid({ command: 'panel.toggle', context: 'anywhere', kind: 'replaces' }, () => 'Toggle the panel', 'Ctrl+J'), 'Ctrl+J is Toggle the panel here: it would no longer be.');
  const own = rebind([], builtin, 'palette.open', 'anywhere', 'mod+j');
  assert.deepEqual(effective([...builtin, ...own]).filter((one) => one.keys === 'mod+j').map((one) => one.command), ['palette.open'], 'bound anyway, it replaces');
});

test('keys are kept from a press, Ctrl (or Command on a Mac) as mod', () => {
  assert.equal(keptFromPress('ctrl+shift+k', false), 'mod+shift+k');
  assert.equal(keptFromPress('meta+k', true), 'mod+k');
  assert.equal(keptFromPress('ctrl+k', true), 'ctrl+k');
  assert.equal(keptFromPress('f6', false), 'f6');
  assert.equal(keptFromPress(null, false), null);
});

test('the person’s keys go to JSON and come back; what cannot is left out and said', () => {
  const own = rebind([], builtin, 'palette.open', 'anywhere', 'mod+p');
  const back = ownFromJson(ownToJson(own), [{ id: 'palette.open' }], [{ id: 'navigable' }]);
  assert.deepEqual(back, { own, problems: [] });
  const bad = ownFromJson(JSON.stringify({ bindings: [{ keys: 'hyper+k', command: 'palette.open' }, { keys: 'g', command: 'nothing.here' }, { keys: 'g', command: 'palette.open', context: 'nowhere' }, { keys: 'mod+g', command: 'palette.open' }] }), [{ id: 'palette.open' }], []);
  assert.equal(bad.own.length, 1);
  assert.deepEqual(bad.problems, [
    'Binding 1: "hyper+k" are not keys (write them as ctrl+k or mod+shift+p).',
    'Binding 2: there is no command "nothing.here" here; it was left out.',
    'Binding 3: there is no place "nowhere" here; it was left out.',
  ]);
  assert.deepEqual(ownFromJson('{', [], []).problems, ['That is not JSON: paste what Export gave.']);
  assert.equal(ownFromJson(ownToJson(own), [], [], false).own.length, own.length, 'kept keys read before the commands are made are kept');
});

test('F6 goes round the panes, Shift+F6 back; from none, to the first or the last', () => {
  assert.equal(paneStep(4, 3, 1), 0);
  assert.equal(paneStep(4, 0, -1), 3);
  assert.equal(paneStep(4, -1, 1), 0);
  assert.equal(paneStep(4, -1, -1), 3);
  assert.equal(paneStep(0, -1, 1), null);
});
