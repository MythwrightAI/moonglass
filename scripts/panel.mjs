#!/usr/bin/env node
// A panel or a widget of one's own, made alone and seen at once (moonglass-159, decision 0181).
//
//   node scripts/panel.mjs new <name> [--in folder]   a small whole panel to change, in folder/<name>: a list, or with
//                                                     --drawn a picture of its own with a point that is dragged, or
//                                                     with --app a whole app (docs/first-app.md); --to names the folder
//   node scripts/panel.mjs look <folder>              pictures of its every state, and what is wrong with it, in seconds
//   node scripts/panel.mjs play <folder> [--changed paths...]   play the checks in plays.json (docs/play.md)
//   node scripts/panel.mjs bench <folder>             the same states in a browser, drawn again as the code is changed
//   node scripts/panel.mjs build <folder> --out f.js   one module a running app takes in (`takePart`), its styles in it
//   node scripts/panel.mjs page <folder> --out f.html  a whole app as one page with everything in it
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
/** What is given after a word of the command, or nothing. */
const after = (word) => rest[rest.indexOf(word) + 1 || rest.length];

function fail(why) {
  console.error(why);
  process.exit(2);
}

const FILES = {
  list: ['a small whole panel: a list narrowed to a place, one opened beside it, an act that may be refused', ['panel.tsx    what it is given, what it tells the app, and how it is drawn', 'logic.ts     what it decides, held by logic.test.ts', 'states.tsx   every state it can be in, over sample.ts', "panel.css    where its parts stand, in the kit's tokens", 'view.tsx     how it stands in an app']],
  app: ['a small whole app: items in a table, one open beside it, a chart, kept in the browser, saved to a file, undone', ['main.tsx     puts it together: the panels, every command with its key, the menus', 'info.ts      its panels and how they lie', 'work.ts      what it holds and may do, held by work.test.ts', 'panels.tsx   what each panel draws', 'states.ts    what look pictures of it besides its opening', 'app.css      where its own parts stand']],
};
FILES.drawn = ['a small whole panel: a line drawn in SVG over two axes, each of its points dragged or moved by the arrows', FILES.list[1]];

function made(name, into, kind) {
  if (!/^[a-z][a-z0-9-]*$/.test(name ?? '')) fail('Give the panel a name in small letters, as shift-handover.');
  const folder = into;
  const from = join(HERE, 'panel', kind);
  const files = readdirSync(from);
  const there = files.filter((file) => existsSync(join(folder, file)));
  if (there.length) fail(`${folder} has a ${there.join(', a ')} already: nothing was written.`);
  const words = name.split('-');
  const said = { __Name__: words.map((one) => one[0].toUpperCase() + one.slice(1)).join(''), __name__: name, __Title__: `${words[0][0].toUpperCase()}${words.join(' ').slice(1)}`, __KIT__: relative(folder, KIT).replaceAll('\\', '/') };
  mkdirSync(folder, { recursive: true });
  for (const file of files) writeFileSync(join(folder, file), readFileSync(join(from, file), 'utf8').replace(/__(?:Name|name|Title|KIT)__/g, (one) => said[one]));
  const here = relative(process.cwd(), folder) || '.';
  const [is, its] = FILES[kind];
  console.log(`${here} is ${is}.
${its.map((one) => `  ${one}`).join('\n')}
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

if (what === 'new') made(named, resolve(after('--to') ?? join(after('--in') ?? 'panels', named ?? '')), rest.includes('--app') ? 'app' : rest.includes('--drawn') ? 'drawn' : 'list');
else if (what === 'play') {
  const { play } = await import('./bench/play.mjs');
  try { process.exitCode = await play(resolve(named ?? '.'), rest); }
  catch (error) { fail(error.message); }
}
else if (what === 'look' && existsSync(join(resolve(named ?? '.'), 'main.tsx'))) {
  const { looked } = await import('./bench/app.mjs');
  const began = performance.now();
  const { wrong, pictures, says } = await looked(resolve(named ?? '.'));
  for (const one of wrong) console.log(`wrong: ${one}`);
  if (says) console.log(says);
  for (const one of pictures) console.log(`look at ${relative(process.cwd(), one)}`);
  console.log(`${wrong.length ? `${wrong.length} wrong` : 'nothing wrong that can be told from here: look at the pictures'}, in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  process.exitCode = wrong.length ? 1 : 0;
} else if (what === 'page') {
  const { paged } = await import('./bench/app.mjs');
  const folder = resolve(named ?? '.');
  if (!existsSync(join(folder, 'main.tsx'))) fail(`${folder} has no main.tsx: make an app with \`new <name> --app\`, or give its folder.`);
  const out = resolve(after('--out') ?? join(folder, 'dist/index.html'));
  const why = await paged(folder, out);
  if (why) fail(`it does not build:\n${why}`);
  console.log(`${relative(process.cwd(), out)}: one page, everything in it, that opens by itself`);
} else if (what === 'look') {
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
  process.exitCode = lines.length ? 1 : 0;
} else if (what === 'bench' || what === 'keep') {
  const { bench } = await import('./bench/server.mjs');
  const folder = folderOf(named);
  const there = what === 'bench' ? await kept(folder) : null;
  console.log(there ? `The bench is up already: ${there}/` : `The bench is at ${await bench(folder)} and draws each change as it is saved. Ctrl+C ends it.`);
} else if (what === 'build') {
  const { built } = await import('./bench/build.mjs');
  const out = resolve(after('--out') ?? join(named ?? '.', '.bench/part.js'));
  const why = await built(folderOf(named), out);
  if (why) fail(`it does not build:\n${why}`);
  console.log(`${relative(process.cwd(), out)}: serve it with the app, and takePart(app, its address) puts it in, or in place of the one before`);
} else if (what === 'stop') {
  const there = await kept(folderOf(named));
  if (there) await fetch(`${there}/stop`).catch(() => {});
  console.log(there ? 'stopped' : 'there was none');
} else fail('panel.mjs new <name> [--drawn | --app] [--in folder | --to folder] | look <folder> | play <folder> [--changed paths...] | bench <folder> | build <folder> --out file.js | page <folder> --out file.html | stop <folder>');
