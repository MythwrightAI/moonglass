// How many compilers run at once (moonglass-411), and which test files run one.
//
//   node scripts/atonce.mjs --tests    each run of node's tests, for ./check
//
// update.mjs takes its count from here. MOONGLASS_COMPILERS asks for fewer by hand.

import { readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';

// What one compiler takes at its most: 518 MB resident, `tsc --noEmit --singleThreaded -p .` on this whole repository,
// sampled from /proc every 20 ms (2026-12-29; the largest of `update.mjs --kept` took 393 MB).
export const COMPILE_BYTES = 520 * 1024 ** 2;
const MOST = 8;

/** As many as the processors and the memory both carry: at least one, never more than eight or a processor short of all. */
export function atOnce({ processors, free, limit = 0, each = COMPILE_BYTES, asked = '' }) {
  const most = Math.max(1, Math.min(MOST, processors - 1));
  if (/^[1-9]\d*$/.test(asked)) return Math.min(most, Number(asked));
  // Behind a wall the limit is often not seen; what the system stops all the same is run again with fewer (turns).
  const memory = limit > 0 ? Math.min(free, limit) : free;
  return Math.max(1, Math.min(most, Math.floor(memory / each)));
}

export const atOnceHere = () => atOnce({ processors: availableParallelism(), free: process.availableMemory(), limit: process.constrainedMemory(), asked: process.env.MOONGLASS_COMPILERS });

/** Runs each thing beside so many others at most. One that was stopped is run again beside half as many, down to alone,
 * where it has at least one run again. */
export function turns(width) {
  // For each that runs, and each that waits, how many others it may have beside it.
  const running = [];
  const waiting = [];
  const admit = () => {
    while (waiting.length && running.length <= Math.min(waiting[0].beside, ...running)) {
      const { beside, go } = waiting.shift();
      running.push(beside);
      go();
    }
  };
  return async (run, stopped, again = () => {}) => {
    let beside = width - 1;
    for (let tries = 1; ; tries++) {
      // What runs again goes before what has not run yet.
      await new Promise((go) => {
        waiting[tries === 1 ? 'push' : 'unshift']({ beside, go });
        admit();
      });
      let out;
      let more = false;
      try {
        out = await run();
        more = stopped(out) && (beside > 0 || tries === 1);
      } finally {
        running.splice(running.indexOf(beside), 1);
        if (!more) admit();
      }
      if (!more) return out;
      beside = Math.floor(beside / 2);
      again();
    }
  };
}

/** Each run of node's tests: its words, and what it is given in its environment. The files that compile share the count,
 * two at once with half each, or one with all of it where the count is under two, so never more than the count run
 * together. A group with no file is left out, since `node --test` with no file named finds every test there is, the
 * browser's checks among them. */
export function nodeRuns({ compiling, others }, count, ...words) {
  const files = count < 2 ? 1 : 2;
  return [
    { words: ['--test', ...words, ...others], env: {}, files: others },
    { words: ['--test', ...words, `--test-concurrency=${files}`, ...compiling], env: { MOONGLASS_COMPILERS: String(Math.floor(count / files)) }, files: compiling },
  ].filter((run) => run.files.length).map(({ words, env }) => ({ words, env }));
}

/** The test files under a folder: those that compile, told by the script or the compiler they name, and the others. */
export function testGroups(root) {
  const scripts = readdirSync(join(root, 'scripts')).filter((one) => one.endsWith('.mjs'));
  const through = scripts.filter((one) => one === 'update.mjs' || /from '\.\/update\.mjs'/.test(readFileSync(join(root, 'scripts', one), 'utf8')));
  const compiles = (text) => through.some((script) => text.includes(script)) || /\.bin\/tsc/.test(text);
  const groups = { compiling: [], others: [] };
  for (const name of readdirSync(join(root, 'test')).filter((one) => one.endsWith('.test.ts')).sort())
    groups[compiles(readFileSync(join(root, 'test', name), 'utf8')) ? 'compiling' : 'others'].push(`test/${name}`);
  return groups;
}

if (process.argv[1] === import.meta.filename && process.argv.includes('--tests')) console.log(JSON.stringify(nodeRuns(testGroups(join(import.meta.dirname, '..')), atOnceHere())));
