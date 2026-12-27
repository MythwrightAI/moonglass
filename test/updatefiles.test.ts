import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const { replaceFiles } = await import(new URL('../scripts/updatefiles.mjs', import.meta.url).href);
for (const race of [true, false]) test(race ? 'a concurrent edit stops all writes' : 'a failed second rename restores the first file', () => {
  const root = mkdtempSync(join(tmpdir(), 'replace-'));
  try {
    const files = new Map([['a.ts', 'a'], ['b.ts', 'b']]);
    const next = new Map([['a.ts', 'A'], ['b.ts', 'B']]);
    for (const [name, text] of files) writeFileSync(join(root, name), text);
    if (race) writeFileSync(join(root, 'b.ts'), 'changed');
    let count = 0;
    const rename = (from: string, to: string) => {
      if (++count === 2) throw new Error('simulated failure');
      renameSync(from, to);
    };
    assert.throws(() => replaceFiles(root, files, next, { rename }), race ? /b.ts.*changed/ : /simulated failure.*restored/);
    if (race) assert.equal(count, 0);
    assert.deepEqual(readdirSync(root).sort(), [...files.keys()]);
    assert.equal(readFileSync(join(root, 'a.ts'), 'utf8'), 'a');
    assert.equal(readFileSync(join(root, 'b.ts'), 'utf8'), race ? 'changed' : 'b');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a leftover backup after a successful replacement is named as a warning', () => {
  const root = mkdtempSync(join(tmpdir(), 'cleanup-'));
  try {
    writeFileSync(join(root, 'app.ts'), 'before');
    const warnings = replaceFiles(root, new Map([['app.ts', 'before']]), new Map([['app.ts', 'after']]), {
      unlink() { throw new Error('busy'); },
    });
    assert.equal(readFileSync(join(root, 'app.ts'), 'utf8'), 'after');
    const backup = readdirSync(root).find(name => name.startsWith('app.ts.'));
    assert.ok(backup && warnings[0].includes(backup));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('compiler failure means incomplete in both formats, looking and writing', () => {
  const script = join(import.meta.dirname, '../scripts/update.mjs');
  for (const args of [[], ['--json'], ['--write'], ['--write', '--json']]) {
    const ran = spawnSync(process.execPath, [script, join(import.meta.dirname, '../updates/kept'), ...args], {
      env: { ...process.env, MOONGLASS_NODE_MODULES: '/nowhere' }, encoding: 'utf8',
    });
    assert.equal(ran.status, 2, ran.stderr);
    assert.equal(ran.stderr, '');
    assert.match(args.includes('--json') ? JSON.parse(ran.stdout).unsettled.join(' ') : ran.stdout, /compiler could not finish/);
  }
});
