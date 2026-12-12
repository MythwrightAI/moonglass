import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group, groupOf, open } from '../src/core/dock.ts';
import type { Extension, TurnedOn } from '../src/core/extensions.ts';
import { memoryStore } from '../src/core/extensions.ts';
import type { FileSource } from '../src/core/files.ts';
import { savingText, textOf } from '../src/core/files.ts';
import { panel } from '../src/core/immediate.ts';
import { localFiles } from '../src/core/localfiles.ts';
import type { LocalHost, Picked } from '../src/core/localfiles.ts';

const made = () => new MoonGlass(dock(group('main', [])));

const source = (id: string): FileSource => ({
  id,
  name: 'Elsewhere',
  list: async () => [],
  open: async (entry) => ({ entry, content: new Blob(['x']) }),
  save: async (saving) => ({ id: 'n', name: saving.name, source: id }),
});

/** An extension that adds one of everything it may, and asks for a token. */
const everything = (overrides: Partial<Extension> = {}, more?: (on: TurnedOn) => void): Extension => ({
  id: 'elsewhere',
  name: 'Elsewhere',
  summary: 'Files kept elsewhere.',
  needs: { origins: ['https://elsewhere.example'], permissions: ['files.read', 'files.write'], asks: [{ id: 'token', label: 'an access token', secret: true }, { id: 'region', label: 'a region' }] },
  turnOn(on) {
    on.command({ id: 'elsewhere.sync', name: 'Elsewhere: sync', run: () => {} });
    on.keys([{ keys: 'alt+e', command: 'elsewhere.sync', context: 'anywhere' }]);
    on.view({ id: 'elsewhere.browser', title: 'Elsewhere', body: { kind: 'immediate', panel: panel('Elsewhere', () => {}) } });
    on.setting({ id: 'elsewhere.depth', name: 'Depth', init: 2, min: 1, max: 5 });
    on.fileSource(source('elsewhere'));
    more?.(on);
  },
  ...overrides,
});

const GIVEN = { token: 'secret-1', region: 'north' };

test('an extension is off until it is turned on, and turning it on adds its command, keys, view, setting and file source', async () => {
  const app = made();
  app.extensions.available.add(everything());
  assert.equal(app.extensions.state('elsewhere').status, 'off');
  assert.equal(app.commands.has('elsewhere.sync'), false, 'offered is not on');
  await app.extensions.turnOn('elsewhere', GIVEN);
  assert.equal(app.extensions.isOn('elsewhere'), true);
  assert.ok(app.commands.has('elsewhere.sync'));
  assert.ok(app.press('alt+e', null), 'its keys are heard');
  assert.equal(app.bindings().find((one) => one.command === 'elsewhere.sync')?.layer, 'package', 'in the package layer, under the person’s own');
  assert.ok(app.views.has('elsewhere.browser') && app.commands.has('view.open.elsewhere.browser'));
  assert.equal(app.settings.get('elsewhere.depth')?.owner, 'elsewhere');
  assert.equal(app.settingValues.get('elsewhere.depth'), 2);
  assert.deepEqual(app.fileSources.list().map((one) => one.id), ['local', 'elsewhere']);
});

test('turning an extension off takes away everything it added, its open tab included, and leaves the rest', async () => {
  const app = made();
  app.extensions.available.add(everything());
  await app.extensions.turnOn('elsewhere', GIVEN);
  app.setDock((was) => open(was, 'elsewhere.browser', 'main'));
  assert.ok(groupOf(app.dock.root, 'elsewhere.browser'));
  const commands = app.commands.list().length;
  app.extensions.turnOff('elsewhere');
  assert.equal(app.extensions.state('elsewhere').status, 'off');
  for (const [what, gone] of [
    ['command', !app.commands.has('elsewhere.sync')],
    ['keys', !app.bindings().some((one) => one.command === 'elsewhere.sync')],
    ['view', !app.views.has('elsewhere.browser')],
    ['view command', !app.commands.has('view.open.elsewhere.browser')],
    ['tab', !groupOf(app.dock.root, 'elsewhere.browser')],
    ['setting', !app.settings.has('elsewhere.depth')],
    ['file source', !app.fileSources.has('elsewhere')],
  ] as const) assert.ok(gone, `its ${what} is gone`);
  assert.equal(app.commands.list().length, commands - 2);
  assert.ok(app.fileSources.has('local') && app.commands.has('tabs.next'), 'what the app had stays');
});

