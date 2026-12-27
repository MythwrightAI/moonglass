import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { close, dock, group, groupOf, split } from '../src/core/dock.ts';
import { panel } from '../src/core/immediate.ts';

const made = () => {
  const app = new MoonGlass(dock(split('s', 'row', { ratio: 0.5 }, group('left', ['photo']), group('right', ['adjust', 'properties']))));
  for (const id of ['photo', 'adjust', 'properties']) app.views.add({ id, title: id, body: { kind: 'immediate', panel: panel(id, () => {}) } });
  return app;
};

test('a tool registered is given a command that chooses it, and its key in the built-in layer', () => {
  const app = made();
  app.tools.add({ id: 'crop', name: 'Crop', key: 'C' });
  assert.ok(app.commands.has('tool.crop'));
  assert.equal(app.tool, null);
  assert.ok(app.press('c', null));
  assert.equal(app.tool, 'crop');
  assert.deepEqual(app.bindings().filter((one) => one.command === 'tool.crop'), [{ keys: 'c', command: 'tool.crop', context: 'anywhere', layer: 'builtin' }]);
});

test("a tool's command the app registered itself is kept, and a tool taken away takes its command with it", () => {
  const app = made();
  let ran = 0;
  app.commands.add({ id: 'tool.heal', name: 'Heal, my way', run: () => void (ran += 1) });
  const removeHeal = app.tools.add({ id: 'heal', name: 'Heal' });
  app.run('tool.heal');
  assert.equal(ran, 1);
  const removeCrop = app.tools.add({ id: 'crop', name: 'Crop' });
  app.useTool('crop');
  removeCrop();
  assert.equal(app.commands.has('tool.crop'), false);
  assert.equal(app.tool, null, 'a tool taken away is no longer chosen');
  removeHeal();
  assert.ok(app.commands.has('tool.heal'), "the app's own command stays");
});

test('entering a context brings forward the views that name it, opening one that was closed', () => {
  const app = made();
  app.views.add({ id: 'properties', title: 'Properties', body: { kind: 'immediate', panel: panel('p', () => {}) }, forward: ['crop'] });
  assert.equal(groupOf(app.dock.root, 'adjust')!.active, 'adjust');
  app.enter('crop');
  assert.equal(groupOf(app.dock.root, 'properties')!.active, 'properties');
  app.leave('crop');
  app.setDock((was) => close(was, 'properties'));
  app.enter('crop');
  const back = groupOf(app.dock.root, 'properties')!;
  assert.deepEqual([back.id, back.active], ['right', 'properties'], 'opened where it was closed from, and shown');
});

test("a context the app entered is heard by the keymap, and only while it is in it", () => {
  const app = made();
  let done = 0;
  app.commands.add({ id: 'crop.done', name: 'Finish cropping', run: () => void (done += 1) });
  app.keymaps.add({ id: 'k', bindings: [{ keys: 'enter', command: 'crop.done', context: 'crop', layer: 'builtin' }] });
  assert.equal(app.press('enter', null), false);
  app.enter('crop');
  assert.ok(app.contextsAt(null).has('crop'));
  assert.ok(app.press('enter', null));
  app.leave('crop');
  assert.equal(app.press('enter', null), false);
  assert.equal(done, 1);
});

test('the binding a press ran is handed back, with what its release runs', () => {
  const app = made();
  app.commands.add({ id: 'before.on', name: 'Before', run: () => {} });
  app.keymaps.add({ id: 'k', bindings: [{ keys: '\\', command: 'before.on', up: 'before.off', context: 'anywhere', layer: 'builtin' }] });
  assert.equal(app.pressed('\\', null)?.up, 'before.off');
  assert.equal(app.pressed('x', null), null);
});

test('a surface loaded on demand begins loading when first shown, and is told the size it missed', async () => {
  const told: string[] = [];
  const { lazySurface } = await import('../src/core/surfaces.ts');
  const into = { replaceChildren: () => told.push('cleared') } as unknown as HTMLElement;
  const real = () => ({ resize: (w: number) => told.push(`resize ${w}`), shown: (on: boolean) => told.push(`shown ${on}`), dispose: () => told.push('disposed') });
  let loads = 0;
  const surface = lazySurface(async () => {
    loads += 1;
    return real;
  })(into);
  surface.shown(false);
  surface.resize(640, 480, 1);
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(loads, 0, 'a hidden tab loads nothing');
  surface.shown(true);
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(loads, 1);
  assert.deepEqual(told, ['cleared', 'resize 640', 'shown true']);
  surface.dispose();
  assert.equal(told.at(-1), 'disposed');
});

test('a surface loaded on demand and taken down before it loaded is never made', async () => {
  const { lazySurface } = await import('../src/core/surfaces.ts');
  const made: string[] = [];
  const into = { replaceChildren: () => made.push('cleared') } as unknown as HTMLElement;
  const early = lazySurface(async () => () => ({ resize() {}, shown() {}, dispose() {} }))(into);
  early.resize(10, 10, 1);
  early.dispose();
  await new Promise((done) => setTimeout(done, 0));
  assert.deepEqual(made, []);
});

test('a rail hears a panel put away or restored by the room changing, once per change', () => {
  const app = made();
  const seen: (string | undefined)[] = [];
  app.listen(() => seen.push(app.away.get('photo')));
  app.setAway(new Map([['photo', 's']]));
  app.setAway(new Map([['photo', 's']]));
  app.shownAway = 's';
  app.setAway(new Map());
  assert.deepEqual(seen, ['s', undefined]);
  assert.equal(app.shownAway, null);
});
