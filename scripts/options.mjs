// What an app may leave out, and the question each new one is asked (moonglass-250): does an app that does not give it get what it got
// before? So is each detected change of default, each name no longer in its file, and each class no longer in the styles. The
// compiler says nothing of most of them, and that is how a list that holds nothing came
// to be shown as loading in an app that compiled. The answers stand in updates/alarms.json, against the commit they are counted from:
// "as before", or the id of the note that says what changed.
//
//   node scripts/options.mjs          what is new, with its answer
//   node scripts/options.mjs --check  fails on one with no answer, and on an answer to nothing

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

import { git, holds, readUpdates } from './updates.mjs';

const root = join(import.meta.dirname, '..');
export const MODULES = process.env.MOONGLASS_NODE_MODULES ?? join(root, 'node_modules');
/** Every file under a folder, by its path from there. */
export function filesUnder(folder, at = folder) {
  return readdirSync(at).flatMap((name) => (statSync(join(at, name)).isDirectory() ? filesUnder(folder, join(at, name)) : [relative(folder, join(at, name))]));
}

/** The files of a commit under these paths, each by its path with its bytes. */
export function treeOf(commit, under) {
  const paths = git(['ls-tree', '-r', '--full-tree', '--name-only', commit, ...under]).trim().split('\n').filter(Boolean);
  const said = execFileSync('git', ['cat-file', '--batch'], { cwd: root, input: paths.map((path) => `${commit}:${path}`).join('\n'), maxBuffer: 1e9 });
  const out = new Map();
  let at = 0;
  for (const path of paths) {
    const line = said.indexOf(10, at);
    const size = Number(said.toString('utf8', at, line).split(' ')[2]);
    out.set(path, said.subarray(line + 1, line + 1 + size));
    at = line + size + 2;
  }
  return out;
}

/** The source of a commit, or with none said as it stands here, by its path, as text. */
export const sourceOf = (commit) => new Map(commit ? [...treeOf(commit, ['src'])].map(([path, bytes]) => [path, bytes.toString()]) : filesUnder(join(root, 'src')).map((path) => [`src/${path}`, readFileSync(join(root, 'src', path), 'utf8')]));

