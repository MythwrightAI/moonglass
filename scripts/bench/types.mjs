// The types of a folder's own files, as the kit's are checked.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modules } from '../../src/check/browser.mjs';
import { run } from './run.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export function typesOf(folder) {
  const at = join(folder, '.bench/tsconfig.json');
  mkdirSync(dirname(at), { recursive: true });
  writeFileSync(at, JSON.stringify({ extends: join(KIT, 'tsconfig.json'), compilerOptions: { paths: { preact: [join(modules, 'preact')], 'preact/*': [join(modules, 'preact/*')] }, typeRoots: [join(modules, '@types')] }, include: [join(folder, '*.ts'), join(folder, '*.tsx')], exclude: [] }));
  return run(join(modules, '.bin/tsc'), ['--noEmit', '-p', at], folder);
}
