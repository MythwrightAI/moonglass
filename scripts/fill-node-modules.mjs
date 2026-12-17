#!/usr/bin/env node
// Fills this repository's node_modules from package-lock.json by copying each locked package from another node_modules
// that holds it at the same version (moonglass-180): nothing is downloaded. Where the owner allows a download, `npm ci`
// does the same from the registry. A platform's own package (esbuild's, TypeScript's) that the other folder lacks is
// another machine's and is passed over; anything else missing, or at another version, is said and nothing is left half
// done for it.
//
//   node scripts/fill-node-modules.mjs <a node_modules that holds them>

import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const from = process.argv[2] && resolve(process.argv[2]);
const fail = (sentence) => {
  console.error(`fill-node-modules: ${sentence}`);
  process.exit(1);
};
if (!from) fail('say which node_modules to copy from: node scripts/fill-node-modules.mjs <folder>.');
if (!existsSync(from)) fail(`${from} is not there: name a node_modules that holds the locked packages.`);

const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
const into = join(ROOT, 'node_modules');
const wanted = Object.entries(lock.packages).filter(([path]) => path.startsWith('node_modules/'));

// Every package is looked at before anything is copied, so a missing one leaves node_modules as it was.
const copies = [];
for (const [path, one] of wanted) {
  const name = path.slice('node_modules/'.length);
  const source = join(from, name);
  if (!existsSync(join(source, 'package.json'))) {
    if (one.optional) continue;
    fail(`${name} ${one.version} is not in ${from}: fill from a folder that has it, or run npm ci where downloading is allowed.`);
  }
  const version = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')).version;
  if (version !== one.version) fail(`${name} is ${version} in ${from}, and the lockfile holds ${one.version}: fill from a folder at the locked versions.`);
  copies.push({ name, source, bin: one.bin ?? {} });
}

for (const { name, source } of copies) {
  const target = join(into, name);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, { recursive: true, verbatimSymlinks: true });
}
// Each package's commands, as npm links them.
mkdirSync(join(into, '.bin'), { recursive: true });
for (const { name, bin } of copies) {
  for (const [command, file] of Object.entries(bin)) {
    const link = join(into, '.bin', command);
    const target = join(into, name, file);
    rmSync(link, { force: true });
    symlinkSync(relative(dirname(link), target), link);
    chmodSync(target, 0o755);
  }
}
console.log(`fill-node-modules: ${copies.length} packages copied from ${from} into ${relative(process.cwd(), into) || '.'}`);
