#!/usr/bin/env node
// Fills this repository's node_modules from package-lock.json by copying each locked package from another node_modules
// that holds it at the same version (moonglass-180): nothing is downloaded. Where the owner allows a download, `npm ci`
// does the same from the registry. It fills the repository it lives in, wherever it is run from. A platform's own package
// (esbuild's, TypeScript's) made for another machine, where the other folder lacks it, is passed over by name; anything
// else missing, or at another version, is said. Until every package is copied whole, node_modules stays as it was
// (moonglass-189): given the folder it fills, it once took its own packages away and had nothing to copy them from.
//
//   node scripts/fill-node-modules.mjs <a node_modules that holds them>

import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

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
const filled = existsSync(into) ? realpathSync(into) : into;
const wanted = Object.entries(lock.packages).filter(([path]) => path.startsWith('node_modules/'));
/** Whether a folder, its links followed, is the one filled or inside it. */
const itself = (folder) => `${folder}${sep}`.startsWith(`${filled}${sep}`);
if (itself(realpathSync(from))) fail(`${from} is the node_modules this fills, the one of ${ROOT}: name another that holds the locked packages. Nothing was changed.`);

/** Whether what a package says it is made for (`os`, `cpu`, `libc`: names, or names with ! before them) is this machine. */
const fits = (names, here) => !names || (!names.includes(`!${here}`) && (names.includes(here) || names.every((one) => one.startsWith('!'))));
const libc = () => (process.report.getReport().header.glibcVersionRuntime ? 'glibc' : 'musl');
const madeForHere = (one) => Boolean(one.os || one.cpu) && fits(one.os, process.platform) && fits(one.cpu, process.arch) && (!one.libc || fits(one.libc, libc()));

// Every package is looked at before anything is copied, so a missing one leaves node_modules as it was.
const copies = [];
const passed = [];
for (const [path, one] of wanted) {
  const name = path.slice('node_modules/'.length);
  const named = join(from, name);
  if (!existsSync(join(named, 'package.json'))) {
    if (one.optional && !madeForHere(one)) {
      passed.push(name);
      continue;
    }
    fail(`${name} ${one.version} is not in ${from}${one.optional ? ', and it is the one made for this machine' : ''}: fill from a folder that has it, or run npm ci where downloading is allowed. Nothing was changed.`);
  }
  const source = realpathSync(named);
  if (itself(source)) fail(`${name} in ${from} is a link into the node_modules this fills, the one of ${ROOT}: name a folder that holds packages of its own. Nothing was changed.`);
  const version = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8')).version;
  if (version !== one.version) fail(`${name} is ${version} in ${from}, and the lockfile holds ${one.version}: fill from a folder at the locked versions. Nothing was changed.`);
  copies.push({ name, source, bin: one.bin ?? {} });
}

// Each is copied beside its place, and put there only once all of them are whole.
mkdirSync(into, { recursive: true });
const beside = mkdtempSync(join(into, '.filling-'));
let copying = '';
try {
  copies.forEach(({ name, source }, at) => {
    copying = name;
    cpSync(source, join(beside, String(at)), { recursive: true, verbatimSymlinks: true });
  });
} catch (error) {
  rmSync(beside, { recursive: true, force: true });
  fail(`${copying} could not be copied from ${from} (${error.message}). node_modules is as it was.`);
}
copies.forEach(({ name }, at) => {
  const target = join(into, name);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  renameSync(join(beside, String(at)), target);
});
rmSync(beside, { recursive: true, force: true });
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
console.log(`fill-node-modules: ${copies.length} packages copied from ${from} into ${filled}${passed.length ? `; passed over, as made for another machine or not needed: ${passed.join(', ')}` : ''}`);
