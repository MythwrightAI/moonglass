import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const root = mkdtempSync(join(tmpdir(), 'update-write-'));
const linked = root + '-linked';
test.after(() => { for (const one of [linked, root]) rmSync(one, { recursive: true, force: true }); });
const kept = (name: string) => readFileSync(join(import.meta.dirname, '../updates/kept', name), 'utf8');
const put = (name: string, text: string) => writeFileSync(join(root, name), text);
const get = (name: string) => readFileSync(join(root, name), 'utf8');
interface Place { file: string; line: number; mark: string; settled?: string; who: string; why?: string }
interface Result {
  changes: { id: string; places: Place[] }[];
  written: unknown[];
  status: number;
  unsettled: string[];
  left: number;
  faults: { file: string }[];
}
const run = (...args: string[]) => runAt(root, ...args);
function runAt(at: string, ...args: string[]): Result {
  const ran = spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/update.mjs'), at, '--json', ...args], { encoding: 'utf8' });
  assert.ok(ran.stdout, ran.stderr);
  return { status: ran.status, ...JSON.parse(ran.stdout) };
}
const pin = kept('checked-with.toml');
const path = "/* templates/kit.tsx */ import { keptStore } from 'moonglass/templates/kit.tsx';\nexport const bad: number = 'x';";
const mixed = "import { keptStore, type Menu } from 'moonglass/templates/kit.tsx';";
const names = "\uFEFFexport const ok = ':check_mark: :cross_mark:';\r\nexport const view = <p>:question_mark:</p>;\r\n";
const comment = "// ':check_mark:' mg-written-body-long mg-written-body2 Look: darker";
const lists = kept('a-list-in-hand-says-it-was-read.tsx');
const fixed = "export const old = ':locked:';";
put('tsconfig.json', kept('tsconfig.json'));
put('checked-with.toml', pin);
put('path.ts', path);
put('existing.ts', "export const title = 'Look: light', a: number = false;\nexport const b: number = false;");
put('quoted.ts', "declare function take(x: 'ok'): void; take(':check_mark:');");
const latin = Buffer.from("/* café :check_mark: */", 'latin1');
writeFileSync(join(root, 'old.css'), latin);
put('mixed.ts', mixed);
put('names.tsx', names);
chmodSync(join(root, 'names.tsx'), 0o750);
put('lists.tsx', lists);
put('fixed.ts', fixed);
for (const file of ['comment.ts', 'style.css', 'text.md', 'words.json']) put(file, file.endsWith('json') ? JSON.stringify(comment) : comment);
for (const dir of ['node_modules/hidden', 'moonglass']) {
  mkdirSync(join(root, dir), { recursive: true });
  put(dir + '/words.ts', fixed);
}
// Use the kit's dependencies for the compile.
const modules = join(import.meta.dirname, '../node_modules');
for (const name of ['@types', 'preact', 'three']) symlinkSync(join(modules, name), join(root, 'node_modules', name), 'dir');
symlinkSync(join(root, 'fixed.ts'), join(root, 'link.ts'));
mkdirSync(join(root, 'assets'));
put('assets/style.css', comment);
symlinkSync(join(root, 'assets'), join(root, 'styles'), 'dir');
symlinkSync(root, join(root, 'assets/back'), 'dir');
const places = (result: Result, id: string) => result.changes.find((one) => one.id === id)!.places;
const emoji = 'emoji-called-otherwise';
const before = run();
symlinkSync(root, linked, 'dir');
const through = runAt(linked);
const mark = places(before, emoji).find((one) => one.file === 'fixed.ts')!.mark;
const record = pin + '\n[settled]\n"' + mark + '" = "kept"\n';
put('checked-with.toml', record);
const original = get('names.tsx');
const after = run('--write');

