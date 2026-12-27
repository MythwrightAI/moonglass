// The page a check opens (moonglass-387): its address, once the page served there is known to be built from this
// folder. ./build leaves a mark beside the page, dist/built.json, new at every build; the mark served is compared with
// this folder's own, and the code with the time of the build. Otherwise the check stops with a sentence and exit code 2.
// `--any-page` lets it go on, to compare with another build on purpose.
//
// This is moon glass's own checks' alone, and not part of src/check/browser.mjs: an app imports that for pages of its own.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
/** What a build is made of: a file here newer than the mark is not in the page. */
const CODE = ['src', 'demo', 'starter', 'examples', 'build'];
const ELSEWHERE = 'MOONGLASS_PORT=<another> ./serve, or ./serve --port <another>, then give that address';

function stop(sentence) {
  console.error(sentence);
  process.exit(2);
}

function newer(path, time) {
  const at = join(ROOT, path);
  const found = statSync(at, { throwIfNoEntry: false });
  if (!found) return undefined;
  if (!found.isDirectory()) return found.mtimeMs > time ? path : undefined;
  for (const name of readdirSync(at)) {
    const one = newer(`${path}/${name}`, time);
    if (one) return one;
  }
  return undefined;
}

/** The mark this folder's last build left, if it left one. */
function ownMark() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'dist/built.json'), 'utf8'));
  } catch {
    return undefined;
  }
}

/** The mark served at `address`: undefined where what answers has none. Stops where nothing answers. */
async function servedMark(address) {
  let answer;
  let text;
  try {
    answer = await fetch(`${address.replace(/\/+$/, '')}/built.json`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    text = await answer.text();
  } catch {
    stop(`Nothing answers at ${address}: run ./serve first (for another port, ${ELSEWHERE}).`);
  }
  try {
    const mark = answer.ok ? JSON.parse(text) : undefined;
    return typeof mark?.id === 'string' ? mark : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The address a check opens: the first of `args` that is no flag and no bare number, else port MOONGLASS_PORT or 7791
 * of this machine. Ends the process where the page there is not this folder's as it stands.
 */
export async function ownPage(args = process.argv.slice(2)) {
  const address = args.find((one) => !one.startsWith('--') && !/^\d+$/.test(one)) ?? `http://127.0.0.1:${process.env.MOONGLASS_PORT || 7791}`;
  const there = await servedMark(address);
  const own = ownMark();
  const expected = own ? `version ${own.version}` : 'none, as this folder is not built';
  if (process.argv.includes('--any-page')) {
    console.log(`--any-page: looking at ${there ? `version ${there.version}` : 'a page with no mark'} at ${address}; this folder's is ${expected}.`);
    return address;
  }
  if (!own) stop('This folder has no dist/built.json: run ./build first.');
  if (!there) stop(`The page at ${address} has no mark of a build (version found: none; version ${own.version} expected): ${ELSEWHERE}.`);
  if (there.id !== own.id) stop(`The page at ${address} was built by another folder or an earlier build: version ${there.version} there, version ${own.version} expected. ${ELSEWHERE}.`);
  // --watch builds again on every change, so its mark's time says nothing of what the page holds.
  if (!own.watch) {
    for (const path of CODE) {
      const changed = newer(path, own.time);
      if (changed) stop(`${changed} is newer than the page: run ./build first.`);
    }
  }
  return address;
}
