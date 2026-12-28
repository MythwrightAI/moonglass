// What a version asks of an app (moonglass-250), as files a program reads: updates/<version>.json, one for each version that asks
// something or changes what an app gets. updates/README.md says how one is written. Here they are read, held to their form, and asked
// of the source as it stands; `scripts/update.mjs` does that for an app.
//
// A note has an envelope every part of the factory writes alike: its id, its version and commit, its kind, what it says, what a person
// decides (`decide`), and the lines of an app from before it (`kept`). What only this part asks stands apart under `typescript`: how its
// places in an app are found (`find`), the line that is safe to add (`edit`), and the line that keeps a look as it was (`keep`).
//
//   require  an option made required for the search, so that tsc names each use without it
//   refuse   an option or a function taken away for the search, so that tsc names each use of it
//   paths    a name that is in another file now: tsc says so with nothing done
//   itself   tsc says it with nothing done, of one of these names
//   words    text no compiler sees, looked for as it is written; `in` names the kinds of file where it counts, every one where none is said
//   whole    it is of the app as a whole, and nothing is looked for: `true`, or a sentence saying why every app meets it
//   with     and only where one of these is written beside it, since the change shows nowhere else
//
// A target is written `src/core/stands.ts#SaysStands.stands`: the file, the type or the component, its option.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
export const git = (words, more = {}) => execFileSync('git', words, { cwd: root, maxBuffer: 1e9, stdio: ['pipe', 'pipe', 'ignore'], ...more }).toString();

/** Whether this is a repository that holds the commit. */
export function holds(commit) {
  try {
    git(['cat-file', '-e', `${commit}^{commit}`]);
    return true;
  } catch {
    return false;
  }
}

/** Where a version was begun, in what git log says of package.json: the commits that wrote it there, the oldest first. */
export function begunIn(log, version) {
  const out = [];
  let commit = null;
  for (const line of log.split('\n')) {
    commit = /^commit:(\S+)$/.exec(line)?.[1] ?? commit;
    if (/^\+\s*"version":\s*"([^"]+)"/.exec(line)?.[1] === version) out.push(commit);
  }
  return out;
}

/**
 * The commit an app is counted from where somebody says it by hand: a commit, or a version. Many commits say one version, so a version
 * is counted from its first: what came later under it is listed too, and nothing is left out. Its commit, or why there is none.
 */
export function saidByHand(words) {
  if (!words || words.startsWith('-')) return { why: 'Say the version after --from, as --from 0.341.0' };
  if (!/^\d+\.\d+\.\d+$/.test(words)) return holds(words) ? { commit: git(['rev-parse', `${words}^{commit}`]).trim() } : { why: `${words} is no version, as 0.341.0 is, and no commit of this repository` };
  // The history as it was joined, a merge by what it brought: a branch's own numbers are not this history's.
  const begun = begunIn(git(['log', '--first-parent', '-m', '--reverse', '--format=commit:%H', '-p', '-U0', 'HEAD', '--', ':/package.json']), words);
  if (!begun.length) return { why: `No commit in this repository's history says ${words}: say the commit itself after --from` };
  if (begun.length > 1) return { why: `${words} was begun more than once, at ${begun.map((one) => one.slice(0, 7)).join(' and ')}: say which after --from` };
  return { commit: begun[0], first: true };
}

const FOLDER = join(import.meta.dirname, '../updates');

/** The kit's components: the names in docs/parts.json that begin with a capital. Read when a note is checked: a copy that only
 * looks an app through may have the scripts and no docs. */
const components = () => JSON.parse(readFileSync(join(root, 'docs/parts.json'), 'utf8')).map((one) => one.name).filter((name) => /^[A-Z]/.test(name));

/**
 * What a change is. `saved` is of what an app or its reader kept: no edit of code mends that. `looks` is purely for the eye, and an app
 * has it as it is; one that moves a control, the keyboard's place or what can be pressed is a `choice`.
 */
export const KINDS = ['renamed', 'moved', 'gone', 'going', 'means', 'saved', 'looks', 'choice'];
const FINDS = ['require', 'refuse', 'paths', 'itself', 'words', 'whole'];
const EDITS = ['property', 'attribute', 'path', 'words'];
const ENVELOPE = ['id', 'kind', 'says', 'decide', 'kept', 'after', 'withdrawn', 'typescript'];

/** A version as numbers, to be put in order. */
const numbers = (version) => version.split('.').map(Number);
export const byVersion = (a, b) => numbers(a).reduce((sum, one, at) => sum || one - numbers(b)[at], 0);

/** Which part these notes are of, and the oldest version they begin at: what changed before it is not known here. */
export const aboutUpdates = (folder = FOLDER) => JSON.parse(readFileSync(join(folder, 'about.json'), 'utf8'));

