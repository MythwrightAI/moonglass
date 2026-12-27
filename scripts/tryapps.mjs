// Type one app at a time. Only look knows how to read a pin and attribute a compiler fault.
import { randomUUID } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep, isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import { leftOf, look, workLeft } from './update.mjs';

const newest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const today = new Date().toISOString().slice(0, 10);
function inside(folder, file) {
  const path = relative(folder, file);
  return !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep);
}

async function check(folder, current) {
  const result = { folder, newest, from: null, faults: [], left: null, going: [], unsettled: [], status: 2 };
  try {
    const said = await look(folder, { today });
    result.from = said.from;
    result.unsettled = said.unsettled;
    if (said.from) {
      result.faults = said.newFaults;
      const left = leftOf(said, { keepMarks: true });
      result.left = left.length;
      if (!json) {
        const { remaining, decisions } = workLeft(said);
        result.summary = remaining + '. ' + decisions;
      }
      result.going = said.changes.filter(one => one.kind === 'going');
      if (current) {
        const app = resolve(folder);
        const notes = new Map(said.changes.map(one => [one.id, one]));
        for (const fault of result.faults) current.push({ app, ...fault });
        for (const { id, mark, file, line } of left)
          current.push({ app, type: 'left', id, mark, file, line, version: notes.get(id).version });
        for (const { id, version, after, overdue, places } of result.going) {
          if (!overdue) for (const { mark, file, line } of places)
            current.push({ app, type: 'going', id, mark, file, line, version, after });
        }
      }
      result.status = said.unsettled.length ? 2 : result.left ? 1 : 0;
    }
  } catch (error) {
    result.unsettled.push(error.code ? `Cannot read ${error.path ?? folder} (${error.code}). Check the path and read permissions.` : error.message);
  }
  return result;
}

function homeOf(folder) {
  try { return realpathSync(folder); } catch { return resolve(folder); }
}

function history(path, folders) {
  let file;
  try {
    file = join(realpathSync(dirname(resolve(path))), basename(path));
  } catch {
    throw new Error(`Cannot open the folder for ${path}. Create it or choose an existing folder.`);
  }
  if (folders.some(folder => inside(homeOf(folder), file) || inside(resolve(folder), resolve(path))))
    throw new Error(`Choose a --last file outside every app. ${path} is inside an app.`);
  let data;
  try {
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info) return { file, first: true, before: [] };
    if (!info.isFile()) throw new Error();
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Cannot read ${path}. Restore a complete report or choose a new --last file.`);
  }
  if (data?.form !== 1) throw new Error(`Unsupported history form in ${path}. Restore a form 1 report or choose a new --last file.`);
  const valid = one => typeof one?.app === 'string' && (one.type === undefined
    ? typeof one.text === 'string' && typeof one.code === 'string' && typeof one.file === 'string'
    : ['going', 'left'].includes(one.type) && typeof one.mark === 'string' && typeof one.version === 'string');
  if (!Array.isArray(data.items) || !data.items.every(valid))
    throw new Error(`Invalid report in ${path}. Restore a complete report or choose a new --last file.`);
  return { file, first: false, before: data.items };
}

function save(file, items) {
  const temp = file + '.' + randomUUID();
  try {
    writeFileSync(temp, JSON.stringify({ form: 1, items }) + '\n', { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
  } catch (error) {
    if (error.code !== 'EEXIST' && lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp);
    throw new Error(`Cannot save ${file}. Check folder permissions and free space or choose another --last file.`);
  }
}

// Match occurrences, including two identical complaints in the same file. Ignore line and column.
function compare(apps, current, { before, file, first }) {
  const seen = new Set(apps.filter(app => app.from).map(app => resolve(app.folder)));
  const key = item => JSON.stringify(item.type ? [item.app, item.type, item.mark] : [item.app, item.file, item.code, item.text]);
  const pending = Map.groupBy(before.filter(one => seen.has(one.app)), key);
  const fresh = current.filter(one => !pending.get(key(one))?.pop());
  save(file, [...before.filter(one => !seen.has(one.app)), ...current]);
  return { first, new: fresh, gone: [...pending.values()].flat(), standing: current.length - fresh.length };
}

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function detail(item) {
  const where = item.file ? `${item.file}:${item.line}` : 'whole app';
  if (item.type) return `${where}  ${item.version}  ${item.id}  ${item.type === 'going' ? 'going after ' + item.after : 'left'}`;
  return `${where}  ${item.version ?? 'no note explains it'}  ${item.code} ${item.text}`;
}

function report(run) {
  const names = new Map(run.apps.map(app => [resolve(app.folder), app.folder]));
  if (run.new) {
    if (run.first) console.log('No previous report. Everything is new.');
    console.log(`Since last run: ${run.new.length} new, ${run.gone.length} gone, ${run.standing} standing.`);
    for (const kind of ['new', 'gone']) for (const item of run[kind])
      console.log(`  ${kind}  ${names.get(item.app)}  ${detail(item)}`);
  }
  for (const app of run.apps) {
    const going = app.going.filter(one => !one.overdue).map(one => `${one.id} after ${one.after} (${one.places.length})`).join(', ');
    const summary = [app.folder, `newest ${app.newest}`];
    if (app.from) {
      summary.push(`${count(app.faults.length, 'fault')} since ${app.from.version}`);
      if (run.new) {
        const fresh = run.new.filter(one => !one.type && one.app === resolve(app.folder)).length;
        summary.push(count(app.faults.length - fresh, 'standing fault'));
      }
      summary.push(app.summary, 'going: ' + (going || 'none'));
    } else summary.push('version and work unknown');
    summary.push(`${app.unsettled.length} unsettled`);
    console.log(summary.join('  '));
    if (!run.new) for (const fault of app.faults) console.log('  ' + detail(fault));
    for (const why of app.unsettled) if (!why.startsWith('The compiler says something no note explains')) console.log('  ' + why);
  }
}

const json = process.argv.includes('--json');
try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' }, last: { type: 'string' } } });
  if (!positionals.length) throw new Error('Name at least one app. Run node scripts/tryapps.mjs <folder>... [--json] [--last <file>]');
  const scratch = realpathSync(tmpdir());
  if (positionals.some(folder => inside(homeOf(folder), scratch))) throw new Error('The temporary directory is inside an app.');
  const run = { apps: [] };
  const last = values.last === undefined ? null : history(values.last, positionals);
  const current = last ? [] : null;
  for (const folder of positionals) run.apps.push(await check(folder, current));
  if (last) Object.assign(run, compare(run.apps, current, last));
  if (json) console.log(JSON.stringify(run, null, 2));
  else report(run);
  process.exitCode = Math.max(...run.apps.map(app => app.status));
} catch (error) {
  const message = error.code?.startsWith('ERR_PARSE_ARGS') ? `${error.message}. Use --json or --last <file>.` : error.message;
  if (json) console.log(JSON.stringify({ error: message }));
  else console.error(message);
  process.exitCode = 2;
}
