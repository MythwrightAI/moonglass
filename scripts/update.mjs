// What a newer moon glass asks of an app, looked for in the app itself (moonglass-250):
//
//   node scripts/update.mjs <the app's folder>               from the commit its checked-with.toml names to the source as it stands here
//   node scripts/update.mjs <the app's folder> --to <commit> to a commit
//   node scripts/update.mjs <the app's folder> --from 0.341.0 from a version said by hand, or a commit, where the app's record names none
//   node scripts/update.mjs <the app's folder> --json        the same for a program
//   node scripts/update.mjs <the app's folder> --write       apply only plain moves and renames
//   node scripts/update.mjs --kept                           every note run on the lines kept for it (the gate)
//
// Without --write it only looks. Copies of it are typed in a folder of the system's, with the source it is on now, with
// the new one, and with the new one made to ask for each change, one to a compile, since two asked at once give one complaint for both.
// It ends with 0 where nothing is left, 1 where something is, and 2 where it cannot say: a note it does not understand, an app that
// does not type as it stands, or a complaint no note explains is said to be unsettled, and never to be nothing.
//
// checked-with.toml is the app's own record, and the only one:
//
//   moonglass = "0.252.0"
//   commit = "8843f56"
//   at = "target/moonglass/pinned"                         or ../moonglass; inferred from paths or sibling imports
//   [settled]
//   "one-press-opens-a-card ui/board.tsx 3f2a91c0" = "why"  a place somebody has looked at; it is asked again once those lines change
//   "no-spelling-unless-asked" = "the new"                 a choice, made once for the whole app

import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { atOnceHere, turns } from './atonce.mjs';
import { MODULES, sourceOf } from './options.mjs';
import { ownFolder, replaceFiles, replacement } from './updatefiles.mjs';
import { syntaxOf } from './syntax.mjs';
import { aboutUpdates, asksOf, askedSource, byVersion, faultsOf, git, holds, lineOf, readUpdates, saidByHand, targetOf, stillAsked, understood, updatesFor } from './updates.mjs';

const CODE = /\.[cm]?[jt]sx?$/;
const OTHER = /\.(css|json|toml|html|md|markdown)$/;
const LEFT_OUT = ['.git', 'node_modules', 'target', 'dist'];
// Each compile on one thread, which takes some hundreds of megabytes.
const AT_ONCE = atOnceHere();
const compiling = turns(AT_ONCE);
const stopped = ({ code, signal }) => signal === 'SIGKILL' || code === 137;

/** Why a compile that says nothing to go on did not finish, in sentences for the person reading them. */
function unfinished({ code, signal, error, errors, out }, tsc) {
  const begins = 'The compiler could not finish:';
  if (error) return `${begins} it was not found or could not be started, at ${tsc} (${error.message}). Fill node_modules (npm ci), or set MOONGLASS_NODE_MODULES to one that has typescript.`;
  if (stopped({ code, signal })) return `${begins} the system stopped it (${signal ?? `code ${code}`}), most likely for want of memory, also when it was run again with fewer beside it. Close something that takes much memory, or ask for fewer at once with MOONGLASS_COMPILERS=2, and run this again.`;
  const last = (errors.trim() || out.trim()).split('\n').slice(-5).map((line) => line.slice(0, 200)).join('\n');
  const how = signal ? `the signal ${signal} ended it.` : `it ended with code ${code} and listed no fault.`;
  return `${begins} ${how} ${last ? `Its last lines:\n${last}` : 'It wrote nothing.'}`;
}

// Follow links for the report. Track only ancestors so two aliases of the
// same directory are both visible without walking a cycle.
function filesOf(folder, snapshot = new Map()) {
  const files = new Map();
  const home = realpathSync(folder);
  const ancestors = new Set();
  function visit(at) {
    const real = realpathSync(at);
    if (ancestors.has(real)) return;
    ancestors.add(real);
    for (const name of readdirSync(at)) {
      if (LEFT_OUT.includes(name)) continue;
      const path = join(at, name);
      let about;
      try { about = statSync(path, { throwIfNoEntry: false }); }
      catch (error) {
        if (error.code === 'ELOOP') continue;
        throw error;
      }
      if (about?.isDirectory()) visit(path);
      else if (about?.isFile() && (CODE.test(name) || OTHER.test(name)) && about.size < 2e6) {
        const file = relative(folder, path);
        const bytes = readFileSync(path);
        const text = bytes.toString('utf8');
        const why = realpathSync(path) !== join(home, file) ? 'reached through a symbolic link'
          : !bytes.equals(Buffer.from(text)) ? 'the file is not UTF-8' : null;
        files.set(file, text);
        snapshot.set(file, { bytes, why });
      }
    }
    ancestors.delete(real);
  }
  visit(folder);
  return files;
}

/** What checked-with.toml says: its lines of words, and what was settled. */
export function readRecord(text) {
  const out = { settled: {} };
  let part = null;
  for (const line of text.split('\n')) {
    part = /^\s*\[(\w+)\]/.exec(line)?.[1] ?? part;
    const said = /^\s*(?:"([^"]+)"|([\w-]+))\s*=\s*"([^"]*)"/.exec(line);
    if (!said) continue;
    if (part === 'settled') out.settled[said[1] ?? said[2]] = said[3];
    else if (part === null) out[said[1] ?? said[2]] = said[3];
  }
  return out;
}

/** A pin inside the app or the one sibling we stage beside it. */
function safePlace(path) {
  if (path === '../moonglass') return true;
  return path.trim() === path && !/[\\:\0]/.test(path) && path.split('/').every((part) => part && !['.', '..', 'node_modules'].includes(part));
}

function* importsOf(text) {
  for (const match of text.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g)) yield match[1];
}

