// Only the parser's ranges in the original app can become edits. The gate also tries
// property and attribute suggestions in memory, but those never come through here.
import { randomUUID } from 'node:crypto';
import { chmodSync, lstatSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

export function replacement(text, change, place, syntax, at) {
  const { edit, find, keep } = change.typescript;
  if (!edit || keep || !['moved', 'renamed'].includes(change.kind) || Object.keys(edit).length !== 1) return null;
  if (edit.words && place.word) {
    const end = at + place.word.length;
    const after = edit.words[place.word];
    if (typeof after === 'string' && syntax?.strings.some((one) => one.start <= at && end <= one.end))
      return { start: at, end, before: place.word, after };
  }
  if (edit.path && place.name) {
    const spec = syntax?.imports.find((one) => one.at === at && one.name === place.name);
    if (!spec) return null;
    const path = text.slice(spec.start, spec.end);
    for (const move of find.paths) {
      const before = move.from.replace(/^src\//, '');
      if (move.name === place.name && path.endsWith('/' + before))
        return { start: spec.end - before.length, end: spec.end, before, after: move.to.replace(/^src\//, '') };
    }
  }
  return null;
}

export function ownFolder(app) {
  if (realpathSync(app) !== app || app.split(sep).includes('node_modules'))
    throw new Error('Choose the app itself, outside node_modules and without symbolic links.');
}

// Stage both versions beside each destination. No destination changes until every
// file still matches the snapshot. Keep a recovery copy if restoration itself fails.
export function replaceFiles(app, files, next, { rename = renameSync, unlink = unlinkSync, snapshot = new Map() } = {}) {
  const warnings = [];
  const staged = [];
  const done = [];
  const temporary = new Set();
  const check = (name) => {
    const path = resolve(app, name);
    const original = snapshot.get(name);
    if (!files.has(name) || !path.startsWith(app + sep) || name.split(sep).includes('node_modules') ||
        (next.has(name) && (name === 'checked-with.toml' || original?.why || realpathSync(path) !== path || !lstatSync(path).isFile())))
      throw new Error(`Cannot safely replace ${name}. Check its path and run again.`);
    if (!readFileSync(path).equals(original?.bytes ?? Buffer.from(files.get(name))))
      throw new Error(`${name} changed. Look again before writing.`);
    return path;
  };
  try {
    for (const [name, text] of next) {
      const path = check(name);
      const mode = lstatSync(path).mode & 0o7777;
      const stage = (contents) => {
        const tmp = path + '.' + randomUUID();
        writeFileSync(tmp, contents, { flag: 'wx', mode: 0o600 });
        temporary.add(tmp);
        chmodSync(tmp, mode);
        return tmp;
      };
      staged.push({ name, path, fresh: stage(text), backup: stage(files.get(name)) });
    }
    for (const name of files.keys()) check(name);
    for (const item of staged) {
      check(item.name);
      rename(item.fresh, item.path);
      temporary.delete(item.fresh);
      done.push(item);
    }
  } catch (error) {
    if (!done.length) throw error;
    const failed = [];
    for (const { backup, path } of done.reverse()) {
      temporary.delete(backup);
      try { renameSync(backup, path); }
      catch { failed.push(`Restore ${path} from ${backup}.`); }
    }
    throw new Error(`${error.message}. ${failed.join(' ') || 'Earlier files were restored.'}`);
  } finally {
    for (const tmp of temporary) {
      try { unlink(tmp); }
      catch (error) { warnings.push(`Could not remove temporary file ${tmp} (${error.message}). Remove it by hand.`); }
    }
  }
  return warnings;
}