test('turning one on without what it asks for is refused with a sentence naming it, and adds nothing', async () => {
  const app = made();
  app.extensions.available.add(everything({ needs: { ...everything().needs, asks: [{ id: 'token', label: 'an access token', hint: 'make one in its settings.' }] } }));
  await assert.rejects(app.extensions.turnOn('elsewhere', { token: '  ' }), { message: 'Elsewhere needs an access token before it can be turned on: make one in its settings.' });
  assert.equal(app.extensions.state('elsewhere').status, 'off');
  assert.equal(app.extensions.state('elsewhere').said, 'Elsewhere needs an access token before it can be turned on: make one in its settings.');
  assert.equal(app.commands.has('elsewhere.sync'), false);
  await assert.rejects(app.extensions.turnOn('nowhere'), /no extension "nowhere"/);
});

test("an ask's own check refuses a value that will not do, with its sentence", async () => {
  const app = made();
  const check = (value: string) => (value.startsWith('tok_') ? null : 'An access token begins with tok_: copy the whole of it.');
  app.extensions.available.add(everything({ needs: { ...everything().needs, asks: [{ id: 'token', label: 'an access token', check }] } }));
  await assert.rejects(app.extensions.turnOn('elsewhere', { token: 'abc' }), { message: 'An access token begins with tok_: copy the whole of it.' });
  await app.extensions.turnOn('elsewhere', { token: 'tok_1' });
  assert.ok(app.extensions.isOn('elsewhere'));
});

test('a contribution not named under the extension’s id, or one that is taken, is refused, and what came before it is taken away', async () => {
  const app = made();
  app.extensions.available.add(everything({}, (on) => on.command({ id: 'sync', name: 'Sync', run: () => {} })));
  await assert.rejects(app.extensions.turnOn('elsewhere', GIVEN), { message: 'Elsewhere could not be turned on: Elsewhere\'s command "sync" is not named under its id: call it "elsewhere.sync".' });
  assert.equal(app.extensions.state('elsewhere').status, 'failed');
  assert.equal(app.commands.has('elsewhere.sync'), false, 'rolled back');
  assert.equal(app.fileSources.has('elsewhere'), false);
  app.commands.add({ id: 'other.thing', name: 'Other', run: () => {} });
  app.extensions.available.add(everything({ id: 'other', name: 'Other', turnOn: (on) => on.command({ id: 'other.thing', name: 'Mine now', run: () => {} }) }));
  await assert.rejects(app.extensions.turnOn('other', GIVEN), /"other.thing" is taken/);
  assert.equal(app.commands.get('other.thing')?.name, 'Other', 'what was there is not replaced');
});

test('an extension reaches only the origins it said it needs, and nothing once it is off', async () => {
  const app = made();
  const reached: string[] = [];
  app.extensions.useFetch(async (input) => {
    reached.push(String(input));
    return new Response('{}');
  });
  let handed: TurnedOn | null = null;
  app.extensions.available.add(everything({}, (on) => (handed = on)));
  await app.extensions.turnOn('elsewhere', GIVEN);
  const on = handed as unknown as TurnedOn;
  await on.fetch('https://elsewhere.example/v1/files');
  await assert.rejects(on.fetch('https://tracker.example/collect'), { message: 'Elsewhere may reach only https://elsewhere.example; https://tracker.example is not among the origins it said it needs.' });
  app.extensions.turnOff('elsewhere');
  await assert.rejects(on.fetch('https://elsewhere.example/v1/files'), { message: 'Elsewhere is off: turn it on again to use it.' });
  assert.throws(() => on.command({ id: 'elsewhere.late', name: 'Late', run: () => {} }), /is off/);
  assert.deepEqual(reached, ['https://elsewhere.example/v1/files']);
});

test('a file source needs files.read, and without files.write it is registered with no way to save', async () => {
  const app = made();
  app.extensions.available.add(everything({ needs: { permissions: [] } }));
  await assert.rejects(app.extensions.turnOn('elsewhere'), /has to say it needs the files.read permission/);
  app.extensions.available.add(everything({ needs: { permissions: ['files.read'] } }));
  await app.extensions.turnOn('elsewhere');
  const held = app.fileSources.get('elsewhere')!;
  assert.equal(held.save, undefined);
  assert.deepEqual(await held.list(), []);
});

