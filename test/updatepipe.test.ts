import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

const script = join(import.meta.dirname, '../scripts/update.mjs');
const { look, report, leftOf } = await import(new URL('../scripts/update.mjs', import.meta.url).href);
const app = mkdtempSync(join(tmpdir(), 'update-pipe-'));
writeFileSync(join(app, 'tsconfig.json'), '{"compilerOptions":{"types":[],"skipLibCheck":true}}');
test.after(() => rmSync(app, { recursive: true, force: true }));

async function run(args: string[], status: number, env = process.env) {
  const child = spawn(process.execPath, [script, app, ...args], { env, timeout: 30000, killSignal: 'SIGKILL' });
  const closed = once(child, 'close');
  let errors = '';
  child.stderr.setEncoding('utf8').on('data', chunk => errors += chunk);
  // Wait from the first output so the compiler's running time cannot swallow the delay.
  if (status === 1) {
    await once(child.stdout, 'readable');
    await wait(300);
  }
  let text = '';
  for await (const chunk of child.stdout.setEncoding('utf8')) text += chunk;
  const [code, signal] = await closed;
  assert.equal(signal, null, errors);
  assert.equal(code, status, errors);
  return text;
}

test('a slow reader gets the whole update in either format', { timeout: 120000 }, async t => {
  const to = '26570a4';
  writeFileSync(join(app, 'checked-with.toml'), 'commit = "c52016c"\nmoonglass = "0.269.0"\nat = "../moonglass"');
  writeFileSync(join(app, 'main.ts'), "import '../moonglass/src/core/emoji.ts';\n" +
    Array.from({ length: 8500 }, (_, i) => `// mg-written-body ${i}\n`).join(''));
  const said = await look(app, { to });
  assert.deepEqual(said.unsettled, []);
  for (const json of [true, false]) await t.test(json ? 'JSON' : 'plain', async () => {
    const expected = json ? JSON.stringify({ ...said, left: leftOf(said).length }, null, 2) : report(said);
    assert.ok(expected.length > 200000);
    const text = await run(['--to', to, ...(json ? ['--json'] : [])], 1);
    assert.equal(text.length, expected.length + 1);
    assert.equal(text, expected + '\n');
    if (json) assert.deepEqual(JSON.parse(text), JSON.parse(expected));
  });
});

test('update ends after writing, a missing compiler or a missing record', { timeout: 100000 }, async () => {
  writeFileSync(join(app, 'checked-with.toml'), 'at = "../moonglass"');
  writeFileSync(join(app, 'main.ts'), "import '../moonglass/src/core/emoji.ts';\n");
  await run(['--from', '26570a4', '--to', '26570a4'], 0);
  // A note not committed yet is newer than HEAD, and is then rightly left to act on.
  const left = leftOf(await look(app, { by: 'HEAD' })).length;
  await run(['--write', '--from', 'HEAD'], left ? 1 : 0);
  assert.match(await run(['--from', 'HEAD'], 2, { ...process.env, MOONGLASS_NODE_MODULES: join(app, 'missing') }), /compiler could not finish: it was not found or could not be started/);
  rmSync(join(app, 'checked-with.toml'));
  assert.match(await run([], 2), /no checked-with.toml/);
});