// Only the update trial adds the kit files named from outside src. Never use
// a working copy to fill a gap in an older tree, or follow a symbolic link.
function extraFile(commit, path) {
  if (commit) {
    const entry = git(['ls-tree', '-z', '--full-tree', commit, '--', ':(literal)' + path]);
    const blob = /^100[0-7]{3} blob ([0-9a-f]+)/.exec(entry);
    return blob ? git(['cat-file', 'blob', blob[1]]) : undefined;
  }
  let file = join(import.meta.dirname, '..');
  const parts = path.split('/');
  for (const [index, part] of parts.entries()) {
    file = join(file, part);
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (index === parts.length - 1) return info?.isFile() ? readFileSync(file, 'utf8') : undefined;
    if (!info?.isDirectory()) return;
  }
}

function trialSource(commit, files, place) {
  const source = sourceOf(commit);
  const app = resolve('trial', 'app');
  const kit = resolve(app, place);
  const seen = new Set();
  function follow(file, text) {
    if (!CODE.test(file)) return;
    for (const name of importsOf(text)) {
      const target = resolve(dirname(file), name);
      if (!target.startsWith(kit + sep)) continue;
      const path = relative(kit, target).split(sep).join('/');
      if (path.startsWith('src/') || /[\\:\0]/.test(path) || path.split('/').some(part => LEFT_OUT.includes(part))) continue;
      for (const suffix of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
        const key = path + suffix;
        if (source.has(key)) break;
        if (seen.has(key)) continue;
        seen.add(key);
        const extra = extraFile(commit, key);
        if (extra === undefined) continue;
        source.set(key, extra);
        follow(join(kit, key), extra);
        break;
      }
    }
  }
  for (const [file, text] of files) follow(resolve(app, file), text);
  return source;
}

function placeOf(record, files) {
  const chosen = record.at ?? /"moonglass\/\*"\s*:\s*\[\s*"([^"]*)\/src\/\*"/.exec(files.get('tsconfig.json') ?? '')?.[1];
  if (chosen !== undefined) return chosen.replace(/^\.\//, '').replace(/\/$/, '');
  for (const [file, text] of files) {
    if (!CODE.test(file)) continue;
    for (const path of importsOf(text)) {
      if (join(dirname(file), path).startsWith(join('..', 'moonglass') + sep)) return '../moonglass';
    }
  }
  return null;
}

