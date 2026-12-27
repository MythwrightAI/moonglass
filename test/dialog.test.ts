import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group } from '../src/core/dock.ts';
import type { OpenDialog } from '../src/core/dialog.ts';
import { Dialogs, heightOver, openedOver, sectionAddress, sectionChosen, sectionGroups, sectionsListed, sectionStep, sectionsInOrder } from '../src/core/dialog.ts';

const body = () => null;

test('sections are listed by their order, then as added; one of the same id takes its place', () => {
  const dialogs = new Dialogs();
  dialogs.addSection('help', { id: 'keys', title: 'Keyboard shortcuts', body });
  dialogs.addSection('help', { id: 'about', title: 'About', body, order: 90 });
  dialogs.addSection('help', { id: 'settings', title: 'Settings', body, order: 0 });
  dialogs.addSection('help', { id: 'keys', title: 'Keys', body });
  assert.deepEqual(dialogs.sectionsOf('help').map((one) => one.title), ['Settings', 'About', 'Keys']);
  assert.deepEqual(sectionsInOrder([]), []);
});

test('the arrows move along the sections without going round; Home and End go to the ends', () => {
  assert.equal(sectionStep(4, 1, 'ArrowDown'), 2);
  assert.equal(sectionStep(4, 3, 'ArrowDown'), 3);
  assert.equal(sectionStep(4, 0, 'ArrowUp'), 0);
  assert.equal(sectionStep(4, 2, 'Home'), 0);
  assert.equal(sectionStep(4, 0, 'End'), 3);
  assert.equal(sectionStep(4, 0, 'a'), null);
  assert.equal(sectionStep(0, 0, 'ArrowDown'), null);
});

test('one dialog open at a time, at its first section or the one asked for; a click beside it closes it unless it says not', () => {
  const dialogs = new Dialogs();
  dialogs.add({ id: 'help', title: 'Help and settings' });
  dialogs.add({ id: 'confirm', title: 'New project', scrimCloses: false });
  dialogs.addSection('help', { id: 'settings', title: 'Settings', body });
  dialogs.addSection('help', { id: 'about', title: 'About', body });
  assert.equal(dialogs.show('nope'), false);
  dialogs.show('help');
  assert.equal(dialogs.section, 'settings');
  dialogs.choose('about');
  assert.equal(dialogs.section, 'about');
  dialogs.show('confirm');
  assert.equal(dialogs.isOpen('help'), false);
  assert.equal(dialogs.hide('confirm', 'scrim'), false);
  assert.equal(dialogs.hide('confirm', 'escape'), true);
  dialogs.show('help', 'about');
  assert.equal(dialogs.section, 'about');
  assert.equal(dialogs.toggle('help'), true);
  assert.equal(dialogs.open, null);
});

test('a registered dialog is given a command and its key, taken away with it', () => {
  const app = new MoonGlass(dock(group('main', [])));
  const remove = app.dialogs.add({ id: 'help', title: 'Help and settings', key: 'f1' });
  assert.ok(app.commands.has('dialog.help'));
  assert.ok(app.bindings().some((one) => one.command === 'dialog.help'));
  app.run('dialog.help');
  assert.equal(app.dialogs.open, 'help');
  remove();
  assert.equal(app.commands.has('dialog.help'), false);
  assert.equal(app.dialogs.open, null);
});

test('a settings page shows the section asked for, else its first, and each section has an address under the page', () => {
  const sections = [{ id: 'settings' }, { id: 'keys' }, { id: 'about' }];
  assert.equal(sectionChosen(sections, 'keys')?.id, 'keys');
  assert.equal(sectionChosen(sections, 'gone')?.id, 'settings');
  assert.equal(sectionChosen(sections, null)?.id, 'settings');
  assert.equal(sectionChosen([], 'keys'), null);
  assert.equal(sectionAddress('/settings', sections, 'settings'), '/settings', 'the first is the page itself');
  assert.equal(sectionAddress('/settings', sections, 'keys'), '/settings/keys');
  assert.equal(sectionAddress('/settings/', sections, 'about'), '/settings/about');
  assert.equal(sectionAddress('/settings', sections, 'gone'), '/settings');
  assert.equal(sectionAddress('/settings', [{ id: 'a b' }, { id: 'c/d' }], 'c/d'), '/settings/c%2Fd');
});

