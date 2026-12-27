import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { layoutOf, optionsOf, readLayout, startingDock } from '../src/core/templates.ts';
import type { TemplateInfo } from '../src/core/templates.ts';
import { close, dock, fold, group, groupOf } from '../src/core/dock.ts';

function notebook(ids: string[]) {
  const app = new MoonGlass(dock(group('main', ids)));
  for (const id of ids) app.views.add({ id, title: id, stays: id === 'notes', body: { kind: 'custom', component: null } });
  return app;
}

for (const ids of [['notes'], ['notes', 'more']]) {
  test('every command leaves Notes open and unfolded with ' + ids.join(', '), () => {
    const app = notebook(ids);
    for (const command of app.commands.list()) {
      app.run(command.id);
      const holder = groupOf(app.dock.root, 'notes');
      assert.ok(holder && !holder.folded, command.name);
    }
    assert.equal(app.closeTab('notes'), false);
    app.toggleView('notes');
    assert.equal(groupOf(app.dock.root, 'notes')?.active, 'notes');
  });
}

for (const act of ['toggleView', 'openView'] as const) {
  test(act + ' shows the tab inside a folded group', () => {
    const app = notebook(['one', 'two']);
    app.foldGroup('main');
    app[act]('two');
    const holder = groupOf(app.dock.root, 'two');
    assert.ok(holder && !holder.folded && holder.active === 'two');
  });
}

const info: TemplateInfo = {
  id: 'book', name: 'Book', description: '', words: [], chrome: { bar: true }, defaults: {},
  panels: [
    { id: 'notes', home: 'main', title: 'Notes', kind: 'list', stays: true },
    { id: 'more', home: 'main', title: 'More', kind: 'list' },
  ],
  dock: () => fold(dock(group('main', ['notes', 'more'])), 'main'),
};

test('the options and the starting dock keep Notes unfolded', () => {
  const { options } = optionsOf(info, { panels: ['more'] });
  assert.deepEqual(options.panels, ['more', 'notes']);
  const holder = groupOf(startingDock(info, { panels: ['more'] }).root, 'notes');
  assert.ok(holder && !holder.folded);
});

test('a layout can lack even the only panel that stays', () => {
  const empty = close(dock(group('main', ['notes'])), 'notes');
  for (const state of [empty, info.dock({}), close(info.dock({}), 'notes')]) {
    const holder = groupOf(readLayout(layoutOf(info.id, state), info.id, info.panels).root, 'notes');
    assert.ok(holder && !holder.folded);
  }
});

test('going to another place in the tab leaves Notes available', () => {
  const app = notebook(['notes']);
  app.views.add({ id: 'more', title: 'More', body: { kind: 'custom', component: null } });
  app.places.mode = 'in-place';
  app.openView('more');
  assert.ok(groupOf(app.dock.root, 'notes'));
  assert.equal(app.places.showing(), 'more');
  assert.equal(app.places.step(-1), true);
  assert.equal(app.places.showing(), 'notes');
  assert.equal(app.places.step(1), true);
  assert.ok(groupOf(app.dock.root, 'notes'));
});

test('a closed view opened in place unfolds the group too', () => {
  const app = notebook(['one', 'two']);
  app.places.mode = 'in-place';
  app.closeTab('two');
  app.foldGroup('main');
  app.openView('two');
  const holder = groupOf(app.dock.root, 'two');
  assert.ok(holder && !holder.folded && holder.active === 'two');
});

test('Close the others skips Notes and carries on, and moving Notes unfolds its destination', () => {
  const app = notebook(['one', 'notes', 'two']);
  const line = app.menus.get('mg.tab')!.items('one').find(item => item.id === 'close-others');
  assert.ok(line && 'run' in line && line.run);
  line.run();
  assert.deepEqual(groupOf(app.dock.root, 'one')?.tabs, ['one', 'notes']);
  app.moveTab('notes', 'main', 'right', undefined);
  app.foldGroup('main');
  app.moveTab('notes', 'main', 'center', undefined);
  assert.equal(groupOf(app.dock.root, 'notes')?.folded, false);
});