/** What tsc declares of a source: each file's declarations, with no comments. */
async function declared(source) {
  const folder = mkdtempSync(join(tmpdir(), 'moonglass-options-'));
  try {
    for (const [path, text] of source) {
      if (!/\.tsx?$/.test(path)) continue;
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), text);
    }
    symlinkSync(MODULES, join(folder, 'node_modules'));
    const { compilerOptions } = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
    writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify({ compilerOptions: { ...compilerOptions, noEmit: false, declaration: true, emitDeclarationOnly: true, outDir: 'out', rootDir: 'src' }, include: ['src'] }));
    const said = await new Promise((done) => {
      const ran = spawn(join(MODULES, '.bin/tsc'), ['-p', '.'], { cwd: folder });
      let out = '';
      ran.stdout.on('data', (more) => (out += more));
      ran.on('close', () => done(out));
      ran.on('error', (error) => done(error.message));
    });
    if (!existsSync(join(folder, 'out'))) throw new Error(`tsc declared nothing of the source: ${said.slice(0, 300)}`);
    return new Map(filesUnder(join(folder, 'out')).map((path) => [`src/${path.replace(/\.d\.ts$/, '')}`, readFileSync(join(folder, 'out', path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A list at its commas, but for those inside brackets and quotes. */
function parted(text) {
  const out = [''];
  let deep = 0;
  let quote = '';
  for (const mark of text) {
    if (quote) quote = mark === quote ? '' : quote;
    else if ('\'"`'.includes(mark)) quote = mark;
    else if ('([{'.includes(mark)) deep += 1;
    else if (')]}'.includes(mark)) deep -= 1;
    if (mark === ',' && !deep && !quote) out.push('');
    else out[out.length - 1] += mark;
  }
  return out.map((one) => one.trim()).filter(Boolean);
}

/** The defaults a component gives what it is not told, `file#Name.option` to what is written there. */
export function defaultsOf(source) {
  const out = new Map();
  for (const [path, text] of source) {
    if (!path.endsWith('.tsx')) continue;
    const signatures = /^export function (\w+)(?:<[^>]*>)?\(\{([^\n]*)\}: /gm;
    const bodies = /^export function (\w+)(?:<[^>]*>)?\(props: [^\n]*\{\s*const \{([^\n]*)\} = props;/gm;
    for (const [, name, given] of [...text.matchAll(signatures), ...text.matchAll(bodies)])
      for (const one of parted(given)) {
        const said = /^(\w+)(?:: \w+)?(?: = (.+))?$/.exec(one);
        if (said) out.set(`${path.replace(/\.tsx$/, '')}#${name}.${said[1]}`, said[2] ?? '');
      }
  }
  return out;
}

/** What an app may leave out of a source: each option, whose options each name takes over, and the defaults. */
export async function optionsOf(source) {
  const options = new Set();
  const takes = new Map();
  const names = new Set();
  const localTypes = new Set();
  for (const [path, text] of source) if (path.endsWith('.css')) for (const [one] of text.matchAll(/\.mg-[\w-]+/g)) names.add(one);
  for (const [path, text] of await declared(source)) {
    // In a module, declaration emit keeps local types needed to describe the exports and drops
    // implementation details. A script with no exports can declare unrelated globals.
    const hasExports = /^export /m.test(text);
    let name = null;
    for (const line of text.split('\n')) {
      // What is declared stands at the left edge, and what it holds further in.
      const begins = /^(?:export )?(?:declare )?(?:abstract )?(?:function|const|interface|type|class) (\w+)(.*)/.exec(line);
      if (begins) name = begins[1];
      if (begins && line.startsWith('export ')) names.add(`${path}#${name}`);
      else if (begins && hasExports && /^(?:declare )?(?:abstract )?(?:interface|type|class) /.test(line)) localTypes.add(`${path}#${name}`);
      if (!name) continue;
      const over = /^export (?:declare )?interface \w+(?:<.*?>)? extends (.*) \{/.exec(line)?.[1] ?? (begins && / & [A-Z]/.test(begins[2]) ? begins[2] : '');
      for (const [one] of over.matchAll(/\b[A-Z]\w+/g)) takes.set(name, [...(takes.get(name) ?? []), one]);
      for (const one of line.matchAll(/(?:^|[\s{;(,])(\w+)\?(?=[:(<])/g)) options.add(`${path}#${name}.${one[1]}`);
    }
  }
  return { options, takes, names, localTypes, defaults: defaultsOf(source) };
}

const ownerOf = (option) => option.slice(0, option.lastIndexOf('.'));

/**
 * What is to be answered, by what stood before and what stands now. A part that is itself new is asked nothing, since no app had it,
 * but for one whose options a part that stood before takes over.
 */
export function asked(before, now) {
  const had = new Set(before.names);
  for (const option of before.options) had.add(ownerOf(option));
  const names = new Set([...had].map((one) => one.split('#')[1]));
  const taken = new Set([...now.takes].filter(([name]) => names.has(name)).flatMap(([, over]) => over));
  const fresh = [...now.options].filter((one) => {
    const owner = ownerOf(one);
    return !before.options.has(one) && (had.has(owner) || before.localTypes?.has(owner) || taken.has(owner.split('#')[1]));
  });
  const other = [...now.defaults].filter(([one, said]) => before.defaults.has(one) && before.defaults.get(one) !== said && !fresh.includes(one)).map(([one]) => `${one} by default`);
  const gone = [...before.names].filter((one) => !now.names.has(one)).map((one) => `${one} gone`);
  return [...fresh, ...other, ...gone].sort();
}

/** What is wrong with the answers, each in a sentence. */
export function faultsOfAnswers(answers, wanted, ids) {
  const faults = [];
  for (const one of wanted) {
    if (answers[one]) continue;
    const asks = one.endsWith(' gone') ? ': where does an app that names it go now?' : one.endsWith(' by default') ? ' is another now: does an app that does not give it get what it got before?' : ' is new: does an app that does not give it get what it got before?';
    faults.push(`${one}${asks} Write "as before" in updates/alarms.json, or the id of the note that says what changed`);
  }
  for (const [one, said] of Object.entries(answers)) {
    if (!wanted.includes(one)) faults.push(`${one} is answered in updates/alarms.json, and nothing asks it`);
    else if (said !== 'as before' && !ids.includes(said)) faults.push(`${one} is answered "${said}", which is no note's id`);
  }
  return faults;
}

if (process.argv[1] === import.meta.filename) {
  const { since, options: answers } = JSON.parse(readFileSync(join(root, 'updates/alarms.json'), 'utf8'));
  if (!holds(since)) {
    console.log(`${since} is not in this repository, so what is new since it is not asked`);
    process.exit(1);
  }
  const [before, now] = await Promise.all([optionsOf(sourceOf(since)), optionsOf(sourceOf())]);
  const wanted = asked(before, now);
  if (process.argv.includes('--check')) {
    const faults = faultsOfAnswers(answers, wanted, readUpdates().flatMap((one) => one.changes.map((change) => change.id)));
    for (const fault of faults) console.log(fault);
    if (!faults.length) console.log(`pass ${wanted.length} answered`);
    process.exitCode = faults.length ? 1 : 0;
  } else {
    for (const one of wanted) console.log(`${one.padEnd(64)} ${answers[one] ?? '?'}`);
  }
}