test('a settings page lists its sections under their groups, each group where its first section comes, one of none alone', () => {
  const sections = [
    { id: 'look', group: 'You' },
    { id: 'tour' },
    { id: 'secrets', group: 'Security' },
    { id: 'keys', group: 'You' },
    { id: 'about' },
  ];
  assert.deepEqual(
    sectionGroups(sections).map((one) => [one.group, one.sections.map((each) => each.id)]),
    [
      ['You', ['look', 'keys']],
      [null, ['tour']],
      ['Security', ['secrets']],
      [null, ['about']],
    ],
  );
  assert.deepEqual(
    sectionsListed(sections).map((one) => one.id),
    ['look', 'keys', 'tour', 'secrets', 'about'],
  );
  assert.deepEqual(sectionGroups([]), []);
});

test('a dialog opened over another is the one Esc is for, and stands over all that are open', () => {
  const opened = (inside: OpenDialog | null = null, over = 0): OpenDialog => ({ inside, over });
  const first = opened();
  let open = openedOver([], first);
  assert.equal(heightOver([], null), 0);
  const inner = opened(first, heightOver(open, first));
  open = openedOver(open, inner);
  assert.equal(inner.over, 1);
  assert.equal(open.at(-1), inner);
  const question = opened(null, heightOver(open, null));
  open = openedOver(open, question);
  assert.equal(question.over, 2, 'one asked from the inner one, though drawn in neither');
  assert.equal(open.at(-1), question);
  assert.equal(heightOver([question], null), 3, 'the others closed, still over the one that is left');
});

test('a dialog already open in one that opens with it stays over it', () => {
  const outer: OpenDialog = { inside: null, over: 0 };
  const inner: OpenDialog = { inside: outer, over: heightOver([], outer) };
  const deepest: OpenDialog = { inside: inner, over: heightOver([], inner) };
  assert.deepEqual([inner.over, deepest.over], [1, 2]);
  // What is inside is told of first, as it is drawn first.
  const open = openedOver(openedOver(openedOver([], deepest), inner), outer);
  assert.deepEqual(open, [outer, inner, deepest]);
});

const target = (tagName: string) => ({ tagName, closest: (selector: string) => selector.split(', ').includes(tagName.toLowerCase()) ? {} : null }) as Element;

test('an app without a template can leave boxes, selects and a button’s Space alone', () => {
  const app = new MoonGlass(dock(group('main', [])));
  let heard = 0;
  app.commands.add({ id: 'edit', name: 'Edit', run: () => { heard++; } });
  app.keymaps.add({ id: 'editing', bindings: ['f2', 'space'].map(keys => ({ keys, command: 'edit', context: 'not-typing', layer: 'builtin' })) });
  assert.ok(app.press('f2', target('MAIN')));
  assert.ok(app.press('space', target('MAIN')));
  assert.ok(!app.press('f2', target('INPUT')));
  assert.ok(!app.press('f2', target('SELECT')));
  assert.ok(!app.press('space', target('BUTTON')));
  assert.equal(heard, 2);
  const own = { id: 'not-typing', name: 'Only when ready', depth: 2, applies: () => false };
  app.contexts.add(own);
  assert.equal(app.contexts.get(own.id), own);
  assert.ok(!app.press('f2', target('MAIN')));
});

test('dialog shortcuts heard in 0.364.0 still switch dialogs from buttons and boxes', () => {
  const app = new MoonGlass(dock(group('main', [])));
  app.dialogs.add({ id: 'help', title: 'Help', key: 'f1' });
  app.dialogs.add({ id: 'settings', title: 'Settings', key: 'ctrl+,' });
  app.dialogs.add({ id: 'yard', title: 'Yard settings', key: 'ctrl+alt+y' });
  app.dialogs.add({ id: 'other', title: 'Other', key: 'shift+f24' });
  app.dialogs.add({ id: 'modified', title: 'Modified', key: 'ctrl+f1' });
  const before = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { querySelectorAll: () => [{}] } });
  try {
    for (const binding of app.bindings().filter(one => one.command?.startsWith('dialog.'))) {
      const id = binding.command!.slice(7);
      const from = id === 'help' ? 'settings' : 'help';
      for (const tag of ['BUTTON', 'INPUT']) {
        app.dialogs.show(from);
        // In 0.364.0 only Ctrl, Alt or Command shortcuts reached the app from a box.
        const heard = tag === 'BUTTON' || /^(ctrl|alt|meta)\+/.test(binding.keys);
        assert.equal(app.press(binding.keys, target(tag)), heard, binding.keys + ' on ' + tag);
        assert.equal(app.dialogs.open, heard ? id : from);
        app.dialogs.show(id);
        assert.ok(app.press(binding.keys, target(tag)), "a dialog’s own key can still close it");
        assert.equal(app.dialogs.open, null);
      }
    }
  } finally {
    if (before) Object.defineProperty(globalThis, 'document', before);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