test('looking leaves the bytes alone and ignores longer words at either end', () => {
  assert.equal(original, names);
  assert.deepEqual(places(before, 'written-body-gone'), []);
  assert.deepEqual(places(before, 'look-commands-say-theme').map(one => one.file), ['existing.ts']);
});
test('only a lone moved import changes, at its module string', () => {
  assert.equal(get('path.ts'), path.replace('moonglass/templates/kit.tsx', 'moonglass/core/kept.ts'));
  assert.equal(get('mixed.ts'), mixed);
  assert.equal(places(after, 'kept-store-moved')[0]!.who, 'person');
});
test('two names on one line and JSX text change, keeping BOM, mode and CRLF', () => {
  assert.equal(get('names.tsx'), names.replaceAll('_mark', ''));
  assert.equal(statSync(join(root, 'names.tsx')).mode & 0o777, 0o750);
  assert.equal(after.written.length, 6, after.unsettled.join('\n'));
  assert.ok(after.faults.some((one) => one.file === 'existing.ts'));
  assert.equal(after.status, 1, after.unsettled.join('\n'));
});
test('comments and non-code are listed for a person with a reason', () => {
  const left = places(after, emoji).filter((one) => !one.settled);
  assert.deepEqual(left.map((one) => one.file).sort(), ['assets/style.css', 'comment.ts', 'link.ts', 'old.css', 'style.css', 'styles/style.css', 'text.md', 'words.json']);
  assert.ok(left.every((one) => one.who === 'person' && one.why));
});
test('lists in hand and read over time both stay in the report and untouched', () => {
  assert.ok(after.written);
  assert.equal(get('lists.tsx'), lists);
  assert.deepEqual(places(after, 'a-list-in-hand-says-it-was-read').sort((a, b) => a.line - b.line).map((one) => one.who), ['line', 'line', 'line', 'line', 'person']);
});
test('settled names, links, dependencies, the kit and the record are left alone', () => {
  assert.equal(places(after, emoji).filter((one) => one.settled).length, 1);
  for (const file of ['fixed.ts', 'link.ts', 'node_modules/hidden/words.ts', 'moonglass/words.ts']) assert.equal(get(file), fixed);
  assert.equal(get('checked-with.toml'), record);
  assert.ok(!places(before, emoji).some((one) => one.file === 'moonglass/words.ts'));
});
test('standing faults below and beside a rename and one quoting it remain standing', () => {
  assert.match(get('existing.ts'), /Theme: light/, after.unsettled.join('\n'));
  assert.match(get('quoted.ts'), /take\(':check:'\)/);
  assert.equal(after.faults.filter(one => one.file === 'existing.ts').length, 2);
  assert.ok(after.faults.some(one => one.file === 'quoted.ts'));
  assert.ok(after.faults.some(one => one.file === 'path.ts'));
});
test('linked files and directories stay visible for review and cycles end', () => {
  for (const result of [before, after]) for (const name of ['link.ts', 'styles/style.css']) {
    const place = places(result, emoji).find(one => one.file === name);
    assert.equal(place?.who, 'person');
    assert.match(place?.why ?? '', /symbolic link/);
  }
});
test('an app whose own folder is reached through a link is looked at like any other, and not written', () => {
  assert.deepEqual(through.changes, before.changes);
  assert.match(runAt(linked, '--write').unsettled.join('\n'), /without symbolic links/);
});
test('non-UTF-8 input keeps its bytes and does not prevent unrelated writes', () => {
  assert.match(places(after, emoji).find(one => one.file === 'old.css')?.why ?? '', /UTF-8/);
  assert.deepEqual(readFileSync(join(root, 'old.css')), latin);
  assert.ok(after.written.length);
});
test('a second run writes nothing and leaves the same work', () => {
  const again = run('--write');
  assert.deepEqual(again.written, []);
  assert.equal(again.status, 1, again.unsettled.join('\n'));
  assert.equal(again.left, after.left);
});
test('one new type error stops every replacement', () => {
  put('other.ts', fixed);
  put('fault.ts', "declare function answer(x: `:${'check_mark'}:`): void; answer(':check_mark:');");
  const refused = run('--write');
  assert.equal(refused.status, 2);
  assert.match(refused.unsettled.join('\n'), /fault.ts.*TS2345/);
  assert.equal(get('other.ts'), fixed);
});
