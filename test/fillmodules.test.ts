// `scripts/fill-node-modules.mjs` never leaves node_modules worse than it found it (moonglass-189). Given the folder it
// fills, it took each package away and then had nothing to copy it from, and two tools of a checkout others built in were
// gone (2026-12-18). Each case here is a repository of its own in a folder of its own, with a script and a lockfile.

import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const SCRIPT = join(import.meta.dirname, '../scripts/fill-node-modules.mjs');
type Locked = { version: string; optional?: boolean; os?: string[]; cpu?: string[] };

const put = (path: string, text: string) => (mkdirSync(dirname(path), { recursive: true }), writeFileSync(path, text));
/** A package in a node_modules: its version, and a file whose words say which folder it came from. */
const pack = (modules: string, name: string, version: string, words: string) => {
  put(join(modules, name, 'package.json'), JSON.stringify({ name, version }));
  put(join(modules, name, 'index.js'), words);
};

/** A repository that locks `locked`, and another folder's node_modules to fill it from. */
function repository(t: TestContext, locked: Record<string, Locked>) {
  const top = realpathSync(mkdtempSync(join(tmpdir(), 'moonglass-fill-')));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const root = join(top, 'repository');
  mkdirSync(join(root, 'scripts'), { recursive: true });
  copyFileSync(SCRIPT, join(root, 'scripts/fill-node-modules.mjs'));
  put(join(root, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': {}, ...Object.fromEntries(Object.entries(locked).map(([name, one]) => [`node_modules/${name}`, one])) } }));
  const into = join(root, 'node_modules');
  const from = join(top, 'other/node_modules');
  mkdirSync(into);
  mkdirSync(from, { recursive: true });
  const words = (name: string) => readFileSync(join(into, name, 'index.js'), 'utf8');
  const fill = (folder: string) => {
    const done = spawnSync(process.execPath, [join(root, 'scripts/fill-node-modules.mjs'), folder], { cwd: top, encoding: 'utf8' });
    return { status: done.status, said: done.stdout + done.stderr };
  };
  return { top, root, into, from, words, fill };
}

test('every locked package is copied, and what was there before is gone', (t) => {
  const { into, from, words, fill } = repository(t, { one: { version: '1.0.0' }, '@of/two': { version: '2.0.0' } });
  pack(into, 'one', '0.9.0', 'old');
  put(join(into, 'one/left-over.js'), 'old');
  pack(from, 'one', '1.0.0', 'new');
  pack(from, '@of/two', '2.0.0', 'new');
  const { status, said } = fill(from);
  assert.equal(status, 0, said);
  assert.equal(words('one'), 'new');
  assert.equal(words('@of/two'), 'new');
  assert.equal(existsSync(join(into, 'one/left-over.js')), false);
  assert.deepEqual(readdirSync(into).sort(), ['.bin', '@of', 'one'], 'nothing it worked with is left');
});

test('given the folder it fills, by its name or through a link, it refuses, says which repository it fills and takes nothing away', (t) => {
  const { top, root, into, words, fill } = repository(t, { one: { version: '1.0.0' }, two: { version: '2.0.0' } });
  pack(into, 'one', '1.0.0', 'here');
  pack(into, 'two', '2.0.0', 'here');
  symlinkSync(into, join(top, 'link'));
  for (const folder of [into, join(top, 'link')]) {
    const { status, said } = fill(folder);
    assert.equal(status, 1, said);
    assert.ok(said.includes(root), said);
    assert.equal(words('one'), 'here');
    assert.equal(words('two'), 'here');
  }
});

test('given a folder whose packages are links into the one it fills, it refuses too', (t) => {
  const { into, from, words, fill } = repository(t, { one: { version: '1.0.0' } });
  pack(into, 'one', '1.0.0', 'here');
  symlinkSync(join(into, 'one'), join(from, 'one'));
  const { status, said } = fill(from);
  assert.equal(status, 1, said);
  assert.equal(words('one'), 'here');
});

test('a copy that fails leaves every package as it was', { skip: process.getuid?.() === 0 && 'whoever runs as root may read every file' }, (t) => {
  const { into, from, words, fill } = repository(t, { one: { version: '1.0.0' }, two: { version: '2.0.0' } });
  for (const name of ['one', 'two']) pack(into, name, '0.9.0', 'old');
  pack(from, 'one', '1.0.0', 'new');
  pack(from, 'two', '2.0.0', 'new');
  chmodSync(join(from, 'two/index.js'), 0o000);
  const { status, said } = fill(from);
  assert.equal(status, 1, said);
  assert.match(said, /two/);
  assert.equal(words('one'), 'old');
  assert.equal(words('two'), 'old');
  assert.deepEqual(readdirSync(into).sort(), ['one', 'two'], 'nothing it worked with is left');
});

test('a missing package made for this machine is refused before anything is copied, and another machine’s is passed over by name', (t) => {
  const mine = { version: '1.0.0', optional: true, os: [process.platform], cpu: [process.arch] };
  const other = { version: '1.0.0', optional: true, os: ['some-other-system'], cpu: [process.arch] };
  const { into, from, words, fill } = repository(t, { one: { version: '1.0.0' }, 'for-mine': mine, 'for-other': other });
  pack(into, 'one', '0.9.0', 'old');
  pack(from, 'one', '1.0.0', 'new');
  const without = fill(from);
  assert.equal(without.status, 1, without.said);
  assert.match(without.said, /for-mine/);
  assert.equal(words('one'), 'old');
  pack(from, 'for-mine', '1.0.0', 'new');
  const { status, said } = fill(from);
  assert.equal(status, 0, said);
  assert.match(said, /for-other/);
  assert.equal(words('one'), 'new');
  assert.equal(words('for-mine'), 'new');
});
