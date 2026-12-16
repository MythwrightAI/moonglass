// The list of every part, written from the code (moonglass-158, decision 0180): `docs/parts.json`, for an agent or an app
// to search (`findParts` in `src/core/parts.ts`). A part is a component an entry exports. Its name, what it is for, what it
// is given and what it gives back come from its declaration and the words over it, as the compiler writes them; the few
// lines that use it from `docs/parts.md`, the lines at the head of its file, or the demo's own code; its picture is taken from
// the demo (`scripts/partpictures.mjs`). Nothing is written by hand but those, where they stand.
//
//   node scripts/parts.mjs            writes docs/parts.json
//   node scripts/parts.mjs --check    fails where it is not what the code says, or a part says too little (./check runs it)
//   node scripts/parts.mjs --find "rows on a calendar"

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findParts } from '../src/core/parts.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LIST = 'docs/parts.json';
const ENTRIES = ['src/preact/index.ts'];
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

/** The compiler's declarations of `src`, in a folder of their own that is taken away after. */
function declared(work) {
  const out = mkdtempSync(join(tmpdir(), 'moonglass-parts-'));
  try {
    const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, '..', 'mythwright-app', 'ui', 'node_modules');
    spawnSync(join(modules, '.bin', 'tsc'), ['-p', '.', '--noEmit', 'false', '--declaration', '--emitDeclarationOnly', '--outDir', out], { cwd: ROOT });
    if (!existsSync(join(out, 'src', 'preact', 'index.d.ts'))) throw new Error(`The compiler wrote no declarations: is it under ${modules}? MOONGLASS_NODE_MODULES names another folder.`);
    return work(join(out, 'src'));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** Where what opens at `from` is closed, words in quotes and comments passed over. */
function closing(text, from) {
  const pairs = { '{': '}', '(': ')', '[': ']' };
  const open = [];
  for (let i = from; i < text.length; i += 1) {
    const one = text[i];
    if (text.startsWith('/*', i)) i = text.indexOf('*/', i) + 1;
    else if (one === "'" || one === '"' || one === '`') i = text.indexOf(one, i + 1);
    else if (pairs[one]) open.push(pairs[one]);
    else if (one === open.at(-1)) {
      open.pop();
      if (!open.length) return i;
    }
  }
  return text.length;
}

/** A comment's words on one line, with where they were decided left out, which tells a searcher nothing. */
const words = (comment) =>
  comment
    .trim()
    .replace(/^\/\*\*|\*\/$/g, '')
    .replace(/^\s*\* ?/gm, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?\((?:[^()]*\b(?:gaps? \d+|decisions? \d{4}|moonglass-\d+|\d{4}))\)/g, '')
    .trim();

/** The members of a body of braces, each with what is said over it. */
function members(body) {
  const out = [];
  let at = 0;
  let says = '';
  while (at < body.length) {
    if (/\s/.test(body[at])) at += 1;
    else if (body.startsWith('/**', at)) {
      const end = body.indexOf('*/', at) + 2;
      says = words(body.slice(at, end));
      at = end;
    } else {
      let end = at;
      while (end < body.length && body[end] !== ';') end = '{(['.includes(body[end]) ? closing(body, end) + 1 : end + 1;
      const found = /^(?:readonly )?([\w$]+|'[^']+')(\?)?(\(|:)([\s\S]*)$/.exec(body.slice(at, end).trim());
      if (found) {
        const type = (found[3] === '(' ? `(${found[4]}` : found[4]).replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/import\("[^"]+"\)\./g, '').trim();
        out.push({ name: found[1].replace(/'/g, ''), type, ...(found[2] ? {} : { needed: true }), ...(says ? { says } : {}) });
      }
      says = '';
      at = end + 1;
    }
  }
  return out;
}

/** Every interface and type of the declarations, by its name: what a part's options are read through. */
function shapes(folder) {
  const all = new Map();
  const walk = (at) => {
    for (const one of readdirSync(at, { withFileTypes: true })) {
      if (one.isDirectory()) walk(join(at, one.name));
      else if (one.name.endsWith('.d.ts')) {
        const text = readFileSync(join(at, one.name), 'utf8');
        for (const found of text.matchAll(/^(?:export )?(?:declare )?(?:interface|type) (\w+)/gm)) if (!all.has(found[1])) all.set(found[1], text.slice(found.index));
      }
    }
  };
  walk(folder);
  return all;
}

/** What a type of options has, through what it is made of: an interface and what it extends, `Omit`, `Pick`, `Partial`, `&`. */
function optionsOf(type, known, seen = new Set()) {
  const said = type.trim();
  if (!said) return [];
  const merged = (lists) => [...new Map(lists.flat().map((one) => [one.name, one])).values()];
  const pieces = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < said.length; i += 1) {
    if ('{(['.includes(said[i])) i = closing(said, i);
    else if (said[i] === '<') depth += 1;
    else if (said[i] === '>' && said[i - 1] !== '=') depth -= 1;
    else if (said[i] === '&' && depth === 0) (pieces.push(said.slice(from, i)), (from = i + 1));
  }
  if (pieces.length) return merged([...pieces, said.slice(from)].map((one) => optionsOf(one, known, seen)));
  if (said.startsWith('{')) return members(said.slice(1, closing(said, 0)));
  const made = /^(Omit|Pick|Partial|Readonly)<([\s\S]*)>$/.exec(said);
  if (made) {
    const comma = made[1] === 'Omit' || made[1] === 'Pick' ? made[2].lastIndexOf(', ') : -1;
    const of = optionsOf(comma < 0 ? made[2] : made[2].slice(0, comma), known, seen);
    if (comma < 0) return made[1] === 'Partial' ? of.map(({ needed: _needed, ...one }) => one) : of;
    const names = [...made[2].slice(comma).matchAll(/'([^']+)'/g)].map((one) => one[1]);
    return of.filter((one) => names.includes(one.name) === (made[1] === 'Pick'));
  }
  const name = /^\w+/.exec(said)?.[0];
  const text = name && known.get(name);
  if (!text || seen.has(name)) return [];
  const within = new Set([...seen, name]);
  const face = /^(?:export )?(?:declare )?interface \w+(?:<[^{]*?>)?(?: extends ([^{]+))? \{/.exec(text);
  if (face) {
    const open = face[0].length - 1;
    const parents = (face[1] ?? '').split(/,(?![^<]*>)/).filter((one) => one.trim());
    return merged([...parents.map((one) => optionsOf(one, known, within)), members(text.slice(open + 1, closing(text, open)))]);
  }
  const alias = /^(?:export )?(?:declare )?type \w+(?:<[^=]*?>)? = /.exec(text);
  if (!alias) return [];
  let end = alias[0].length;
  while (end < text.length && text[end] !== ';') end = '{(['.includes(text[end]) ? closing(text, end) + 1 : end + 1;
  return optionsOf(text.slice(alias[0].length, end), known, within);
}

/** The sections of `docs/parts.md`: their headings, the code in each, and the pictures each names. */
function sections() {
  return read('docs/parts.md')
    .split(/^## /m)
    .slice(1)
    .map((one) => ({
      heading: one.slice(0, one.indexOf('\n')).trim(),
      code: [...one.matchAll(/^```\w*\n([\s\S]*?)^```/gm)].map((found) => found[1]).join('\n'),
      pictures: [...one.matchAll(/`([a-z0-9-]+)`/g)].map((found) => `docs/shots/${found[1]}.png`).filter((path) => existsSync(join(ROOT, path))),
    }));
}

/** The element `<Name …>` in some code, whole, with the lines' shared room at the left taken away; null where there is none. */
function used(code, name) {
  const at = code.search(new RegExp(`<${name}(?=[\\s/>])`));
  if (at < 0) return null;
  let end = at + 1;
  for (; end < code.length && code[end] !== '>'; end += 1) if ('{(['.includes(code[end])) end = closing(code, end);
  if (code[end - 1] !== '/') {
    const close = code.indexOf(`</${name}>`, end);
    if (close < 0) return null;
    end = close + name.length + 2;
  }
  const lines = code.slice(at, end + 1).split('\n');
  const room = Math.min(...lines.slice(1).filter((one) => one.trim()).map((one) => /^ */.exec(one)[0].length), 40);
  return lines.map((one, i) => (i ? `  ${one.slice(room)}` : one).trimEnd()).join('\n');
}

/** The apps here and the kit itself, as code that is compiled and so is true: where a part is used as a reader would. */
function apps() {
  const found = [];
  for (const root of ['starter', 'demo', 'src/templates', 'examples', 'src/preact']) {
    const walk = (at) => {
      for (const one of readdirSync(join(ROOT, at), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        if (one.isDirectory()) walk(join(at, one.name));
        else if (one.name.endsWith('.tsx')) found.push({ own: root === 'src/preact', code: read(join(at, one.name)).replace(/^\s*\/\/.*$/gm, '') });
      }
    };
    walk(root);
  }
  return found;
}

/** The uses of a part in the apps here, then in the kit's own parts, the shortest first. */
function inApps(code, name) {
  const uses = (own) => code.filter((one) => one.own === own).map((one) => used(one.code, name)).filter(Boolean).sort((a, b) => a.length - b.length);
  return [...uses(false), ...uses(true)];
}

/** What an entry exports, each with the file it comes from. */
function exported(entry, folder) {
  const at = join(folder, relative('src', entry).replace(/\.ts$/, '.d.ts'));
  return [...readFileSync(at, 'utf8').matchAll(/^export \{([^}]*)\} from '([^']+)'/gm)].flatMap(([, names, from]) =>
    names
      .split(',')
      .map((one) => one.trim().split(' as ').at(-1))
      .filter(Boolean)
      .map((name) => ({ name, file: relative(folder, resolve(dirname(at), from)) })),
  );
}

/** Every part, and what is missing of any, a sentence each. */
function parts() {
  return declared((folder) => {
    const known = shapes(folder);
    const written = sections();
    const code = apps();
    const [list, missing] = [[], []];
    for (const { name, file } of ENTRIES.flatMap((entry) => exported(entry, folder))) {
      const text = readFileSync(join(folder, file.replace(/\.tsx?$/, '.d.ts')), 'utf8');
      const found = new RegExp(`(/\\*\\*(?:(?!\\*/)[\\s\\S])*\\*/\\n)?export declare function ${name}(?:<[^(]*>)?\\(`).exec(text);
      if (!found || !/^[A-Z]/.test(name)) continue;
      const comment = found[1] ?? '';
      // What is said over it, and then its tags, each to the next or the end.
      const [whole, ...tags] = words(comment).split(/ ?@(?=(?:panel|helper|also|not)\b)/);
      const tag = (of) => tags.find((one) => one === of || one.startsWith(`${of} `))?.slice(of.length + 1);
      const [panel, helper] = [tag('panel') !== undefined, tag('helper') !== undefined];
      // Its first sentence is what it is for; the rest is kept beside it.
      const says = /^.+?[.!?](?= [A-Z`]|$)/.exec(whole)?.[0] ?? whole;
      const more = whole.slice(says.length).trim();
      const open = found.index + found[0].length - 1;
      const given = text.slice(open + 1, closing(text, open));
      const type = given.startsWith('{') ? given.slice(closing(given, 0) + 1).replace(/^\s*:\s*/, '') : given.replace(/^\w+\??:\s*/, '');
      const options = optionsOf(type, known).filter((one) => one.name !== 'class');
      const back = (one) => /^on[A-Z]/.test(one.name) && one.type.includes('=>');
      // The section written of it: where its use stands at a line's beginning, not inside another part's.
      const section = written.find((one) => new RegExp(`^<${name}(?=[\\s/>])`, 'm').test(one.code)) ?? null;
      const aside = section ?? written.find((one) => used(one.code, name));
      const head = /^(?:\/\/.*\n)+/.exec(read(`src/${file}`))?.[0].replace(/^\/\/ ?/gm, '') ?? '';
      // The first that is whole: nothing of it left out by dots, and everything it needs given.
      const uses = [aside && used(aside.code, name), used(head, name), ...inApps(code, name)].filter(Boolean);
      const needs = options.filter((one) => one.needed && one.name !== 'children').map((one) => one.name);
      const use = uses.find((one) => !one.includes('…') && (one.includes('{...') || needs.every((need) => new RegExp(`[\\s{]${need}(?=[=\\s/>])`).test(one)))) ?? uses[0];
      // Its own picture, taken by `scripts/partpictures.mjs`; else the one its section names.
      const taken = `docs/shots/parts/${name}.png`;
      const own = existsSync(join(ROOT, taken)) ? taken : section?.pictures.find((path) => path.includes(name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase())) ?? section?.pictures[0];
      if (!says) missing.push(`${name} (src/${file}) says nothing of what it is for: write a line over its function.`);
      if (!use) missing.push(`${name} (src/${file}) is used nowhere an agent can read: write <${name} …/> at the head of its file, in docs/parts.md, or in the demo.`);
      if (!own && !helper) missing.push(`${name} (src/${file}) has no picture: draw it somewhere in the demo, serve it, and run node scripts/partpictures.mjs.`);
      list.push({ name, for: says, ...(tag('also') ? { also: tag('also') } : {}), ...(tag('not') ? { not: tag('not') } : {}), ...(more ? { more } : {}), ...(panel ? { panel } : {}), ...(helper ? { helper } : {}), ...(section ? { under: section.heading } : {}), file: `src/${file}`, given: options.filter((one) => !back(one)), gives: options.filter(back), use: use ?? '', ...(own ? { picture: own } : {}) });
    }
    // What an app calls and no component draws: a function or a thing the app has, said to be a part by `@part` over it,
    // with the few lines that use it after `@use`.
    const walk = (at) => readdirSync(at, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? walk(join(at, one.name)) : one.name.endsWith('.d.ts') ? [join(at, one.name)] : []));
    for (const at of walk(folder).sort()) {
      const text = readFileSync(at, 'utf8');
      for (const [, comment, kind, name] of text.matchAll(/(\/\*\*(?:(?!\*\/)[\s\S])*\*\/)\nexport declare (function|class) (\w+)/g)) {
        if (!/^ *\*? *@part\b/m.test(comment)) continue;
        const lines = comment.replace(/^\/\*\*|\*\/$/g, '').split('\n').map((one) => one.replace(/^ *\* ?/, ''));
        const from = lines.findIndex((one) => one.startsWith('@use '));
        const use = from < 0 ? '' : lines.slice(from).join('\n').slice(5).trimEnd();
        const [whole, ...tags] = words(lines.slice(0, from < 0 ? lines.length : from).join('\n')).split(/ ?@(?=(?:part|also|not)\b)/);
        const tag = (of) => tags.find((one) => one === of || one.startsWith(`${of} `))?.slice(of.length + 1);
        const says = /^.+?[.!?](?= [A-Z`]|$)/.exec(whole)?.[0] ?? whole;
        const more = whole.slice(says.length).trim();
        const file = join('src', relative(folder, at)).replace(/\.d\.ts$/, '');
        if (!says) missing.push(`${name} (${file}) says nothing of what it is for: write a line over it.`);
        if (!use) missing.push(`${name} (${file}) says no lines that use it: write them after @use, last over it.`);
        list.push({ name, for: says, ...(tag('also') ? { also: tag('also') } : {}), ...(tag('not') ? { not: tag('not') } : {}), ...(more ? { more } : {}), code: kind, file: [`${file}.ts`, `${file}.tsx`].find((one) => existsSync(join(ROOT, one))), given: [], gives: [], use });
      }
    }
    return { list: list.sort((a, b) => (a.name < b.name ? -1 : 1)), missing };
  });
}

const asked = process.argv.indexOf('--find');
if (asked > 0) {
  const said = process.argv.slice(asked + 1).join(' ');
  const found = findParts(JSON.parse(read(LIST)), said);
  const show = ({ part, lacks }) => console.log(`${part.name}${part.panel ? ' (a whole panel)' : part.code ? ' (no component: the app calls it)' : ''}: ${part.for}${part.not ? ` Not: ${part.not}` : ''}${lacks.length ? ` [says nothing of: ${lacks.join(', ')}]` : ''}\n${part.use}\nfrom ${part.file}\n${part.picture ? `${part.picture}\n` : ''}`);
  const [does, near] = [found.filter((one) => one.does), found.filter((one) => !one.does)];
  does.forEach(show);
  if (!does.length) console.log(near.length ? 'No part is known to do this whole. The nearest, to be read before they are used:\n' : `No part does this, nor any near it: ${said}`);
  else if (near.length) console.log('Near it:\n');
  near.forEach(show);
} else {
  const { list, missing } = parts();
  const text = `[\n${list.map((one) => JSON.stringify(one)).join(',\n')}\n]\n`;
  const stale = !existsSync(join(ROOT, LIST)) || read(LIST) !== text;
  for (const one of missing) console.error(one);
  if (process.argv.includes('--check')) {
    if (stale) console.error(`${LIST} is not what the code says: write it again with node scripts/parts.mjs.`);
    if (stale || missing.length) process.exit(1);
  } else writeFileSync(join(ROOT, LIST), text);
  console.log(`${list.length} parts, ${list.filter((one) => one.panel).length} ready as a panel, ${list.filter((one) => one.picture).length} with a picture`);
}