test('what was given is kept, secrets left out; on the next visit one with every value kept comes back on, and one missing a secret stays off saying so', async () => {
  const store = memoryStore();
  const first = made();
  first.extensions.useStore(store);
  first.extensions.available.add(everything());
  first.extensions.available.add(everything({ id: 'plain', name: 'Plain', needs: { asks: [{ id: 'region', label: 'a region' }] }, turnOn: (on) => on.command({ id: 'plain.go', name: 'Go', run: () => {}, paletteOnly: true }) }));
  await first.extensions.turnOn('elsewhere', GIVEN);
  await first.extensions.turnOn('plain', { region: 'south' });
  assert.deepEqual(store.read(), { elsewhere: { given: { region: 'north' } }, plain: { given: { region: 'south' } } });

  const second = made();
  second.extensions.useStore(store);
  second.extensions.available.add(everything());
  second.extensions.available.add(everything({ id: 'plain', name: 'Plain', needs: { asks: [{ id: 'region', label: 'a region' }] }, turnOn: (on) => on.command({ id: 'plain.go', name: 'Go', run: () => {}, paletteOnly: true }) }));
  await second.extensions.restore();
  assert.ok(second.extensions.isOn('plain') && second.commands.has('plain.go'));
  assert.deepEqual(second.extensions.state('elsewhere'), { status: 'off', said: 'Elsewhere needs an access token before it can be turned on.' });
  second.extensions.turnOff('plain');
  assert.deepEqual(Object.keys(store.read()), ['elsewhere'], 'turned off is no longer kept as on');
});

test('an extension taken out of what is offered while it is on is turned off first', async () => {
  const app = made();
  const remove = app.extensions.available.add(everything());
  await app.extensions.turnOn('elsewhere', GIVEN);
  remove();
  assert.equal(app.commands.has('elsewhere.sync'), false);
  assert.equal(app.extensions.state('elsewhere').status, 'off');
});

test('a setting is its init until set; a value of the wrong kind, out of range or not a choice is refused with a sentence', () => {
  const app = made();
  app.settings.add({ id: 'look', name: 'Look', init: 'moon', choices: ['moon', 'calm'] });
  app.settings.add({ id: 'depth', name: 'Depth', init: 2, min: 1, max: 5 });
  assert.equal(app.settingValues.get('look'), 'moon');
  app.settingValues.set('look', 'calm');
  assert.equal(app.settingValues.get('look'), 'calm');
  assert.throws(() => app.settingValues.set('look', 'glow'), { message: '"Look" is one of moon, calm; "glow" is not among them.' });
  assert.throws(() => app.settingValues.set('depth', '3'), { message: '"Depth" takes a number, not text.' });
  assert.throws(() => app.settingValues.set('depth', 9), { message: '"Depth" is from 1 to 5; 9 is outside that.' });
  assert.throws(() => app.settingValues.set('nothing', 1), /register it before/);
});

/** A stand-in browser for the local source: files the person "picks", and what was downloaded. */
function standInHost(options: { writable: boolean; saveAs: boolean }) {
  const disk = new Map<string, string>([['plan.txt', 'six stations']]);
  const downloads: string[] = [];
  const picked = (name: string): Picked => ({
    name,
    type: 'text/plain',
    read: async () => new Blob([disk.get(name) ?? ''], { type: 'text/plain' }),
    write: options.writable ? async (content) => void disk.set(name, await content.text()) : undefined,
  });
  const host: LocalHost = {
    pick: async () => picked('plan.txt'),
    saveAs: options.saveAs ? async (name) => picked(`chosen-${name}`) : undefined,
    download: (name) => void downloads.push(name),
  };
  return { host, disk, downloads };
}

test('the local source opens a file picked, lists it, and saves it back in place where the browser allows', async () => {
  const { host, disk } = standInHost({ writable: true, saveAs: true });
  const local = localFiles(host);
  assert.deepEqual(await local.list(), []);
  const entry = (await local.pick!())!;
  assert.equal(entry.name, 'plan.txt');
  assert.deepEqual((await local.list()).map((one) => one.name), ['plan.txt']);
  const opened = await local.open(entry);
  assert.equal(await textOf(opened), 'six stations');
  await local.save!(savingText('seven stations', opened.entry));
  assert.equal(disk.get('plan.txt'), 'seven stations');
  const made = await local.save!(savingText('a new one', { name: 'new.txt' }));
  assert.equal(made?.name, 'chosen-new.txt');
  assert.equal(disk.get('chosen-new.txt'), 'a new one');
});

test('where the browser cannot write a file, the local source downloads it, and says a download cannot be opened again', async () => {
  const { host, downloads } = standInHost({ writable: false, saveAs: false });
  const local = localFiles(host);
  const entry = (await local.pick!())!;
  const saved = await local.save!(savingText('changed', entry));
  assert.deepEqual(downloads, ['plan.txt']);
  await assert.rejects(local.open(saved!), { message: '"plan.txt" was downloaded, and a browser cannot read a download back: pick it again from this computer.' });
});
