// An app left behind (moonglass-250): the unit tests, the demo and the starter of the commit the alarms are counted from, run and typed
// on the source as it stands here. A test of last month's that fails now is a thing an app may have leant on: it is named in
// updates/alarms.json with the note that tells apps of it, or with why no app meets it, or this fails.
//
//   node scripts/oldapp.mjs    what fails, with what is said of it; it ends with 1 on one nobody named, and on a name that no longer fails

import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { atOnceHere, nodeRuns, testGroups } from './atonce.mjs';
import { MODULES, treeOf } from './options.mjs';
import { holds, readUpdates } from './updates.mjs';

const root = join(import.meta.dirname, '..');
// What an app of then brings with it; the rest is as it stands here.
const OLD = ['demo', 'starter', 'examples', 'test'];
const LEFT_OUT = ['.git', '.try', 'node_modules', 'dist', 'target', 'shots', 'out', ...OLD];

/** What is wrong, each in a sentence, given what fails and what is said of it. One that is `unsteady` of itself counts neither way. */
export function faultsOfOld(all, said, ids, unsteady = {}) {
  const fails = all.filter((one) => !unsteady[one]);
  return [
    ...fails.filter((one) => !said[one]).map((one) => `An old test fails: "${one}". Write the note that tells apps what changed, and name it in updates/alarms.json, or say there why no app meets it`),
    ...Object.keys(said).filter((one) => !fails.includes(one)).map((one) => `"${one}" is named in updates/alarms.json, and it does not fail`),
    ...Object.entries(said).filter(([, why]) => /^[a-z0-9-]+$/.test(why) && !ids.includes(why)).map(([one, why]) => `"${one}" is said to be told by ${why}, which is no note's id`),
  ];
}

// Node exits with 1 for reported test failures, which faultsOfOld checks separately.
export function processFault(name, result, reported = 0) {
  if (!result.error && (result.status === 0 || (result.status === 1 && reported))) return null;
  const why = result.error?.message || result.stderr || result.stdout || result.signal || 'no output';
  return `${name} failed (${result.status}): ${why.slice(0, 400)}`;
}

/** One run of node's tests in a folder, as it ends: what spawnSync would say, without waiting for it. */
function testsIn(cwd, { words, env }) {
  return new Promise((done) => {
    const ran = spawn('node', words, { cwd, env: { ...process.env, ...env, NODE_TEST_CONTEXT: undefined } });
    let stdout = '';
    let stderr = '';
    ran.stdout.setEncoding('utf8').on('data', (more) => (stdout += more));
    ran.stderr.setEncoding('utf8').on('data', (more) => (stderr += more));
    ran.on('error', (error) => done({ error, status: null, stdout, stderr }));
    ran.on('close', (status, signal) => done({ status, signal, stdout, stderr }));
  });
}

if (process.argv[1] === import.meta.filename) {
  const { since, tests, unsteady } = JSON.parse(readFileSync(join(root, 'updates/alarms.json'), 'utf8'));
  if (!holds(since)) {
    console.log(`${since} is not in this repository, so no old app is run`);
    process.exit(1);
  }
  const folder = mkdtempSync(join(tmpdir(), 'moonglass-old-'));
  try {
    cpSync(root, folder, { recursive: true, filter: (from) => from === root || !LEFT_OUT.includes(from.slice(from.lastIndexOf('/') + 1)) });
    for (const [path, bytes] of treeOf(since, OLD)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), bytes);
    }
    symlinkSync(MODULES, join(folder, 'node_modules'));
    // As ./check runs them: the files that compile sharing the count, beside all the others at once.
    const runs = await Promise.all(nodeRuns(testGroups(folder), atOnceHere(), '--test-reporter=tap').map((run) => testsIn(folder, run)));
    const failsOf = (ran) => [...ran.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map((one) => one[1].replaceAll('\\#', '#'));
    const fails = runs.flatMap(failsOf);
    const count = runs.reduce((sum, ran) => sum + Number(/^# tests (\d+)/m.exec(ran.stdout)?.[1] ?? 0), 0);
    const faults = faultsOfOld(fails, tests, readUpdates().flatMap((one) => one.changes.map((change) => change.id)), unsteady);
    if (!count) faults.push(`No old test ran: ${runs[0].stderr.slice(0, 300)}`);
    const typed = spawnSync(join(MODULES, '.bin/tsc'), ['--noEmit', '--pretty', 'false', '-p', '.'], { cwd: folder, encoding: 'utf8' });
    for (const problem of [...runs.map((ran) => processFault('node --test', ran, failsOf(ran).length)), processFault('tsc', typed)])
      if (problem) faults.push(problem);
    for (const one of faults) console.log(one);
    if (!faults.length) console.log(`pass ${count - fails.length} of ${count} tests of ${since}, and ${fails.length} fail that are told of`);
    process.exitCode = faults.length ? 1 : 0;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
