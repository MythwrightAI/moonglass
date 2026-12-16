// The kit taken as source by an app outside this repository, which knows a browser and nothing of Node: `test/outside/` is
// typed so by `./check` (its `outside` gate). Here that page is built, and what it says only while it is worked on is read.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(import.meta.dirname, '..');
const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, '..', 'mythwright-app', 'ui', 'node_modules');
const skip = existsSync(join(modules, 'esbuild')) ? false : 'esbuild is not there';

interface Built {
  outputFiles: { text: string }[];
  warnings: unknown[];
}
const build = async (options: Record<string, unknown>): Promise<Built> => {
  const esbuild = (await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href)) as { build: (options: Record<string, unknown>) => Promise<Built> };
  return esbuild.build({ bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], logLevel: 'silent', ...options });
};

test('a page that takes the kit as source is built for a browser, with nothing of Node in it', { skip }, async () => {
  const built = await build({ entryPoints: [join(ROOT, 'test/outside/page.tsx')], format: 'esm', platform: 'browser' });
  assert.deepEqual(built.warnings, []);
  assert.ok(built.outputFiles[0]!.text.length > 10_000);
  assert.doesNotMatch(built.outputFiles[0]!.text, /\brequire\(|from ["']node:/);
});

test('what is said while an app is worked on is not said once it is shipped, nor where no bundler says which', { skip }, async () => {
  // A neutral build writes nothing in the name's place: it is read as it stands, in a page that has none of that name.
  const says = async (define: Record<string, string>) => {
    const built = await build({ entryPoints: [join(ROOT, 'src/preact/developing.ts')], format: 'iife', globalName: 'kit', platform: 'neutral', define });
    const said: string[] = [];
    vm.runInNewContext(`${built.outputFiles[0]!.text};kit.tellOnce('Two keys are one.');kit.tellOnce('Two keys are one.')`, { console: { warn: (words: string) => said.push(words) } });
    return said;
  };
  assert.deepEqual(await says({ 'process.env.NODE_ENV': '"development"' }), ['Two keys are one.']);
  assert.deepEqual(await says({ 'process.env.NODE_ENV': '"production"' }), []);
  assert.deepEqual(await says({}), []);
});
