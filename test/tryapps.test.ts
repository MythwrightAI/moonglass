import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const version = JSON.parse(execFileSync('git', ['show', commit + ':package.json'], { cwd: root, encoding: 'utf8' })).version;
const pin = `commit = "${commit}"\nmoonglass = "${version}"\n`;
const update = await import(new URL('../scripts/update.mjs', import.meta.url).href);
const notes = await import(new URL('../scripts/updates.mjs', import.meta.url).href);
// The apps here are pinned to HEAD, so a note not committed yet would count as work of theirs.
const ownNotesOnly = (kit: string) => {
  for (const name of readdirSync(join(kit, 'updates'))) if (/^\d.*\.json$/.test(name)) rmSync(join(kit, 'updates', name));
};
const going = { id: 'closing', kind: 'going', after: '2030-02-01', says: 'Open will go.', decide: 'Leave it out.',
  kept: ['kept/checked-with.toml'], typescript: { find: { refuse: ['src/preact/tree.tsx#TreeProps.open'] } } };
// These invented ids belong to releases outside the real changelog.
const note = { file: '0.99999.0.json', version: '0.99999.0', changes: [going] };

test('going survives the commit until withdrawn', () => {
  const held = { reached: () => true, noted: () => ['closing'] };
  assert.equal(notes.updatesFor([note], commit, null, held).length, 1);
  const withdrawn = { commit, says: 'Kept.' };
  assert.equal(notes.updatesFor([{ ...note, changes: [{ ...going, withdrawn }] }], commit, null, held).length, 0);
});

test('missing target needs a later gone for that name', () => {
  const missing = { ...note, changes: [{ ...going, typescript: { find: { refuse: ['src/preact/tree.tsx#TreeProps.lost'] } } }] };
  const gone = { file: '0.99999.1.json', version: '0.99999.1', changes: [{ ...going, kind: 'gone', id: 'closed', typescript: { find: { itself: ['lost'] } } }] };
  const versions = [note.version, gone.version];
  assert.match(notes.faultsOf([missing], versions).join(), /lost.*gone/);
  assert.deepEqual(notes.faultsOf([missing, gone], versions), []);
});

for (const passed of [false, true]) test('going through the last day, commit already held = ' + passed, async () => {
  const updates = [{ ...note, commit: passed ? commit : undefined }];
  const lines = new Map([['checked-with.toml', pin], ['tsconfig.json', read('updates/kept/tsconfig.json')],
    ['app.ts', "import type { TreeProps } from 'moonglass/preact/tree.tsx';\nexport const tree: Partial<TreeProps> = { open: [] };"]]);
  const look = (today: string) => update.look(root, { lines, today, updates });
  const first = await look('2030-01-31');
  assert.deepEqual(first.unsettled, []);
  assert.match(update.report(first), /Going after 2030-02-01/);
  assert.equal(update.leftOf(first).length, 0);
  const mark = first.changes[0].places[0].mark;
  lines.set('checked-with.toml', pin + '[settled]\n"' + mark + '" = "later"');
  assert.equal((await look(going.after)).changes[0].places[0].settled, 'later');
  const late = await look('2030-02-02');
  assert.equal(update.leftOf(late).length, 1);
  assert.doesNotMatch(update.report(late), /settled in checked-with|why it is right/);
  assert.match(update.report(late), /must be changed[\s\S]*1 place left/);
  lines.set('app.ts', lines.get('app.ts')!.replace('open: []', ''));
  for (const day of ['2030-01-31', '2030-02-02']) {
    const none = await look(day);
    assert.deepEqual(none.changes, []);
    assert.equal(update.leftOf(none).length, 0);
  }
});

