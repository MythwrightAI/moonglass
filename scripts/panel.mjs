#!/usr/bin/env node
// A panel or a widget of one's own, made alone and seen at once (moonglass-159, decision 0181).
//
//   node scripts/panel.mjs new <name> [--in folder]   a small whole panel to change, in folder/<name>: a list, or with
//                                                     --drawn a picture of its own with a point that is dragged
//   node scripts/panel.mjs look <folder>              pictures of its every state, and what is wrong with it, in seconds
//   node scripts/panel.mjs bench <folder>             the same states in a browser, drawn again as the code is changed
//   node scripts/panel.mjs build <folder> --out f.js   one module a running app takes in (`takePart`), its styles in it
//   node scripts/panel.mjs stop <folder>              ends the bench that `look` keeps (it ends by itself after 15 minutes)
//
// `look` says: whether it builds, its types, its tests; and of each state, at three widths, dark and light, and at the
// lower tiers: what went wrong, what stands out of it, what is cut short, what the keyboard cannot reach, what has no
// name, a state that never came to what it is named for; and where the keyboard went at each key a state names. It ends with
// 1 where anything is wrong. The pictures are in <folder>/.bench.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, '..');
const [what, named, ...rest] = process.argv.slice(2);

function fail(why) {
  console.error(why);
  process.exit(2);
}

function made(name, into, kind) {
  if (!/^[a-z][a-z0-9-]*$/.test(name ?? '')) fail('Give the panel a name in small letters, as shift-handover.');
  const folder = join(resolve(into), name);
  const from = join(HERE, 'panel', kind);
  const files = readdirSync(from);
  const there = files.filter((file) => existsSync(join(folder, file)));
  if (there.length) fail(`${folder} has a ${there.join(', a ')} already: nothing was written.`);
  const words = name.split('-');
  const said = { __Name__: words.map((one) => one[0].toUpperCase() + one.slice(1)).join(''), __name__: name, __Title__: `${words[0][0].toUpperCase()}${words.join(' ').slice(1)}`, __KIT__: relative(folder, KIT).replaceAll('\\', '/') };
  mkdirSync(folder, { recursive: true });
  for (const file of files) writeFileSync(join(folder, file), readFileSync(join(from, file), 'utf8').replace(/__(?:Name|name|Title|KIT)__/g, (one) => said[one]));
  const here = relative(process.cwd(), folder) || '.';
  console.log(`${here} is a small whole panel: ${kind === 'drawn' ? 'a line drawn in SVG over an axis, each of its points dragged or moved by the arrows' : 'a list narrowed to a place, one opened beside it, an act that may be refused'}.
  panel.tsx    what it is given, what it tells the app, and how it is drawn
  logic.ts     what it decides, held by logic.test.ts
  states.tsx   every state it can be in, over sample.ts
  panel.css    where its parts stand, in the kit's tokens
  view.tsx     how it stands in an app
See it as it is, then make it yours: node ${relative(process.cwd(), join(HERE, 'panel.mjs'))} look ${here}
Look for a part before you draw one:  node ${relative(process.cwd(), join(HERE, 'parts.mjs'))} --find "what you want"`);
}

function folderOf(path) {
  const folder = resolve(path ?? '.');
  for (const need of ['panel.tsx', 'states.tsx']) if (!existsSync(join(folder, need))) fail(`${folder} has no ${need}: make a panel with \`new\`, or give its folder.`);
  return folder;
}

/** The bench kept for a folder, if one answers. */
async function kept(folder) {
  try {
    const { port } = JSON.parse(readFileSync(join(folder, '.bench/bench.json'), 'utf8'));
    const answer = await fetch(`http://127.0.0.1:${port}/frame`);
    return answer.ok ? `http://127.0.0.1:${port}` : null;
  } catch {
    return null;
  }
}