/** What tsc says of an app with a source, in a folder of its own that is gone after. */
export async function typed(app, files, place, source) {
  if (!safePlace(place)) throw new Error('Choose a folder inside the app or ../moonglass.');
  const parent = mkdtempSync(join(tmpdir(), 'moonglass-update-'));
  const folder = join(parent, 'app');
  const kit = join(folder, place) + sep;
  const put = (base, path, text) => {
    const file = resolve(base, path);
    if (!file.startsWith(base)) throw new Error(`Outside the compile folder: ${path}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    for (const [path, text] of files) put(folder + sep, path, text);
    for (const [path, text] of source) put(kit, path, text);
    // Keep explicit ./node_modules paths working as well as bare imports in both trees.
    const modules = existsSync(join(app, 'node_modules')) ? resolve(app, 'node_modules') : resolve(MODULES);
    symlinkSync(modules, join(folder, 'node_modules'));
    if (place === '../moonglass') symlinkSync(modules, join(folder, place, 'node_modules'));
    // An incremental app may name a build-info file outside its own tree even with --noEmit.
    const built = join(parent, 'compile.tsbuildinfo');
    const tsc = join(MODULES, '.bin/tsc');
    const compile = () => new Promise((done) => {
      // Each compile is a whole one: what a compiler left half written is not read.
      rmSync(built, { force: true });
      const args = ['--noEmit', '--incremental', '--tsBuildInfoFile', built,
        '--pretty', 'false', '--listFiles', '--singleThreaded', '--noErrorTruncation', '-p', '.'];
      const ran = spawn(tsc, args, { cwd: folder });
      let out = '';
      let errors = '';
      ran.stderr.on('data', (more) => (errors = (errors + more).slice(-2000)));
      ran.stdout.on('data', (more) => (out += more));
      ran.on('close', (code, signal) => done({ code, signal, out, errors }));
      ran.on('error', (error) => done({ error, out, errors }));
    });
    // Only what the system stopped is run again: a fault the compiler reports, or ends with, is said as it is.
    const ended = await compiling(compile, stopped, () => {
      // ./check counts these and says how many.
      if (process.env.MOONGLASS_RERUNS) appendFileSync(process.env.MOONGLASS_RERUNS, 'again\n');
    });
    const { code, out } = ended;
    if (ended.error || !(code === 0 || (code === 1 && /error TS\d+/.test(out)))) throw new Error(unfinished(ended, tsc));
    const said = [];
    let met = false;
    for (const line of out.split('\n')) {
      const at = /^(\S.*?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(line);
      if (at) said.push({ file: relative(folder, resolve(folder, at[1])), line: Number(at[2]), col: Number(at[3]), code: at[4], text: at[5] });
      else if (said.length && /^\s/.test(line)) said.at(-1).text += ` ${line.trim()}`;
      else if (/^error TS/.test(line)) said.push({ file: 'tsconfig.json', line: 0, col: 0, code: line.slice(6, 12), text: line });
      else if (line.endsWith('.ts') || line.endsWith('.tsx')) met ||= resolve(folder, line).startsWith(kit);
    }
    // TypeScript may qualify a type with its absolute module path, even inside a longer diagnostic.
    for (const base of new Set([parent, realpathSync(parent)])) {
      for (const prefix of new Set([base + sep, base.replaceAll(sep, '/') + '/'])) {
        for (const fault of said) fault.text = fault.text.replaceAll(prefix + 'app/', '').replaceAll(prefix + 'app' + sep, '').replaceAll(prefix, '../');
      }
    }
    // What stands in the source itself is not the app's.
    return { met, said: said.filter((one) => !resolve(folder, one.file).startsWith(kit)) };
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
}

/** Each of these done, so many at once, in their order. */
async function eachOf(list, run) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < list.length) {
      const at = next++;
      out[at] = await run(list[at]);
    }
  }));
  return out;
}

const locationOf = (one) => `${one.file}:${one.line}:${one.col}`;
const keyOf = (one) => `${locationOf(one)}:${one.code}`;
const lineAt = (text, line) => text.split('\n')[line - 1] ?? '';
const offsetOf = (text, { line, col }) => text.split('\n').slice(0, line - 1).reduce((sum, one) => sum + one.length + 1, 0) + col - 1;
const named = (text, name) => new RegExp(`(?<![\\w$])${name}(?![\\w$])`).test(text);

/** A word as it is written, and not as the end of a longer one (`data-look` is no `look`). */
function* positions(line, word) {
  for (let at = line.indexOf(word); at >= 0; at = line.indexOf(word, at + 1)) {
    if (/^\w/.test(word) && /[\w-]/.test(line[at - 1] ?? '')) continue;
    if (/\w$/.test(word) && /[\w-]/.test(line[at + word.length] ?? '')) continue;
    yield at;
  }
}

// A parameter, a rest and a name taken out of one, each with no type of its own.
const UNTYPED = ['TS7006', 'TS7019', 'TS7031'];

/** What is declared at a file's left edge round a line. */
function declaredAt(text, line) {
  const lines = text.split('\n');
  let from = line - 1;
  while (from > 0 && !/^(?:export |async |function|const |let |class |type |interface )/.test(lines[from])) from -= 1;
  let to = from;
  while (to < lines.length - 1 && (to < line - 1 || /^\s|^$/.test(lines[to + 1]) || /^[)\]}]/.test(lines[to + 1]))) {
    to += 1;
    if (/^[)\]}]/.test(lines[to]) && to >= line - 1) break;
  }
  return lines.slice(from, to + 1).join('\n');
}

const READ = /\b(?:await|fetch\(|useState|useSyncExternalStore|setTimeout|setInterval|EventSource|WebSocket|pagedSource\()|\.then\(/;

/** Why a list is not known to be in the app's hand from the first, or null where its own lines show that it is. Given to a component, `element` is its tag. */
export function notInHand(text, place, element = null) {
  const own = declaredAt(text, place.line);
  if (READ.test(own)) return 'it is read over time';
  const given = element ? /\b(?:rows|offers|shown)=\{([^}]*)\}/.exec(element)?.[1].trim() : own.slice(own.indexOf('=') + 1);
  if (given === undefined) return 'what it holds is not written there';
  if (!element && /^(?:export )?(?:async )?function|=>\s*\(?\{?\s*$/.test(own.split('\n')[0])) return 'it is made of what a function is handed';
  if (element && given.startsWith('[')) return null;
  const names = element ? [/^\w+/.exec(given)?.[0] ?? ''] : [...given.matchAll(/(?<![.\w'"])[A-Za-z_$][\w$]*/g)].map((one) => one[0]);
  for (const name of names) {
    if (new RegExp(`^(?:export )?let ${name}\\b`, 'm').test(text) || new RegExp(`\\b${name}\\.(?:push|splice|unshift|set|add|clear)\\(|\\b${name}\\.length = `).test(text)) return 'what it holds changes after it is made';
    if (element && !new RegExp(`^(?:export )?const ${name}\\b`, 'm').test(text)) return 'what it holds comes from elsewhere';
  }
  return null;
}

/** A change's own line put into an app's text at a place, or null where it has no such line or the place is not plain. */
export function withLine(text, change, place) {
  const { edit = {}, keep = {}, find } = change.typescript;
  const at = offsetOf(text, place);
  const put = (where, what) => text.slice(0, where) + what + text.slice(where);
  const attribute = edit.attribute ?? keep.attribute;
  if (attribute) {
    if (place.word) return put(at + place.word.length, ` ${attribute}`);
    const tag = /^[A-Z]\w*/.exec(text.slice(at))?.[0];
    return tag && text[at - 1] === '<' ? put(at + tag.length, ` ${attribute}`) : null;
  }
  if (edit.property) {
    if (text[at] === '{') return put(at + 1, ` ${edit.property},`);
    const found = /(?:return|=|\()\s*\(?\{/.exec(text.slice(at));
    return found && !text.slice(at, at + found.index).includes('\n\n') ? put(at + found.index + found[0].length, ` ${edit.property},`) : null;
  }
  if (edit.words) return place.word ? text.slice(0, at) + edit.words[place.word] + text.slice(at + place.word.length) : null;
  if (edit.path) {
    const moved = find.paths.find((one) => one.name === place.name);
    const line = lineAt(text, place.line);
    // Alone in its braces, the path is changed; beside others it is a person's.
    if (!new RegExp(`\\{\\s*(?:type )?${moved.name}\\s*\\}`).test(line)) return null;
    const from = moved.from.replace('src/', '');
    return line.includes(from) ? text.replace(line, () => line.replace(from, moved.to.replace('src/', ''))) : null;
  }
  return null;
}

const digest = (words) => createHash('sha1').update(words).digest('hex').slice(0, 8);

/** Keep the original three-line mark for a place whose line stands once in its file. For repeated lines, grow each
 * matching group separately until the surrounding lines (or the ends of the file) tell them apart. How many places
 * share a line is in their marks too: with one taken away or added, another can stand in the very lines of one settled. */
function marksOf(id, files, places) {
  const marks = new Map();
  for (const [file, inFile] of Map.groupBy(places, (one) => one.file)) {
    const lines = files.get(file).split('\n').map((line) => line.trim());
    const rows = Map.groupBy(inFile, (one) => one.line - 1);
    const original = (at) => [lines[at - 1], lines[at], lines[at + 1]].join('\n');
    const alike = Map.groupBy(rows.keys(), (at) => lines[at]);
    let groups = [...Map.groupBy(rows.keys(), original).values()];
    for (let radius = 1; groups.length; radius++) {
      const next = [];
      for (const group of groups) {
        if (group.length > 1) {
          // Only the next pair can differ. JSON distinguishes a file boundary from an empty line.
          const wider = Map.groupBy(group, (at) => JSON.stringify([lines[at - radius - 1], lines[at + radius + 1]]));
          next.push(...wider.values());
          continue;
        }
        const at = group[0];
        const many = alike.get(lines[at]).length;
        const context = many === 1 ? original(at) : JSON.stringify([many, ...Array.from({ length: 2 * radius + 1 }, (_, i) => lines[at - radius + i])]);
        const row = rows.get(at).sort((a, b) => a.col - b.col);
        row.forEach((one, index) => {
          const key = row.length === 1 ? context : JSON.stringify([context, index]);
          marks.set(one, `${id} ${file} ${digest(key)}`);
        });
      }
      groups = next;
    }
  }
  return marks;
}

/** Looks an app through: what each change finds in it, what was settled, and what cannot be said. */
export async function look(folder, { today = new Date().toISOString().slice(0, 10), updates = readUpdates(), to = null, by = null, lines = null, mended = null, parse = syntaxOf, trial = null, baseline = null, snapshot = new Map() } = {}) {
  const app = resolve(folder);
  const files = lines ? new Map(lines) : filesOf(app, snapshot);
  const unsettled = [];
  const not = (why) => ({ from: null, to, changes: [], taken: [], unsettled: [why] });
  if (by === null && !files.has('checked-with.toml')) return not('There is no checked-with.toml: write the version and the commit of moon glass the app was last checked with, as moonglass = "0.252.0" and commit = "8843f56", or say the version by hand, as --from 0.252.0');
  const record = readRecord(files.get('checked-with.toml') ?? '');
  const hand = by === null ? null : saidByHand(by);
  if (hand?.why) return not(hand.why);
  if (hand) record.commit = hand.commit;
  else if (!record.commit || !holds(record.commit)) return not(`Its checked-with.toml names ${record.commit ? `the commit ${record.commit}, which is not in this repository` : 'no moon glass commit'}: say the version it was last checked with by hand, as --from ${record.moonglass ?? '0.341.0'}`);
  if (to && !holds(to)) return not(`${to} is no commit of this repository`);
  const version = JSON.parse(git(['show', `${record.commit}:package.json`])).version;
  if (!hand && record.moonglass !== version) unsettled.push(`Its checked-with.toml says ${record.moonglass ?? 'no version'}, and its commit is ${version}`);
  const { oldest } = aboutUpdates();
  if (byVersion(version, oldest.version) < 0) unsettled.push(`It is on ${version}, and the notes begin at ${oldest.version}: what changed before that is in CHANGELOG.md alone`);
  const place = placeOf(record, files);
  if (place === null) return not('Where it takes moon glass from is not said: write at = "…" in its checked-with.toml, or "moonglass/*" among the paths of its tsconfig.json');
  if (!safePlace(place)) return not('Unsafe moon glass location. Choose a folder inside the app or ../moonglass in checked-with.toml.');
  const kitFolder = join(place) + sep;
  for (const file of files.keys()) if (file.startsWith(kitFolder)) files.delete(file);
  const reached = (commit, at) => {
    try {
      git(['merge-base', '--is-ancestor', commit, at]);
      return true;
    } catch {
      return false;
    }
  };
  const noted = (file, at) => {
    try {
      return JSON.parse(git(['show', `${at}:updates/${file}`])).changes.map((one) => one.id);
    } catch {
      return [];
    }
  };
  const way = updatesFor(updates, record.commit, to, { reached, noted });
  for (const one of way) {
    const edits = Object.keys(one.typescript?.edit ?? {});
    if (edits.length > 1 || edits.some((way) => !['property', 'attribute', 'words', 'path'].includes(way)))
      unsettled.push(`The edit in ${one.id} is not understood. Check the note.`);
  }
  for (const one of way) if (understood(one)) unsettled.push(`${one.id} (${one.version}) is not understood: ${understood(one)}`);
  const changes = way.filter((one) => !understood(one));
  const source = trialSource(to, files, place);
  const read = (file) => {
    if (!source.has(file)) throw new Error(`${file} is not there`);
    return source.get(file);
  };
  const retired = [];
  if (changes.some(one => one.kind === 'going')) {
    const history = updatesFor(updates, null, to, { reached, noted });
    for (const change of changes) {
      if (change.kind !== 'going') continue;
      try {
        const find = stillAsked(change, read, history);
        if (asksOf(change.typescript).length && !asksOf({ find }).length) retired.push(change.id);
        change.typescript = { ...change.typescript, find };
      } catch (error) {
        unsettled.push(error.message);
      }
    }
  }
  const asks = changes.filter((one) => !mended || mended.has(one.id)).flatMap((change) => asksOf(change.typescript).map((find) => ({ change, find })));
  const [was, now, ...answers] = await eachOf([mended || baseline ? null : trialSource(record.commit, files, place), source, ...asks], async (one) => {
    // Lines for the new one are not typed with the old.
    if (one === null) return baseline ?? { met: true, said: [] };
    try {
      if (one instanceof Map) return await typed(app, files, place, one);
      return await typed(app, files, place, new Map([...source, ...askedSource([{ id: one.change.id, typescript: { find: one.find } }], read)]));
    } catch (error) {
      return { failed: error.message };
    }
  });
  if (was.failed || now.failed) return not(was.failed ?? now.failed);
  if (!now.met) unsettled.push(`None of its files took moon glass from ${place}, so nothing was asked of the new one`);
  if (trial) Object.assign(trial, { files, was, now, edits: [] });

  const before = new Set(was.said.map(keyOf));
  const plain = now.said.filter((one) => !before.has(keyOf(one)));
  const known = new Set(now.said.map(keyOf));
  const explained = new Map();
  // Before a write, parse all code. Otherwise parse files with diagnostics or words to check.
  // Where they cannot be, every place is shown and every complaint said.
  const saying = new Set([...was.said, ...now.said, ...answers.flatMap((one) => one.said ?? []).filter((one) => !known.has(keyOf(one)))].map((one) => one.file));
  const beside = changes.flatMap(({ typescript: { find } }) => find.words || []);
  const toParse = new Map([...files].filter(([file, text]) => CODE.test(file) && (trial || saying.has(file) || beside.some((word) => text.includes(word)))));
  let syntax = new Map();
  try {
    if (toParse.size) syntax = parse(toParse);
    for (const [file, { faults }] of syntax) {
      if (!faults.length) continue;
      syntax.delete(file);
      for (const { line, message } of faults) unsettled.push(`${file}:${line} ${message} Please mend it and run this again.`);
    }
  } catch (error) {
    unsettled.push(`Its files could not be parsed (${error.message}), so a place may be shown that asks nothing, and a function said to have no types may be no more than the question's own`);
  }
  if (!baseline && !mended) {
    // A standing diagnostic appears in both compiles. A previously moved import
    // can also fail against the old source while the record still names it.
    const moved = changes.flatMap((one) => one.typescript.edit?.path ? one.typescript.find.paths : []);
    const old = was.said.filter((fault) => {
      const text = files.get(fault.file) ?? '';
      const at = offsetOf(text, fault) + Number(text.startsWith('\uFEFF'));
      return !syntax.get(fault.file)?.imports.some((one) =>
        (one.at === at || one.start - 1 === at) && moved.some((path) => path.name === one.name &&
          text.slice(one.start, one.end).endsWith('/' + path.to.slice(4))));
    });
    if (!trial && old.length) unsettled.push(`${old.length} faults stand in it with the moon glass it is on now (${old[0].file}:${old[0].line} the first): one of the new could hide behind them`);
    if (trial && !was.met && !was.said.length) unsettled.push('The old compile did not reach moon glass. Check the app’s paths.');
    if (trial) for (const fault of old) {
      if (!fault.line || !was.met || !now.said.some((one) => describe(one) === describe(fault)))
        unsettled.push('The old compile failed at ' + describe(fault));
    }
  }
  const tagAt = (one) => {
    const tags = syntax.get(one.file)?.tags;
    if (!tags?.length) return;
    const at = offsetOf(files.get(one.file), one);
    return tags.find((tag) => tag.at === at || tag.start === at);
  };
  /** Whether the least statement a place stands in takes in properties written elsewhere. */
  const takesIn = (one) => {
    const at = offsetOf(files.get(one.file), one);
    return syntax.get(one.file).statements.filter((each) => each.start <= at && at < each.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0]?.spread;
  };
  const inValue = (option, given, place) => {
    const text = files.get(given.file) ?? '';
    const [from, at] = [offsetOf(text, given), offsetOf(text, place)];
    return (syntax.get(given.file)?.values ?? []).some((one) => one.name === option && one.at === from && one.start <= at && at < one.end);
  };
  // A different module may supply an option to props declared outside a tag.
  // Cache both hits and misses for this app, excluding its own copy of the kit.
  const mentions = new Map();
  const appMentions = (word) => {
    if (!mentions.has(word)) {
      const found = files.entries().some(([file, text]) =>
        CODE.test(file) && !file.startsWith(kitFolder) && !positions(text, word).next().done);
      mentions.set(word, found);
    }
    return mentions.get(word);
  };
  const found = changes.map((change) => {
    const { find } = change.typescript;
    const places = [];
    const seen = new Set();
    const add = (one) => {
      const at = locationOf(one);
      if (!seen.has(at)) places.push(one);
      seen.add(at);
    };
    if (!change.over) for (const name of [...(find.itself ?? []), ...(find.paths ?? []).map((one) => one.name)])
      for (const one of plain) if (named(one.text, name) || named(lineAt(files.get(one.file) ?? '', one.line), name)) (explained.set(keyOf(one), change.version), add({ ...one, name }));
    asks.forEach((ask, at) => {
      if (ask.change !== change) return;
      const { said, failed } = answers[at];
      if (failed) return void unsettled.push(`${change.id} cannot be asked: ${failed}`);
      const { name, option } = targetOf([...(ask.find.require ?? []), ...(ask.find.refuse ?? [])][0]);
      const fresh = said.filter((one) => !known.has(keyOf(one)));
      const told = fresh.filter((one) => named(one.text, option ?? name));
      const explainedAt = new Set(told.map(locationOf));
      // Refused, an option gives the function written for it no types: that complaint is the question's own, inside its value and nowhere else.
      const own = (one) => option && UNTYPED.includes(one.code) && told.some((each) => each.file === one.file && inValue(option, each, one));
      for (const one of fresh) if (!explainedAt.has(locationOf(one)) && !own(one)) unsettled.push(`${change.id}: the compiler says something else at ${locationOf(one)} (${one.text.slice(0, 120)})`);
      for (const one of told) {
        const text = files.get(one.file) ?? '';
        const uses = option ? [] : text.split('\n').flatMap((line, n) =>
          [...line.matchAll(new RegExp(`(?<!\\w)${name}\\(`, 'g'))].map((match) => ({ ...one, line: n + 1, col: match.index + 1 })));
        for (const use of uses.length ? uses : [one]) add(use);
      }
    });
    for (const word of find.words ?? [])
      for (const [file, text] of files) {
        if (file === 'checked-with.toml' || (find.in && !find.in.some((kind) => file.endsWith(`.${kind}`)))) continue;
        text.split('\n').forEach((line, n) => {
          for (const at of positions(line, word)) add({ file, line: n + 1, col: at + 1, word, text: line.trim() });
        });
      }
    const shows = places.filter((one) => {
      if (!find.with) return true;
      const tag = tagAt(one);
      if (!syntax.has(one.file) || (tag ? tag.spread : takesIn(one))) return true;
      if (!tag) return find.with.some(appMentions);
      const written = files.get(one.file).slice(tag.start, tag.end);
      return find.with.some((each) => !positions(written, each).next().done);
    });
    const marks = marksOf(change.id, files, shows);
    const going = change.kind === 'going';
    const overdue = going && today > change.after;
    const choice = change.kind === 'choice' ? record.settled[change.id] : undefined;
    return {
      ...(going ? { after: change.after, overdue } : {}),
      id: change.id, version: change.version, kind: change.kind, says: change.says, decide: change.decide, over: change.over, whole: Boolean(find.whole), settled: choice, line: lineOf(change.typescript),
      places: shows.map((one) => {
        const text = files.get(one.file);
        const { edit = {}, keep } = change.typescript;
        // A line that says something new of the app is right only where the app's own lines show it; one that keeps a look is right anywhere.
        const tag = tagAt(one);
        let why = snapshot.get(one.file)?.why ?? null;
        if (!why && toParse.has(one.file) && !syntax.has(one.file)) why = 'the file could not be parsed';
        else if (!why && find.with && !tag) why = 'the option may be supplied separately';
        else if (!why && (edit.property || edit.attribute)) why = notInHand(text, one, tag ? text.slice(tag.start, tag.end) : null);
        const mark = marks.get(one);
        let put = null;
        if (edit.path || edit.words) {
          const at = offsetOf(text, one) + Number(!one.word && text.startsWith('\uFEFF'));
          const patch = replacement(text, change, one, syntax.get(one.file), at);
          if (!patch) why ??= edit.words ? 'outside a string or JSX text' : 'the import is not alone or its path is unclear';
          else if (!why) {
            put = patch;
            if (trial && !going && !change.over && record.settled[mark] === undefined)
              trial.edits.push({ ...patch, file: one.file, id: change.id, at });
          }
        } else if (!why) put = withLine(text, change, one);
        return { file: one.file, line: one.line, col: one.col, ...(one.word ? { word: one.word } : {}), ...(one.name ? { name: one.name } : {}), who: put === null ? 'person' : 'line', ...(why ? { why } : {}), ...(put === null && keep && !why ? { why: 'its place is not plain' } : {}), mark, settled: overdue ? undefined : record.settled[mark] ?? choice };
      }),
    };
  });
  for (const one of plain) if (!explained.has(keyOf(one))) unsettled.push(`The compiler says something no note explains at ${one.file}:${one.line}: ${one.text.slice(0, 160)}`);
  const newFaults = plain.map(one => ({ ...one, version: explained.get(keyOf(one)) ?? null }));
  return { newFaults, retired, from: { version, commit: record.commit, ...(hand?.first ? { first: true } : {}) }, to: to ?? 'the source as it stands here', changes: found.filter(one => one.kind !== 'going' || one.places.length), unsettled: [...new Set(unsettled)] };
}

/** What is left of it: a place nobody settled, of a change that was not withdrawn and is more than a look; a choice for the whole app is one. */
export const leftOf = ({ changes }, { keepMarks = false } = {}) =>
  changes
    .filter((one) => !one.over && one.kind !== 'looks' && (one.kind !== 'going' || one.overdue))
    .flatMap((one) => (one.whole ? (one.kind === 'choice' && one.settled === undefined ? [{ id: one.id, mark: one.id, who: 'person', whole: true }] : []) : one.places.filter((each) => each.settled === undefined).map((each) => ({ ...each, id: one.id, mark: !keepMarks && one.kind === 'choice' ? one.id : each.mark }))));

// Keep the per-use marks for history. A person can settle several uses with one choice.
export function workLeft(said) {
  const left = leftOf(said);
  const choices = new Set(left.filter((one) => one.mark === one.id).map((one) => one.id));
  const places = left.filter((one) => !choices.has(one.id));
  const uses = left.length - places.length;
  const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const remaining = count(places.length, 'place') + ' left';
  const decisions = count(choices.size, 'choice') + ', at ' + count(uses, 'place');
  return { choices, places, remaining, decisions };
}

/** A look-through for a person to read. */
export function report(said) {
  if (!said.from && said.unsettled.length) return said.unsettled.join('\n') + '\nThe remaining work is unknown.';
  const out = [];
  const { choices, places: places_, remaining, decisions } = workLeft(said);
  if (said.written) {
    for (const one of said.written) out.push(`${one.file}:${one.line}  ${one.before} → ${one.after}`);
    out.push(`${said.written.length} changes written. ${remaining}. ${decisions}.`, '');
    if (said.faults?.length) out.push('Existing faults:', ...said.faults.map(describe), '');
  }
  const places = (one) => one.places.map((each) => `      ${each.file}:${each.line}  ${each.settled !== undefined ? `settled: ${each.settled}` : each.who === 'line' ? 'the line below, then somebody looks' : `for a person${each.why ? `: ${each.why}` : ''}`}`);
  const about = (one) => [`  ${one.version}  ${one.says}`, ...places(one), ...(one.line && (one.whole || one.places.some((each) => each.who === 'line')) ? [`      ${one.kind === 'looks' || one.kind === 'choice' ? 'To keep it as it was' : 'The line'}: ${one.line}`] : []), ...(one.decide && (one.whole || one.places.length) ? [`      ${one.decide}`] : [])].join('\n');
  const settled = said.changes.filter((one) => one.settled !== undefined);
  const part = (head, list) => list.length && out.push(head, ...list.map(about), '');
  const live = said.changes.filter((one) => !one.over);
  const there = live.filter((one) => one.places.length || one.whole);
  if (said.from) out.push(`From ${said.from.version} (${said.from.commit.slice(0, 7)}${said.from.first ? ', the first commit of that version, so what came later under it is listed too' : ''}) to ${said.to}`, '');
  for (const [day, list] of Map.groupBy(there.filter(one => one.kind === 'going'), one => one.after))
    part(`Going after ${day}${list[0].overdue ? ' (overdue) — these places must be changed.' : ':'}`, list);
  part('To change or to look at:', there.filter((one) => !['looks', 'choice', 'going'].includes(one.kind)));
  part('To choose, the new or the old:', there.filter((one) => one.kind === 'choice' && one.settled === undefined));
  if (settled.length) out.push('Chosen:', ...settled.map((one) => `  ${one.version}  ${one.says}\n      ${one.settled}`), '');
  part('For the eye alone, and taken as it is:', there.filter((one) => one.kind === 'looks'));
  const none = live.filter((one) => !one.places.length && !one.whole);
  if (none.length) out.push(`Looked for and not there: ${none.map((one) => one.id).join(', ')}`, '');
  const over = said.changes.filter((one) => one.over);
  if (over.length) out.push(...over.map((one) => `Withdrawn since: ${one.says} ${one.over}`), '');
  if (said.unsettled.length) out.push('Unsettled, so this cannot be said to be all:', ...said.unsettled.map((one) => `  ${one}`), '');
  const overdue = new Set(there.filter(one => one.overdue).map(one => one.id));
  const offered = places_.find(one => !overdue.has(one.id));
  if (offered || choices.size) out.push('What somebody has looked at is settled in checked-with.toml, under [settled]; --json has every place\'s own words:', ...(offered ? [`  "${offered.mark}" = "why it is right"`] : []), ...(choices.size ? [`  "${[...choices][0]}" = "the new"`] : []), '');
  out.push(`${remaining}: ${places_.filter((one) => one.who === 'line').length} with a line to add and look at, ${places_.filter((one) => one.who === 'person').length} for a person. ${decisions}.${said.unsettled.length ? ` ${said.unsettled.length} thing${said.unsettled.length === 1 ? '' : 's'} unsettled.` : ''}`);
  if (said.written?.length) {
    const { version } = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
    out.push(`Update the app’s copy or pin of moon glass to ${version} before running the type check. A moved import can fail against the old version.`);
  }
  return out.join('\n');
}

/** Every note on the lines kept for it: each marked line is found by the notes it names and no other is, and with their lines put in, nothing is left but a person's. */
export async function keptFaults(folder = join(import.meta.dirname, '../updates/kept')) {
  const faults = [];
  const files = filesOf(folder);
  const marks = new Map();
  for (const [file, text] of files) text.split('\n').forEach((line, n) => { for (const one of line.matchAll(/asks ([a-z0-9-]+): (line|person)/g)) marks.set(`${one[1]} ${file}:${n + 1}`, one[2]); });
  const versions = [...readFileSync(join(import.meta.dirname, '../CHANGELOG.md'), 'utf8').matchAll(/^## (\d+\.\d+\.\d+)/gm)].map((match) => match[1]);
  faults.push(...faultsOf(readUpdates(), versions));
  if (faults.length) return { faults, count: marks.size, mended: 0 };
  const first = await look(folder);
  faults.push(...first.unsettled);
  const inactive = new Set([...(first.retired ?? []), ...readUpdates().flatMap(note =>
    note.changes.filter(one => one.kind === 'going' && one.withdrawn).map(one => one.id))]);
  for (const mark of marks.keys()) if (inactive.has(mark.split(' ')[0])) marks.delete(mark);
  const found = new Map(first.changes.flatMap((one) => one.places.map((each) => [`${one.id} ${each.file}:${each.line}`, each.who])));
  for (const [at, who] of marks) if (found.get(at) !== who) faults.push(found.has(at) ? `${at} is left to a ${found.get(at)}, and its mark says ${who}` : `${at} is marked, and not found`);
  for (const at of found.keys()) if (!marks.has(at)) faults.push(`${at} is found, and not marked`);
  // All the lines at once, the old with the new: from a file's end back, so that each stands where it was found.
  const changes = new Map(readUpdates().flatMap((one) => one.changes.map((change) => [change.id, change])));
  const mended = new Map(files);
  const all = first.changes.flatMap((one) => one.places.filter((each) => each.who === 'line').map((each) => ({ ...each, change: changes.get(one.id) })));
  for (const one of all.sort((a, b) => b.line - a.line || b.col - a.col)) {
    const put = withLine(mended.get(one.file), one.change, one);
    if (put === null) faults.push(`${one.change.id}: its line cannot be put in at ${one.file}:${one.line} once the others are`);
    else mended.set(one.file, put);
  }
  const second = await look(folder, { lines: mended, mended: new Set(all.map((one) => one.change.id)) });
  for (const one of second.unsettled) faults.push(`With every line put in: ${one}`);
  for (const one of second.changes) for (const each of one.places) if (each.who === 'line' && !changes.get(one.id).typescript.find.words) faults.push(`With every line put in, ${one.id} still finds ${each.file}:${each.line}`);
  return { faults, count: marks.size, mended: all.length };
}

const describe = (one) => `${locationOf(one)} ${one.code} ${one.text}`;

// Compare diagnostics at their translated positions, including multiplicity.
// An unrelated error disappearing must never pay for a new one.
async function writeChanges(folder, options) {
  const app = resolve(folder);
  const first = {};
  const snapshot = new Map();
  let said = { from: null, changes: [], unsettled: [] };
  try {
    ownFolder(app);
    said = await look(app, { ...options, snapshot, trial: first });
    said.written = [];
    if (!said.from) return said;
    const { files, edits, now, was } = first;
    said.faults = now.said;
    if (said.unsettled.length || !edits.length) return said;
    const next = new Map();
    const written = [];
    const byFile = Map.groupBy(edits, (one) => one.file);
    for (const [file, list] of byFile) {
      let text = files.get(file);
      let limit = text.length;
      for (const edit of list.sort((a, b) => b.start - a.start)) {
        const { start, end, before, after, id } = edit;
        const line = text.slice(0, start).split('\n').length;
        if (end > limit || text.slice(start, end) !== before || /[\r\n]/.test(after))
          throw new Error(`Check the overlapping or invalid change at ${file}:${line}.`);
        text = text.slice(0, start) + after + text.slice(end);
        edit.line = line;
        written.push({ file, line, before, after, id });
        limit = start;
      }
      next.set(file, text);
    }
    const shift = (file, at, line) => (byFile.get(file) ?? []).reduce((sum, edit) =>
      edit.end <= at && (line === undefined || edit.line === line) ? sum + edit.after.length - edit.before.length : sum, 0);
    const translated = (one) => {
      const text = files.get(one.file) ?? '';
      const at = offsetOf(text, one) + Number(text.startsWith('\uFEFF'));
      return { ...one, col: one.col + shift(one.file, at, one.line) };
    };
    const second = {};
    const result = await look(app, { ...options, snapshot, lines: new Map([...files, ...next]), trial: second,
      baseline: { ...was, said: was.said.map(translated) } });
    if (!result.from) throw new Error(result.unsettled.join('\n'));
    const problems = new Set(result.unsettled);
    // A diagnostic may echo a renamed literal. Allow exactly the original
    // message or its spelling after the replacements, at the same translated site.
    const previous = now.said.map(translated);
    for (const fault of second.now.said) {
      const index = previous.findIndex((old) => {
        if (keyOf(old) !== keyOf(fault)) return false;
        if (old.text === fault.text) return true;
        let message = old.text;
        for (const { before, after } of byFile.get(old.file) ?? [])
          message = message.replaceAll(before, () => after);
        return message === fault.text;
      });
      if (index < 0) problems.add('New fault at ' + describe(fault));
      else previous.splice(index, 1);
    }
    for (const { file, id, at } of edits) {
      const text = next.get(file);
      const places = result.changes.find((one) => one.id === id).places;
      for (const one of places) {
        if (one.file !== file) continue;
        const here = offsetOf(text, one) + Number(!one.word && text.startsWith('\uFEFF'));
        if (here === at + shift(file, at)) problems.add(`${id} still finds ${locationOf(one)}.`);
      }
    }
    if (problems.size) throw new Error([...problems].join('\n'));
    const warnings = replaceFiles(app, files, next, { snapshot });
    result.unsettled.push(...warnings);
    return { ...result, written: written.reverse(), faults: second.now.said };
  } catch (error) {
    return { ...said, written: [], unsettled: [...said.unsettled, error.message] };
  }
}

async function main() {
  const words = process.argv.slice(2);
  const after = (name) => (words.includes(name) ? words[words.indexOf(name) + 1] : null);
  const write = words.includes('--write');
  if (write && (words.includes('--kept') || words.includes('--to'))) {
    console.error('Use --write with an app and the current source, without --kept or --to.');
    return 2;
  }
  if (words.includes('--kept')) {
    const { faults, count, mended } = await keptFaults();
    for (const one of faults) console.log(one);
    console.log(faults.length ? `${faults.length} faults` : `pass ${count} kept lines found by their notes and no other, ${mended} mended by their lines`);
    return faults.length ? 1 : 0;
  }
  const folder = words.find((one, at) => !one.startsWith('--') && !['--to', '--from'].includes(words[at - 1]));
  if (!folder || !existsSync(folder)) {
    console.error('Say which app to look at: node scripts/update.mjs ../my-app');
    return 2;
  }
  const options = { to: after('--to'), by: words.includes('--from') ? (after('--from') ?? '') : null };
  const said = write ? await writeChanges(folder, options) : await look(folder, options);
  console.log(words.includes('--json') ? JSON.stringify({ ...said, left: said.from ? leftOf(said).length : null }, null, 2) : report(said));
  return said.unsettled.length ? 2 : leftOf(said).length ? 1 : 0;
}

if (process.argv[1] === import.meta.filename) process.exitCode = await main();
