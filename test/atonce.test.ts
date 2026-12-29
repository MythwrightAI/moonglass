import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

interface Machine { processors: number; free: number; limit?: number; each?: number; asked?: string }
const { atOnce, turns, testGroups, nodeRuns, COMPILE_BYTES } = await import(new URL('../scripts/atonce.mjs', import.meta.url).href) as {
  atOnce(machine: Machine): number;
  turns(width: number): <T>(run: () => Promise<T>, stopped: (out: T) => boolean, again?: () => void) => Promise<T>;
  testGroups(root: string): { compiling: string[]; others: string[] };
  nodeRuns(groups: { compiling: string[]; others: string[] }, count: number, ...words: string[]): { words: string[]; env: Record<string, string> }[];
  COMPILE_BYTES: number;
};
const root = join(import.meta.dirname, '..');
const GB = 1024 ** 3;

test('as many compile at once as the processors and the memory both carry, at least one and never more than eight', () => {
  const each = GB / 2;
  assert.equal(atOnce({ processors: 32, free: 2 * GB, each }), 4, 'many processors, little memory');
  assert.equal(atOnce({ processors: 4, free: 32 * GB, each }), 3, 'few processors, much memory');
  assert.equal(atOnce({ processors: 32, free: 32 * GB, each }), 8);
  assert.equal(atOnce({ processors: 32, free: 32 * GB, limit: 1.5 * GB, each }), 3, 'a limit that is seen');
  assert.equal(atOnce({ processors: 32, free: 1.5 * GB, limit: 2 ** 64, each }), 3, 'a limit that is no limit');
  assert.equal(atOnce({ processors: 1, free: 0, each }), 1);
  assert.ok(COMPILE_BYTES >= 500 * 1024 ** 2, 'what one compiler takes is no less than was measured');
});

test('a number asked for by hand is taken, within one and what the processors allow', () => {
  const machine = { processors: 8, free: GB, each: GB };
  assert.equal(atOnce({ ...machine, asked: '5' }), 5);
  assert.equal(atOnce({ ...machine, asked: '40' }), 7);
  for (const asked of ['', '0', '-2', 'many', '2.5']) assert.equal(atOnce({ ...machine, asked }), 1, asked);
});

test('what was stopped is run again beside half as many, down to alone', async () => {
  const run = turns(8);
  let now = 0;
  const beside: number[] = [];
  const later = () => new Promise<void>((done) => setTimeout(done, 5));
  let again = 0;
  const attempt = async () => {
    now += 1;
    await later();
    beside.push(now - 1);
    await later();
    now -= 1;
    return 'stopped';
  };
  const others = Array.from({ length: 30 }, () => run(async () => {
    now += 1;
    await later();
    await later();
    now -= 1;
    return 'done';
  }, (out) => out === 'stopped'));
  const [out] = await Promise.all([run(attempt, (said) => said === 'stopped', () => (again += 1)), ...others]);
  assert.equal(out, 'stopped');
  assert.equal(again, 3);
  assert.equal(beside.length, 4);
  beside.forEach((count, at) => assert.ok(count <= [7, 3, 1, 0][at]!, `run ${at + 1} had ${count} beside it`));
});

test('the test files that compile are told by what they use, and every one of the others compiles nothing', () => {
  const { compiling, others } = testGroups(root);
  const all = readdirSync(join(root, 'test')).filter((one) => one.endsWith('.test.ts')).map((one) => `test/${one}`);
  assert.deepEqual([...compiling, ...others].sort(), all.sort());
  for (const file of ['test/updatecompile.test.ts', 'test/updatepipe.test.ts', 'test/updatewrite.test.ts', 'test/tryapps.test.ts']) assert.ok(compiling.includes(file), file);
  // A script that takes the compiles from update.mjs is one a test compiles through, and is to be told of too.
  const through = readdirSync(join(root, 'scripts')).filter((one) => one.endsWith('.mjs') && /from '\.\/update\.mjs'/.test(readFileSync(join(root, 'scripts', one), 'utf8')));
  for (const file of others) for (const script of ['update.mjs', ...through]) assert.ok(!readFileSync(join(root, file), 'utf8').includes(script), `${file} uses ${script}`);
});

test('a group with no file is not run, since node would then find every test there is, the browser’s too', () => {
  assert.deepEqual(nodeRuns({ compiling: [], others: ['a.test.ts'] }, 8), [{ words: ['--test', 'a.test.ts'], env: {} }]);
});

test('the files that compile share the count between them, and never take more than it together', () => {
  const groups = { compiling: ['b.test.ts'], others: ['a.test.ts'] };
  assert.deepEqual(nodeRuns(groups, 8, '--test-reporter=tap'), [
    { words: ['--test', '--test-reporter=tap', 'a.test.ts'], env: {} },
    { words: ['--test', '--test-reporter=tap', '--test-concurrency=2', 'b.test.ts'], env: { MOONGLASS_COMPILERS: '4' } },
  ]);
  for (let count = 1; count <= 8; count++) {
    const { words, env } = nodeRuns(groups, count)[1]!;
    const files = Number(/=(\d+)/.exec(words[1]!)![1]);
    assert.ok(files * Number(env.MOONGLASS_COMPILERS) <= count && Number(env.MOONGLASS_COMPILERS) >= 1, `${count}`);
  }
});

test('the gate’s line says how many compiles were run again', () => {
  const code = `import runpy
gate = runpy.run_path('check')['run']('tests', ['sh', '-c', 'echo one >> "$MOONGLASS_RERUNS"; echo two >> "$MOONGLASS_RERUNS"'], 'preact')
print(gate([])[0])`;
  const ran = spawnSync('python3', ['-B', '-c', code], { cwd: root, encoding: 'utf8' });
  assert.match(ran.stdout, /^\d+\.\d s; 2 compiles run again with fewer beside them\n$/, ran.stderr);
});
