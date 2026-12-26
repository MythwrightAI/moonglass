// moon glass stands on its own tools (moonglass-180): the build, the gate and the browser checks read them from this
// repository's own node_modules, declared in package.json at one version each and locked in package-lock.json, never
// from Mythwright's client beside it, which leaves that repository. Only the history (the decisions, the changelog and
// the queue's notes), and the note that finds an app still taking them from there, may name where they once came from.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

/** What the kit is built and checked with, at the version each is held to. */
const TOOLS: Record<string, string> = {
  preact: '11.2.0',
  three: '0.187.0',
  typescript: '7.0.2',
  esbuild: '0.28.2',
  '@types/node': '24.19.2',
  'playwright-core': '1.65.0',
};
const HISTORY = [/^docs\/decisions\//, /^CHANGELOG\.md$/, /^docs\/queue\.md$/, /^test\/ownmodules\.test\.ts$/, /^updates\/(0\.246\.0\.json|kept\/its-own-tools\.mjs)$/];

test('nothing of the repository reaches the old client’s node_modules but its history', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((one) => one && !HISTORY.some((kept) => kept.test(one)) && !/\.(png|jpe?g|webp|ico|woff2?|glb|wasm)$/.test(one));
  const reach = files.filter((one) => {
    try {
      return /mythwright-app[\\/'", ]+ui|mythwright-app\/ui/.test(read(one));
    } catch {
      return false;
    }
  });
  assert.deepEqual(reach, [], `these still reach ../mythwright-app/ui: ${reach.join(', ')}`);
});

test('every tool is declared at one version, and the lockfile says the same', () => {
  const declared = JSON.parse(read('package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  const all = { ...declared.dependencies, ...declared.devDependencies };
  assert.deepEqual(Object.fromEntries(Object.entries(all).sort()), Object.fromEntries(Object.entries(TOOLS).sort()), 'package.json declares the tools, each at an exact version');
  const lock = JSON.parse(read('package-lock.json')) as { lockfileVersion: number; packages: Record<string, { version?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string> }> };
  assert.equal(lock.lockfileVersion, 3);
  const root = lock.packages['']!;
  assert.deepEqual({ ...root.dependencies, ...root.devDependencies }, all, 'the lockfile’s root says what package.json says');
  for (const [name, version] of Object.entries(TOOLS)) assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `${name} is locked at ${version}`);
  for (const [path, one] of Object.entries(lock.packages)) {
    if (!path) continue;
    for (const [needed, range] of Object.entries(one.dependencies ?? {})) assert.ok(lock.packages[`node_modules/${needed}`], `${path} needs ${needed} (${range}), which the lockfile holds`);
  }
});