/** Every version's changes, the oldest first. */
export function readUpdates(folder = FOLDER) {
  return readdirSync(folder)
    .filter((name) => /^\d.*\.json$/.test(name))
    .map((name) => ({ file: name, ...JSON.parse(readFileSync(join(folder, name), 'utf8')) }))
    .sort((a, b) => byVersion(a.version, b.version));
}

/** What an app last brought to `from` has to hear of on its way to `to`, by the versions alone, the oldest first. */
export const updatesBetween = (updates, from, to) => updates.filter((one) => byVersion(one.version, from) > 0 && byVersion(one.version, to) <= 0);

/**
 * What an app at a commit has to hear of. Two commits can say one version and differ, so it goes by the commits: a change is behind an
 * app where the commit it came in with is, and one whose note came in with it where the app's commit holds that note. `reached` says
 * whether a commit is at or before another, and `noted` the ids of a note's file as a commit holds it.
 */
export const updatesFor = (updates, from, to, { reached, noted }) =>
  updates.flatMap(({ file, version, commit, changes }) => {
    const has = (at, id) => (commit ? reached(commit, at) : noted(file, at).includes(id));
    return changes
      .filter((one) => (from === null || one.kind === 'going' || !has(from, one.id)) && (to === null || has(to, one.id)))
      .map((one) => ({ version, ...one, over: one.withdrawn && (to === null || reached(one.withdrawn.commit, to)) ? one.withdrawn.says : undefined }))
      .filter((one) => one.kind !== 'going' || !one.over);
  });

/** Whether this understands a note: one it does not is never taken for one with no place in an app. */
export function understood(change) {
  if (!KINDS.includes(change.kind)) return `its kind is "${change.kind}"`;
  if (Object.keys(change).some((key) => !ENVELOPE.includes(key) && key !== 'version' && key !== 'over')) return `it says "${Object.keys(change).find((key) => !ENVELOPE.includes(key) && key !== 'version' && key !== 'over')}"`;
  const ways = Object.keys(change.typescript?.find ?? {}).filter((way) => way !== 'in' && way !== 'with');
  if (!ways.length) return 'it says no way to find its places';
  const other = ways.find((way) => !FINDS.includes(way));
  return other ? `its places are found by "${other}"` : null;
}