async function started(folder) {
  const there = await kept(folder);
  if (there) return there;
  rmSync(join(folder, '.bench/bench.json'), { force: true });
  spawn(process.execPath, [join(HERE, 'panel.mjs'), 'keep', folder], { detached: true, stdio: 'ignore' }).unref();
  for (let n = 0; n < 200; n += 1) {
    await new Promise((done) => setTimeout(done, 50));
    const at = await kept(folder);
    if (at) return at;
  }
  return fail('The bench did not start in 10 seconds: run `bench` in place of `look` to read why.');
}

/** What is wrong, each said once with where it is seen. */
function told(looked) {
  const lines = [];
  if (looked.built) return [`it does not build:\n${looked.built}`];
  if (looked.types) lines.push(`its types are wrong:\n${looked.types}`);
  if (looked.tests) lines.push(`its tests: ${looked.tests.split('\n').filter((one) => !/^[ℹ✔]/.test(one)).slice(0, 25).join('\n')}`);
  const SAID = { wrong: '', out: 'stands out of the panel: ', cut: 'is cut short, with nothing that says it whole: ', unreached: 'cannot be reached by the keyboard: ', unnamed: 'has no name for one who cannot see it: ' };
  const where = new Map();
  for (const one of looked.seen) for (const [kind, said] of Object.entries(SAID)) for (const each of one[kind]) where.set(`${said}${each}`, [...(where.get(`${said}${each}`) ?? []), `${one.at}${one.set === 'light' ? ', light' : ''}`]);
  for (const [said, at] of where) lines.push(`${said}  [${at.slice(0, 3).join('; ')}${at.length > 3 ? `; and ${at.length - 3} more` : ''}]`);
  return lines;
}

if (what === 'new') made(named, rest[rest.indexOf('--in') + 1 || rest.length] ?? 'panels', rest.includes('--drawn') ? 'drawn' : 'list');
else if (what === 'look') {
  const folder = folderOf(named);
  const began = performance.now();
  const looked = await (await fetch(`${await started(folder)}/look`)).json();
  const lines = told(looked);
  for (const one of lines) console.log(`wrong: ${one}`);
  if (looked.seen) {
    const { states } = looked;
    for (const one of looked.pressed) console.log(`${one.state}, by its keys: ${one.went.map(({ did, at }) => `${did} to ${at ?? 'nowhere'}`).join('; ')}`);
    console.log(`${states.length} states (${states.map((one) => { const all = looked.seen.filter((each) => each.state === one); return `${one}: ${Math.max(...all.map((each) => each.stops))} stops of Tab, drawn in ${Math.min(...all.map((each) => each.took))} ms`; }).join('; ')})`);
    for (const one of looked.pictures) console.log(`look at ${relative(process.cwd(), one)}`);
  }
  console.log(`${lines.length ? `${lines.length} wrong` : 'nothing wrong that can be told from here: look at the pictures'}, in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  process.exit(lines.length ? 1 : 0);
} else if (what === 'bench' || what === 'keep') {
  const { bench } = await import('./bench/server.mjs');
  const folder = folderOf(named);
  const there = what === 'bench' ? await kept(folder) : null;
  console.log(there ? `The bench is up already: ${there}/` : `The bench is at ${await bench(folder)} and draws each change as it is saved. Ctrl+C ends it.`);
} else if (what === 'build') {
  const { built } = await import('./bench/build.mjs');
  const out = resolve(rest[rest.indexOf('--out') + 1 || rest.length] ?? join(named ?? '.', '.bench/part.js'));
  const why = await built(folderOf(named), out);
  if (why) fail(`it does not build:\n${why}`);
  console.log(`${relative(process.cwd(), out)}: serve it with the app, and takePart(app, its address) puts it in, or in place of the one before`);
} else if (what === 'stop') {
  const there = await kept(folderOf(named));
  if (there) await fetch(`${there}/stop`).catch(() => {});
  console.log(there ? 'stopped' : 'there was none');
} else fail('panel.mjs new <name> [--in folder] [--drawn] | look <folder> | bench <folder> | build <folder> --out file.js | stop <folder>');