test('try three apps, remove open in a copy, move the fault and restore it', () => {
  mkdirSync(join(root, 'test/out'), { recursive: true });
  const parent = mkdtempSync(join(root, 'test/out/try-'));
  const kit = join(parent, 'moonglass');
  try {
    for (const file of ['scripts', 'src', 'updates', 'package.json']) cpSync(join(root, file), join(kit, file), { recursive: true });
    symlinkSync(join(root, 'node_modules'), join(kit, 'node_modules'), 'dir');
    mkdirSync(join(kit, 'starter'));
    for (const file of readdirSync(join(root, 'starter')).filter(name => /\.tsx?$/.test(name)))
      writeFileSync(join(kit, 'starter', file), read('starter/' + file).replaceAll('../src/', 'moonglass/'));
    execFileSync(process.execPath, ['scripts/panel.mjs', 'new', 'stock-room', '--app', '--to', '../first'], { cwd: kit });
    for (const folder of ['starter', '../first']) {
      writeFileSync(join(kit, folder, 'tsconfig.json'), read('updates/kept/tsconfig.json'));
      writeFileSync(join(kit, folder, 'checked-with.toml'), pin + (folder === 'starter' ? '' : 'at = "../moonglass"\n'));
    }
    const run = (...args: string[]) => {
      const result = spawnSync(process.execPath, ['scripts/tryapps.mjs', '--json', ...args], { cwd: kit, encoding: 'utf8' });
      assert.ok(result.stdout, result.stderr);
      return { status: result.status, ...JSON.parse(result.stdout) };
    };
    const original = readFileSync(join(kit, 'starter/main.tsx'), 'utf8');
    const apps = run('starter', '../first', 'updates/kept');
    assert.equal(apps.status, 1, JSON.stringify(apps.apps.map((app: { unsettled: string[] }) => app.unsettled)));
    assert.equal(apps.apps.length, 3);
    assert.ok(apps.apps[2].faults.some((fault: { version: string }) => fault.version));
    assert.equal(run('starter', '--last', 'starter/history').status, 2);
    ownNotesOnly(kit);
    const first = join(parent, 'first');
    const check = () => spawnSync(process.execPath, ['scripts/update.mjs', first], { cwd: kit, encoding: 'utf8' });
    writeFileSync(join(kit, 'updates/0.363.0.json'), JSON.stringify({
      version: '0.363.0', changes: [{ ...going, kind: 'choice', typescript: { find: { whole: true } } }],
    }));
    const record = join(first, 'checked-with.toml');
    assert.equal(check().status, 1);
    writeFileSync(record, pin + 'at = "../moonglass"\n[settled]\n"closing" = "the new"');
    const clean = check();
    assert.equal(clean.status, 0, clean.stdout);
    const states = join(first, 'states.ts');
    const originalStates = readFileSync(states, 'utf8');
    writeFileSync(states, originalStates + '\nconst wrong: number = "text";');
    const brokenState = check();
    assert.equal(brokenState.status, 2);
    assert.match(brokenState.stdout, /1 faults.*states.ts:/);
    writeFileSync(states, originalStates);
    ownNotesOnly(kit);
    // Before the bench existed, the historical compile must still lack its types.
    writeFileSync(join(first, 'checked-with.toml'), 'commit = "abca0ac"\nmoonglass = "0.202.0"\nat = "../moonglass"');
    const old = spawnSync(process.execPath, ['scripts/update.mjs', first, '--write'], { cwd: kit, encoding: 'utf8' });
    assert.equal(old.status, 2);
    assert.match(old.stdout, /old compile failed at states.ts:.*TS2307.*bench\/state/);
    const tree = 'src/preact/tree.tsx';
    writeFileSync(join(kit, tree), read(tree).replace('open?: readonly string[];', ''));
    const again = () => run('missing', 'starter', '--last', 'last.json');
    const broken = again();
    assert.equal(broken.status, 2);
    assert.equal(broken.first, true);
    assert.equal(broken.apps[0].status, 2);
    assert.equal(broken.apps[1].status, 2);
    assert.equal(readFileSync(join(kit, 'starter/main.tsx'), 'utf8'), original);
    assert.equal(broken.new.length, 1);
    assert.equal(broken.new[0].version, null);
    const file = join(kit, 'starter/main.tsx');
    writeFileSync(file, '\n' + readFileSync(file, 'utf8'));
    const same = again();
    assert.equal(same.new.length, 0);
    assert.equal(same.gone.length, 0);
    assert.equal(same.standing, 1);
    assert.equal(same.apps[1].faults.length, 1);
    writeFileSync(join(kit, tree), read(tree));
    assert.equal(again().gone.length, 1);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

function smallApp() {
  mkdirSync(join(root, 'test/out'), { recursive: true });
  const kit = mkdtempSync(join(root, 'test/out/night-'));
  for (const dir of ['src', 'scripts', 'updates', 'package.json']) cpSync(join(root, dir), join(kit, dir), { recursive: true });
  ownNotesOnly(kit);
  symlinkSync(join(root, 'node_modules'), join(kit, 'node_modules'), 'dir');
  const app = join(kit, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'checked-with.toml'), pin);
  writeFileSync(join(app, 'tsconfig.json'), read('updates/kept/tsconfig.json'));
  const run = (...options: string[]) => {
    const ran = spawnSync(process.execPath, ['scripts/tryapps.mjs', app, '--last', 'last.json', ...options], { cwd: kit, encoding: 'utf8' });
    assert.ok(ran.stdout, ran.stderr);
    return ran.stdout;
  };
  return { kit, app, run };
}

test('a type named by its module stays the same on two nights', t => {
  const { kit, app, run } = smallApp();
  t.after(() => rmSync(kit, { recursive: true, force: true }));
  writeFileSync(join(app, 'own.ts'), `import type * as tree from 'moonglass/core/tree.ts';
interface TreeNode { id: string; name: string }
const mine: TreeNode = { id: 'a', name: 'A' };
export const its: tree.TreeNode = mine;`);
  const file = 'src/core/tree.ts';
  writeFileSync(join(kit, file), read(file).replace('export interface TreeNode {', 'export interface TreeNode { must: string;'));
  const first = run(), second = run();
  assert.match(second, /0 new, 0 gone, 1 standing/);
  assert.doesNotMatch(second, /own.ts/);
  assert.match(first, /import\("moonglass\/src\/core\/tree"\)/);
  assert.ok(first.includes(app + '  own.ts'));
  assert.equal(first.match(/own.ts/g)?.length, 1);
  assert.match(first, /  1 fault since/);
});

test('a warning becomes work once and another place disappears without a compiler fault', t => {
  const { kit, app, run } = smallApp();
  t.after(() => rmSync(kit, { recursive: true, force: true }));
  const file = join(app, 'own.ts');
  const source = "import type { TreeProps } from 'moonglass/preact/tree.tsx';\nexport const tree: Partial<TreeProps> = { open: [] };";
  writeFileSync(file, source + '\n// old-setting');
  const warn = (after: string) => writeFileSync(join(kit, 'updates/0.363.0.json'), JSON.stringify({
    version: '0.363.0', changes: [{ ...going, after }, { ...going, id: 'setting', kind: 'means', typescript: { find: { words: ['old-setting'] } } }],
  }));
  warn('2999-01-01');
  const night = () => JSON.parse(run('--json'));
  const first = night();
  assert.deepEqual(first.new.map((one: { type: string }) => one.type).sort(), ['going', 'left']);
  assert.equal(JSON.parse(readFileSync(join(kit, 'last.json'), 'utf8')).form, 1);
  warn('2000-01-01');
  writeFileSync(file, source);
  const next = night();
  assert.equal(next.new.length, 1);
  assert.equal(next.new[0].type, 'left');
  assert.equal(next.new[0].version, '0.363.0');
  assert.equal(next.gone.length, 2);
  assert.equal(night().new.length, 0);
});

test('history errors name the file and give a remedy', t => {
  const { kit, run } = smallApp();
  t.after(() => rmSync(kit, { recursive: true, force: true }));
  for (const text of ['{"form":', '{"form":2}']) {
    writeFileSync(join(kit, 'last.json'), text);
    assert.match(JSON.parse(run('--json')).error, /last.json.*restore|last.json.*choose/i);
    assert.equal(readFileSync(join(kit, 'last.json'), 'utf8'), text);
  }
});

test('a trial follows imports inside the kit alone and leaves its faults there', async t => {
  const { kit } = smallApp();
  t.after(() => rmSync(kit, { recursive: true, force: true }));
  const local = await import(pathToFileURL(join(kit, 'scripts/update.mjs')).href);
  const lines = new Map([['checked-with.toml', pin], ['tsconfig.json', read('updates/kept/tsconfig.json')],
    ['main.ts', "import { value } from './moonglass/tools/start.ts'; const n: number = value;"]]);
  mkdirSync(join(kit, 'tools'));
  writeFileSync(join(kit, 'tools/start.ts'), "export { value } from './next.ts'; const bad: number = false;");
  writeFileSync(join(kit, 'tools/next.ts'), 'export const value = "text";');
  const outside = join(kit, '../outside-' + process.pid + '.ts');
  writeFileSync(outside, 'export const value = 1;');
  t.after(() => rmSync(outside));
  symlinkSync(outside, join(kit, 'tools/link.ts'));
  const trial = { now: { met: false, said: [] as { code: string }[] } };
  const look = () => local.look(kit, { lines, updates: [], trial });
  await look();
  assert.equal(trial.now.met, true);
  assert.deepEqual(trial.now.said.map(one => one.code), ['TS2322']);
  lines.set('main.ts', `import { value } from './moonglass/../outside-${process.pid}.ts'; import { value as v } from './moonglass/tools/link.ts';`);
  await look();
  assert.deepEqual(trial.now.said.map(one => one.code), ['TS2307', 'TS2307']);
  await assert.rejects(local.typed(kit, lines, 'moonglass', new Map([['../overwrite.ts', '']])), /Outside/);
});

test('the write summary and foot count choices and their uses alike', () => {
  const said = { written: [], unsettled: [], changes: [{ id: 'one', kind: 'choice', places: [{}, {}] }] };
  assert.equal(update.leftOf(said).length, 2);
  assert.equal(update.report(said).match(/1 choice, at 2 places/g)?.length, 2);
});