/** What is wrong with the form of these, each in a sentence. `folder` is where their kept lines are looked for. */
export function faultsOf(updates, versions, folder = FOLDER) {
  const faults = [];
  const main = holds('refs/heads/main') ? 'refs/heads/main' : 'refs/remotes/origin/main';
  const released = new Set();
  try {
    const log = git(['show', main + ':CHANGELOG.md']);
    for (const match of log.matchAll(/^## (\d+\.\d+\.\d+) /gm)) released.add(match[1]);
  } catch {
    faults.push('Cannot read the releases on main. Make main or origin/main and its history available.');
  }
  const seen = new Set();
  for (const { file, version, commit, changes } of updates) {
    const say = (what) => faults.push(`updates/${file}: ${what}`);
    const checkCommit = (hash, where) => {
      if (!/^[0-9a-f]{7,40}$/.test(hash)) return;
      try {
        git(['merge-base', '--is-ancestor', hash, main]);
      } catch {
        say(`${where} commit ${hash} must be in main. Check that main or origin/main and its history are available.`);
      }
    };
    if (file !== `${version}.json`) say(`it says it is of ${version}`);
    if (!versions.includes(version)) say('the changelog has no such version');
    if (commit !== undefined && !/^[0-9a-f]{7,40}$/.test(commit)) say('its commit is no commit');
    if (commit !== undefined) checkCommit(commit, 'the release');
    let known;
    if (commit === undefined && released.has(version)) {
      // A release can acquire its first note long after it shipped.
      known = new Set();
      try {
        const previous = JSON.parse(git(['show', main + ':updates/' + file]));
        for (const change of previous.changes) known.add(change.id);
      } catch {
        // Without a readable file no id can be confirmed.
      }
    }
    if (!Array.isArray(changes) || !changes.length) say('it says no change');
    for (const one of changes ?? []) {
      const at = one.id ?? '(no id)';
      if (known && !known.has(at)) say(`${at} is new for a version already on main. Set commit in this file to the commit that introduced the change.`);
      const { find = {}, edit = {}, keep } = one.typescript ?? {};
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(one.id ?? '')) say(`${at}: its id is small letters and dashes`);
      if (seen.has(one.id)) say(`${at}: that id is another's already`);
      seen.add(one.id);
      const not = understood(one);
      if (not) say(`${at}: ${not}, which is not understood here`);
      if (!/^.+[.!]$/.test(one.says ?? '')) say(`${at}: it says what changed in a sentence`);
      const edits = Object.keys(edit);
      if (edits.length > 1 || edits.some((way) => !EDITS.includes(way))) say(`${at}: its edit is one of ${EDITS.join(', ')}`);
      const eye = one.kind === 'looks' || one.kind === 'choice';
      if (keep ? !eye || edits.length : one.kind === 'choice' && !one.decide) say(`${at}: a choice says the line that keeps the old, or what else a person decides; a look may say the line, and no other does`);
      if (!eye && !edits.length && !one.decide) say(`${at}: it says neither an edit nor what is left to a person`);
      if (one.kind === 'going') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(one.after ?? '') || !Number.isFinite(Date.parse(one.after)) ||
            new Date(one.after).toISOString().slice(0, 10) !== one.after) say(`${at}: what is to go says the day it goes after`);
        if (!one.withdrawn && !not) {
          try {
            askedSource([{ version, ...one }], file => readFileSync(join(root, file), 'utf8'), releases(updates));
          } catch (error) {
            say(`${at}: ${error.message}. A removed target needs a later gone note naming it under itself`);
          }
        }
      }
      if (edit.words && Object.keys(edit.words).some((word) => !find.words?.includes(word))) say(`${at}: it changes a word it does not look for`);
      if (one.withdrawn && (!/^[0-9a-f]{7,40}$/.test(one.withdrawn.commit ?? '') || !/\.$/.test(one.withdrawn.says ?? ''))) say(`${at}: what was withdrawn says by which commit, and a sentence`);
      if (one.withdrawn) checkCommit(one.withdrawn.commit, at + ' withdrawal');
      const { whole } = find;
      if (whole !== undefined && whole !== true && !(typeof whole === 'string' && whole.trim())) say(`${at}: find.whole is true, or a sentence saying why every app meets it`);
      const named = whole === true ? components().filter((name) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(one.says ?? '')) : [];
      if (named.length) say(`${at}: it names ${named.join(' and ')} and is of the whole app: find it by the part, or say in find.whole why every app meets it`);
      if (!one.kept?.length && !find.whole) say(`${at}: it keeps no lines of an app from before it, so nothing shows that it finds its places`);
      for (const path of one.kept ?? []) if (!existsSync(join(folder, path))) say(`${at}: updates/${path} is not there`);
    }
  }
  return faults;
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where an option stands in a file's text: that of a type, else of a component whose options are written where it is; null where it is not. */
function optionAt(text, name, option) {
  const from = new RegExp(`(?:interface|function|type) ${escaped(name)}\\b`).exec(text);
  if (!from) return null;
  const end = text.indexOf('\n}', from.index);
  // A doc comment can say the option's name followed by '(' too. Keep offsets into the original text.
  const body = text.slice(from.index, end < 0 ? undefined : end).replace(/\/\*\*[\s\S]*?\*\//g, (doc) => ' '.repeat(doc.length));
  // Beyond what a component takes its options apart into, where a name may stand before its type.
  const types = Math.max(0, body.search(/\}: \{/));
  const found = new RegExp(`([\\s{;])${escaped(option)}(\\??)(?=\\s*[(:])`).exec(body.slice(types));
  return found && { at: from.index + types + found.index + 1, optional: found[2] === '?' };
}

export const targetOf = (target) => {
  const [, file, name, option] = /^([^#]+)#(\w+)(?:\.(\w+))?$/.exec(target) ?? [];
  if (!file) throw new Error(`${target} is no target: write src/core/stands.ts#SaysStands.stands`);
  return { file, name, option };
};

const releases = updates => updates.flatMap(({ version, changes }) =>
  (changes ?? []).filter(one => !one.withdrawn).map(one => ({ version, ...one })));

// A removal can be older than the app's pin. Consult all releases up to the destination.
export function stillAsked(change, read, history) {
  const find = change.typescript.find;
  const live = { ...find };
  for (const way of ['require', 'refuse']) {
    if (!find[way]) continue;
    live[way] = find[way].filter(target => {
      try {
        askedSource([{ id: change.id, typescript: { find: { [way]: [target] } } }], read);
        return true;
      } catch (error) {
        const { name, option } = targetOf(target);
        if ((error.code === 'ENOENT' || error.message.endsWith(' is not there')) &&
            history.some(one => one.kind === 'gone' && !one.over && (!one.withdrawn || 'over' in one) && byVersion(one.version, change.version) > 0 &&
              one.typescript?.find?.itself?.includes(option ?? name))) return false;
        throw error;
      }
    });
  }
  return live;
}

/**
 * The source made to ask for these changes: each file changed, by its path, with its text. `read` gives a file's text. It throws with a
 * sentence where a target is not there any more, so that a note does not rot.
 */
export function askedSource(changes, read, history = changes) {
  const texts = new Map();
  const textOf = (file) => texts.get(file) ?? read(file);
  for (const change of changes) {
    const { id } = change;
    const find = change.kind === 'going' ? stillAsked(change, read, history) : change.typescript.find;
    for (const target of find.require ?? []) {
      const { file, name, option } = targetOf(target);
      const text = textOf(file);
      const found = option && optionAt(text, name, option);
      if (!found) throw new Error(`${id}: ${target} is not there`);
      // Asked for already, by another change or by the kit itself.
      if (found.optional) texts.set(file, text.slice(0, found.at + option.length) + text.slice(found.at + option.length + 1));
    }
    for (const target of find.refuse ?? []) {
      const { file, name, option } = targetOf(target);
      const text = textOf(file);
      if (option) {
        const found = optionAt(text, name, option);
        if (!found) throw new Error(`${id}: ${target} is not there`);
        texts.set(file, `${text.slice(0, found.at)}asked_${text.slice(found.at)}`);
      } else {
        if (!new RegExp(`export function ${escaped(name)}\\b`).test(text)) throw new Error(`${id}: ${target} is not there`);
        texts.set(file, text.replace(new RegExp(`export function ${escaped(name)}\\b`), `export function asked_${name}`));
        // Not given by the index either, where an app takes it.
        const index = 'src/preact/index.ts';
        texts.set(index, textOf(index).replace(new RegExp(`(\\{[^}]*?)\\b${escaped(name)}\\b,? ?([^}]*\\} from)`), '$1$2'));
      }
    }
    for (const { name, to } of find.paths ?? []) if (!new RegExp(`export (?:async )?(?:function|const|interface|type) ${escaped(name)}\\b`).test(textOf(to))) throw new Error(`${id}: ${name} is not in ${to}`);
  }
  return texts;
}

/** What one change is asked of the compiler by itself, each in a compile of its own: two at once give one complaint for both. */
export const asksOf = ({ find }) => [...(find.require ?? []).map((one) => ({ require: [one] })), ...(find.refuse ?? []).map((one) => ({ refuse: [one] }))];

/** The line a note has an app add or say, as it is written. */
export const lineOf = ({ edit = {}, keep }) => edit.property ?? edit.attribute ?? keep?.property ?? keep?.attribute ?? keep?.call ?? null;

/** What an app on `from` has to hear of, for a person to read: what asks something first, then what only looks otherwise. */
export function saidFor(updates, from, to = '9999.0.0') {
  const way = updatesBetween(updates, from, to).flatMap(({ version, changes }) => changes.map((one) => ({ version, ...one })));
  const placed = ({ typescript: { find } }) => [...(find.require ?? []), ...(find.refuse ?? [])].map((one) => one.split('#')[1]).concat((find.paths ?? []).map((one) => `${one.name}, imported from ${one.from}: import it from ${one.to}`), find.itself ?? [], (find.words ?? []).slice(0, 6), find.whole ? ['the app as a whole'] : []).join(find.paths ? '; ' : ', ');
  const line = (one) => {
    const said = lineOf(one.typescript);
    return [`${one.version}  ${one.says}`, `    Look at: ${placed(one)}`, ...(said ? [`    ${one.typescript.keep ? 'To keep it as it was' : 'Add'}: ${said}`] : []), ...(one.decide ? [`    ${one.decide}`] : []), ...(one.withdrawn ? [`    Withdrawn: ${one.withdrawn.says}`] : [])].join('\n');
  };
  const of = (...kinds) => way.filter((one) => kinds.includes(one.kind));
  const [choices, looks] = [of('choice'), of('looks')];
  const asks = way.filter((one) => !choices.includes(one) && !looks.includes(one));
  return [`${asks.length} changes to look for in an app that was last on ${from}:`, ...asks.map(line), '', `${choices.length} for a person to choose, the new or the old:`, ...choices.map(line), '', `${looks.length} that are for the eye alone, which the app has as it is:`, ...looks.map(line)].join('\n');
}

// node scripts/updates.mjs <the version an app is on> [<to>]
if (process.argv[1] === import.meta.filename) {
  const [from, to] = process.argv.slice(2);
  if (!/^\d+\.\d+\.\d+$/.test(from ?? '')) {
    console.error('Say which version the app is on: node scripts/updates.mjs 0.252.0');
    process.exit(2);
  }
  const { oldest } = aboutUpdates();
  if (byVersion(from, oldest.version) < 0) console.log(`These begin at ${oldest.version}. What changed before it is in CHANGELOG.md alone.\n`);
  console.log(saidFor(readUpdates(), from, to));
}
