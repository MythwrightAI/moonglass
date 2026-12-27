// What each version asks of an app, as a program reads it (moonglass-250): the notes keep to their form, each still points at what is in
// the source as it stands, an app hears of what its commit has not, and a line is right only where the app's own lines show it. Every note
// on the lines kept for it is run by `node scripts/update.mjs --kept`, a gate of its own.

import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMOJI_SET } from '../src/core/emoji.ts';
import { listShows } from '../src/core/stands.ts';
import type { Stands } from '../src/core/stands.ts';
import { Tokens } from '../src/core/tokens.ts';

interface Change {
  id: string;
  kind: string;
  says: string;
  decide?: string;
  kept?: string[];
  withdrawn?: { commit: string; says: string };
  after?: string;
  typescript?: { find?: Record<string, unknown>; edit?: Record<string, unknown>; keep?: { attribute?: string; call?: string } };
}
interface Update {
  file: string;
  version: string;
  commit?: string;
  changes: Change[];
}
interface Place {
  file?: string;
  line: number;
  col: number;
  word?: string;
  name?: string;
}
type Heard = Change & { version: string; over?: string };
const root = join(import.meta.dirname, '..');
const script = async (name: string): Promise<unknown> => import(new URL(`../scripts/${name}`, import.meta.url).href);
const kit = (await script('updates.mjs')) as {
  readUpdates: () => Update[];
  updatesBetween: (updates: Update[], from: string, to: string) => Update[];
  updatesFor: (updates: Update[], from: string, to: string | null, git: { reached: (commit: string, at: string) => boolean; noted: (file: string, at: string) => string[] }) => Heard[];
  faultsOf: (updates: unknown[], versions: string[]) => string[];
  understood: (change: Partial<Change>) => string | null;
  askedSource: (changes: Change[], read: (file: string) => string, history?: Change[]) => Map<string, string>;
  saidFor: (updates: Update[], from: string, to?: string) => string;
};
const command = (await script('update.mjs')) as {
  readRecord: (text: string) => { moonglass?: string; commit?: string; at?: string; settled: Record<string, string> };
  notInHand: (text: string, place: Place) => string | null;
  withLine: (text: string, change: Change, place: Place) => string | null;
  leftOf: (said: { changes: unknown[] }) => { id: string; mark: string }[];
};
const alarms = (await script('options.mjs')) as {
  optionsOf: (source: Map<string, string>) => Promise<Had>;
  defaultsOf: (source: Map<string, string>) => Map<string, string>;
  asked: (before: Had, now: Had) => string[];
  faultsOfAnswers: (answers: Record<string, string>, wanted: string[], ids: string[]) => string[];
};
const old = (await script('oldapp.mjs')) as {
  processFault: (name: string, result: { status: number | null; error?: Error; stderr?: string; stdout?: string }, known?: number) => string | null;
  faultsOfOld: (fails: string[], said: Record<string, string>, ids: string[], unsteady?: Record<string, string>) => string[];
};
interface Had {
  options: Set<string>;
  takes: Map<string, string[]>;
  defaults: Map<string, string>;
  names: Set<string>;
}
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const versions = [...read('CHANGELOG.md').matchAll(/^## (\d+\.\d+\.\d+) /gm)].map((one) => one[1]!);
const updates = kit.readUpdates();
const changes = updates.flatMap(({ version, changes }) => changes.map(one => ({ version, ...one })));
const active = changes.filter(one => one.kind !== 'going' || !one.withdrawn);
const noteOf = (id: string) => changes.find((one) => one.id === id)!;

test('every note keeps to its form, is of a version the changelog has, and keeps lines of an app from before it', () => {
  assert.ok(changes.length >= 37, String(changes.length));
  assert.deepEqual(kit.faultsOf(updates, versions), []);
});

test('each note still points at what is in the source, so that an old one is as good as a new one', () => {
  for (const one of active) assert.doesNotThrow(() => kit.askedSource([one], read, active), one.id);
});

test('the source is made to ask for a change, and nothing else in it is changed', () => {
  const asked = (id: string) => kit.askedSource([noteOf(id)], read);
  assert.match(asked('a-source-says-it-was-read').get('src/core/stands.ts')!, /\n {2}stands\(\): Stands \| undefined;/);
  assert.match(asked('a-source-says-it-was-read').get('src/core/paged.ts')!, /\n {2}stands: TableSource/);
  assert.match(asked('rows-have-a-key').get('src/preact/views.tsx')!, /\n {2}rowKey: RowKey;/);
  // The comment above WearLooks.kept contains the word followed by a parenthesis.
  const looks = asked('appearance-in-other-windows').get('src/preact/looks.tsx')!;
  assert.equal(looks.match(/^  asked_kept\?: KeptWords \| null;/gm)?.length, 2);
  assert.match(asked('a-title-opens-a-card').get('src/preact/board.tsx')!, /\n {2}asked_onOpen\?: \(card: BoardCard\) => void;/);
  assert.match(asked('reacted-said-is-handed-the-emoji').get('src/core/emoji.ts')!, /export function asked_reactedSaid\(/);
  assert.match(asked('no-spelling-unless-asked').get('src/preact/fields.tsx')!, /export function TextBox\(\{[^}]*spellcheck = false[^\n]*\n?[^\n]*spellcheck: boolean/);
  for (const one of active) for (const [file, text] of kit.askedSource([one], read, active)) assert.ok(Math.abs(text.length - read(file).length) < 60, `${one.id}: ${file} is changed by ${text.length - read(file).length} letters`);
});

test('an app hears of what its commit has not, though another commit says the same version', () => {
  const order = ['a', 'b', 'c', 'd'];
  const git = { reached: (commit: string, at: string) => order.indexOf(commit) <= order.indexOf(at), noted: (_: string, at: string) => (at >= 'c' ? ['new-one'] : []) };
  const note = (id: string, more: Partial<Change> = {}): Change => ({ id, kind: 'means', says: 'It means another.', ...more });
  const all: Update[] = [
    { file: '0.1.0.json', version: '0.1.0', commit: 'b', changes: [note('gone-for-a-while', { withdrawn: { commit: 'c', says: 'It is back.' } })] },
    { file: '0.1.0.json', version: '0.1.0', commit: 'c', changes: [note('later-in-it')] },
    // Written as it came: the commit that holds the note is the commit it came with.
    { file: '0.2.0.json', version: '0.2.0', changes: [note('new-one')] },
  ];
  const ids = (from: string, to: string | null) => kit.updatesFor(all, from, to, git).map((one) => one.id);
  assert.deepEqual(ids('a', null), ['gone-for-a-while', 'later-in-it', 'new-one']);
  assert.deepEqual(ids('b', null), ['later-in-it', 'new-one'], 'b says 0.1.0 and has not what c brought to 0.1.0');
  assert.deepEqual(ids('c', null), []);
  assert.deepEqual(ids('a', 'b'), ['gone-for-a-while']);
  assert.equal(kit.updatesFor(all, 'a', 'b', git)[0]!.over, undefined, 'on its way to b it is gone');
  assert.equal(kit.updatesFor(all, 'a', 'c', git)[0]!.over, 'It is back.', 'by c it was withdrawn, and is still told');
});

test('a note that is not understood is said to be so, and never to have no place', () => {
  assert.equal(kit.understood(noteOf('rows-have-a-key')), null);
  assert.match(kit.understood({ kind: 'folded', typescript: { find: { whole: true } } })!, /its kind is "folded"/);
  assert.match(kit.understood({ kind: 'means', typescript: { find: { runtime: ['x'] } } })!, /found by "runtime"/);
  assert.match(kit.understood({ kind: 'means' })!, /no way to find/);
  assert.match(kit.understood({ kind: 'means', typescript: { find: { whole: true } }, until: 'x' } as never)!, /it says "until"/);
});

test('what an app has to hear of is said to a person: what asks something, what is to choose, and what is for the eye alone', () => {
  const said = kit.saidFor(updates, '0.266.0', '0.270.0');
  const many = (kinds: string[]) => updates.filter((one) => one.version === '0.269.0' || one.version === '0.270.0').flatMap((one) => one.changes).filter((one) => kinds.includes(one.kind)).length;
  assert.ok(said.startsWith(`${many(['means', 'renamed', 'moved', 'gone', 'going', 'saved'])} changes to look for in an app that was last on 0.266.0:\n0.269.0  `), said.slice(0, 120));
  assert.match(said, /\n {4}Add: stands: \(\) => 'here' as const\n/);
  assert.match(said, /\n0\.270\.0 {2}The class `mg-written-body` is gone/);
  assert.ok(said.includes(`\n${many(['choice'])} for a person to choose, the new or the old:\n0.269.0  `));
  assert.ok(said.includes(`\n${many(['looks'])} that are for the eye alone, which the app has as it is:\n0.269.0  `));
  const taken = [{ file: '0.1.0.json', version: '0.1.0', changes: [{ ...noteOf('emoji-called-otherwise'), withdrawn: { commit: 'abcdef0', says: 'All are as they were.' } }] }];
  assert.match(kit.saidFor(taken, '0.0.1', '0.1.0'), /Withdrawn: All are as they were\./);
  assert.deepEqual(kit.updatesBetween(updates, '0.1000.0', '0.2000.0'), [], 'numbers, not letters');
});

test('a note that rots or leaves something out is said in a sentence', () => {
  const good = { id: 'one', kind: 'means', says: 'It means another.', decide: 'Look.', kept: ['kept/rows-have-a-key.tsx'], typescript: { find: { itself: ['one'] } } };
  const faults = (change: object, version = '0.99999.0') => kit.faultsOf([{ file: `${version}.json`, version, changes: [{ ...good, ...change }] }], ['0.99999.0', ...versions]);
  assert.deepEqual(faults({}), []);
  assert.match(faults({ kind: 'other' })[0]!, /which is not understood here/);
  assert.match(faults({ says: 'no sentence' })[0]!, /in a sentence/);
  assert.match(faults({ decide: undefined })[0]!, /neither an edit nor/);
  assert.match(faults({ kind: 'choice', decide: undefined })[0]!, /the line that keeps the old/);
  assert.match(faults({ kind: 'going' })[0]!, /the day it goes after/);
  assert.match(faults({ kept: undefined })[0]!, /keeps no lines of an app/);
  assert.match(faults({ kept: ['kept/nothing.ts'] })[0]!, /is not there/);
  assert.match(faults({ withdrawn: { commit: 'x', says: 'Back.' } })[0]!, /by which commit/);
  assert.match(faults({}, '0.1.999')[0]!, /no such version/);
  assert.throws(() => kit.askedSource([{ ...good, typescript: { find: { require: ['src/core/stands.ts#SaysStands.nothing'] } } }], read), /one: src\/core\/stands\.ts#SaysStands\.nothing is not there/);
  assert.throws(() => kit.askedSource([{ ...good, typescript: { find: { paths: [{ name: 'loadableImage', from: 'x', to: 'src/preact/prose.tsx' }] } } }], read), /is not in/);
});

test('the words a note looks for, and the lines that keep the old, are tried on the kit as it stands', () => {
  const called = new Set(EMOJI_SET.map((one) => `:${one.words[0]!.replaceAll(' ', '_')}:`));
  const { find, edit } = noteOf('emoji-called-otherwise').typescript!;
  // Three old names mean another emoji now, as the note says.
  assert.deepEqual((find!.words as string[]).filter((one) => called.has(one)), [':calendar:', ':hourglass:', ':construction:']);
  for (const to of Object.values(edit!.words as Record<string, string>)) assert.ok(called.has(to), to);
  const styles = ['prose.css', 'moonglass.css'].map((one) => read(`src/styles/${one}`)).join('\n');
  assert.ok(!styles.includes('mg-written-body'));
  for (const one of changes) {
    const call = one.typescript?.keep?.call;
    if (!call) continue;
    const app = { tokens: new Tokens(() => null) };
    const [, name] = /'([\w-]+)': 0/.exec(call)!;
    new Function('app', call)(app);
    assert.equal(app.tokens.get(name!), 0, `${one.id}: ${call}`);
  }
});

// A list as an app had it before 0.269.0, which said it was empty wherever it held nothing, and as the note's line has it now.
const before = (count: number) => (count ? 'lines' : 'empty');
const now = (count: number, stands?: Stands) => listShows(count, stands).shows;

test("the line for a list is right where it is in the app's hand, and wrong where it is read or could not be", () => {
  // What is true, and what the list shows before, with nothing said, and with the line.
  const rows: [string, number, Stands][] = [['it holds nothing', 0, 'here'], ['it is being read', 0, 'reading'], ['it could not be read', 0, { failed: 'The server is down.' }], ['it holds some', 3, 'here']];
  assert.deepEqual(
    rows.map(([what, count, true_]) => [what, before(count), now(count), now(count, 'here'), now(count, true_)]),
    [
      ['it holds nothing', 'empty', 'reading', 'empty', 'empty'],
      ['it is being read', 'empty', 'reading', 'empty', 'reading'],
      ['it could not be read', 'empty', 'reading', 'empty', 'failed'],
      ['it holds some', 'lines', 'lines', 'lines', 'lines'],
    ],
  );
  // So the line is offered only for the first, where the app's own lines show that nothing is read.
  const text = read('updates/kept/a-source-says-it-was-read.ts');
  const placed = text.split('\n').flatMap((line, at) => (line.includes('asks a-source-says-it-was-read') ? [{ line: at + 1, col: line.search(/\S/) + 1, who: /: (line|person)$/.exec(line)![1] }] : []));
  assert.equal(placed.length, 5);
  for (const one of placed) assert.equal(command.notInHand(text, one) === null, one.who === 'line', text.split('\n')[one.line - 1]!);
});

test('a list is in hand only where its own lines show it', () => {
  const why = (text: string, line = text.split('\n').length) => command.notInHand(text, { line, col: text.split('\n')[line - 1]!.search(/\S/) + 1 });
  assert.equal(why('const ROWS = [];\nconst source: TableSource = { count: () => ROWS.length };'), null);
  assert.match(why('let rows = [];\nconst source: TableSource = { count: () => rows.length };')!, /changes after it is made/);
  assert.match(why('const ROWS = [];\nconst put = (one) => ROWS.push(one);\nconst source: TableSource = { count: () => ROWS.length };')!, /changes after it is made/);
  assert.match(why('export function source(all: Row[]) {\n  return { count: () => all.length };\n}', 2)!, /handed/);
  assert.match(why('export async function source() {\n  const all = await api.rows();\n  return { count: () => all.length };\n}', 3)!, /read over time/);
});

test("a change's line is put where it belongs, and nowhere where the place is not plain", () => {
  const put = (text: string, id: string, place: Partial<Place>) => command.withLine(text, noteOf(id), { line: 1, col: 1, ...place });
  assert.equal(put('const a: TableSource = { count };', 'a-source-says-it-was-read', { col: 7 }), "const a: TableSource = { stands: () => 'here' as const, count };");
  assert.equal(put('<Outline label="Pages" />', 'sections-fold-by-the-box', { col: 2 }), '<Outline fold="chevron" label="Pages" />');
  assert.equal(put("import { ClipMark } from 'moonglass/preact/composerbar.tsx';", 'clip-mark-moved', { name: 'ClipMark' }), "import { ClipMark } from 'moonglass/preact/composermarks.tsx';");
  assert.equal(put("import { ClipMark, ComposerBar } from 'moonglass/preact/composerbar.tsx';", 'clip-mark-moved', { name: 'ClipMark' }), null, 'beside another name it is a person’s');
  assert.equal(put("say(':check_mark:')", 'emoji-called-otherwise', { col: 6, word: ':check_mark:' }), "say(':check:')");
});

test("an app's record is its checked-with.toml: a version, a commit, and what somebody settled", () => {
  const said = command.readRecord('# words\nmoonglass = "0.252.0"\ncommit = "8843f56"\n[settled]\n"one-press-opens-a-card ui/board.tsx 3f2a91c0" = "The face has no press of its own."\nno-spelling = "x"\n');
  assert.deepEqual([said.moonglass, said.commit], ['0.252.0', '8843f56']);
  assert.deepEqual(said.settled, { 'no-spelling': 'x', 'one-press-opens-a-card ui/board.tsx 3f2a91c0': 'The face has no press of its own.' });
  const place = (mark: string, settled?: string) => ({ mark, settled });
  const left = command.leftOf({ changes: [
    { id: 'a', kind: 'means', places: [place('a x.ts 1', 'seen'), place('a y.ts 2')] },
    { id: 'b', kind: 'choice', whole: true, places: [] },
    { id: 'c', kind: 'choice', whole: true, settled: 'the new', places: [] },
    { id: 'd', kind: 'looks', places: [place('d x.ts 3')] },
    { id: 'e', kind: 'gone', over: 'It is back.', places: [place('e x.ts 4')] },
  ] });
  assert.deepEqual(left.map((one) => one.mark), ['a y.ts 2', 'b']);
});

test('the first option of a local type in an exported part is asked about, but its name is not offered to apps', async () => {
  const part = (option: string) => alarms.optionsOf(new Map([
    ['src/script.ts', `interface Unrelated { text: string; ${option} }`],
    ['src/part.tsx', `
      interface Label { text: string; ${option} }
      type Settings = { label: Label; ${option} };
      interface Scratch { text: string; ${option} }
      export function Part(props: Settings) {
        const local: Scratch = props.label;
        return local.text;
      }
    `],
  ]));
  const [before, after, removed] = await Promise.all([
    part(''), part('quiet?: boolean;'),
    alarms.optionsOf(new Map([['src/part.tsx', 'export function Part() { return ""; }']])),
  ]);
  assert.deepEqual(alarms.asked(before, after), ['src/part#Label.quiet', 'src/part#Settings.quiet']);
  assert.deepEqual(alarms.asked(after, removed), [], 'an app never imported the local names');
});

test('an option an app may leave out is asked about as it comes, and a default as it becomes another', () => {
  const had = (options: string[], defaults: [string, string][] = [], takes: [string, string[]][] = [], names: string[] = []): Had => ({ names: new Set(names), options: new Set(options), defaults: new Map(defaults), takes: new Map(takes) });
  assert.deepEqual(alarms.asked(had([], [], [], ['a#Field']), had(['a#Field.unit'], [], [], ['a#Field'])), ['a#Field.unit']);
  const then = had(['a#Table.look'], [['a#Table.fold', "'chevron'"]]);
  const wanted = alarms.asked(then, had(['a#Table.look', 'a#Table.gives', 'b#Own.name', 'c#Says.stands'], [['a#Table.fold', "'box'"]], [['Table', ['Says']]]));
  assert.deepEqual(wanted, ['a#Table.fold by default', 'a#Table.gives', 'c#Says.stands'], 'a part that is itself new is asked nothing, but one an old part takes over');
  const gone = alarms.asked(had([], [], [], ['a#Mark', '.mg-mark', 'a#Kept']), had([], [], [], ['b#Mark', 'a#Kept']));
  assert.deepEqual(gone, ['.mg-mark gone', 'a#Mark gone'], 'a name in another file is gone from where an app takes it');
  assert.match(alarms.faultsOfAnswers({}, gone, [])[0]!, /^\.mg-mark gone: where does an app that names it go now\?/);
  assert.deepEqual(alarms.faultsOfAnswers({ 'a#Table.gives': 'as before', 'a#Table.fold by default': 'a-note', 'c#Says.stands': 'as before' }, wanted, ['a-note']), []);
  assert.match(alarms.faultsOfAnswers({}, ['a#Table.gives'], [])[0]!, /a#Table\.gives is new: does an app that does not give it get what it got before\?/);
  assert.match(alarms.faultsOfAnswers({ 'a#Table.gives': 'no-note' }, ['a#Table.gives'], [])[0]!, /no note's id/);
  assert.match(alarms.faultsOfAnswers({ 'a#Table.old': 'as before' }, [], [])[0]!, /nothing asks it/);
});

test("an old test that fails is told by a note, or said to be of no app's", () => {
  assert.deepEqual(old.faultsOfOld(['a'], { a: 'a-note' }, ['a-note']), []);
  assert.deepEqual(old.faultsOfOld(['a'], { a: "Of the kit's own source." }, []), []);
  assert.match(old.faultsOfOld(['a'], {}, [])[0]!, /^An old test fails: "a"/);
  assert.match(old.faultsOfOld([], { a: 'a-note' }, ['a-note'])[0]!, /it does not fail/);
  assert.match(old.faultsOfOld(['a'], { a: 'no-note' }, [])[0]!, /no note's id/);
  assert.deepEqual([old.faultsOfOld(['a'], {}, [], { a: 'It races the clock.' }), old.faultsOfOld([], {}, [], { a: 'It races the clock.' })], [[], []]);
});

test('a note and its withdrawal must name commits on main', () => {
  const missing = 'f'.repeat(40);
  const change = { ...noteOf('written-body-gone'), withdrawn: { commit: missing, says: 'Back.' } };
  const bad = { file: '0.270.0.json', version: '0.270.0', commit: missing, changes: [change] };
  const faults = kit.faultsOf([bad], versions);
  assert.equal(faults.length, 2);
  for (const fault of faults) assert.match(fault, /0\.270\.0\.json.*fffffff.*main/);
});

test('a default assigned from props inside Drawer is checked', () => {
  const defaults = (value: string) => alarms.defaultsOf(new Map([['drawer.tsx', read('src/preact/drawer.tsx').replace('modal = true', 'modal = ' + value)]]));
  assert.equal(defaults('true').get('drawer#Drawer.modal'), 'true');
  assert.equal(defaults('false').get('drawer#Drawer.modal'), 'false');
});

for (const name of ['options', 'oldapp']) test(name + ' fails without the history it needs', () => {
  const ran = spawnSync(process.execPath, [join(root, 'scripts', name + '.mjs'), '--check'], {
    env: { ...process.env, GIT_DIR: join(root, 'test', 'no-such-git-dir') }, encoding: 'utf8',
  });
  assert.match(ran.stdout, /is not in this repository/);
  assert.equal(ran.status, 1);
});

test('a failed compiler or runner cannot pass as a known old test failure', () => {
  assert.match(old.processFault('tsc', { status: 1, stdout: 'error TS5083: missing' })!, /TS5083/);
  assert.match(old.processFault('node', { status: 1, stdout: '# tests 3' })!, /node/);
  assert.match(old.processFault('node', { status: null, error: new Error('spawn failed') }, 1)!, /spawn failed/);
  assert.equal(old.processFault('node', { status: 1 }, 1), null);
  assert.equal(old.processFault('tsc', { status: 0 }), null);
});

test('a new id for a version already on main needs the commit that brought the change', () => {
  const release = updates.find(one => one.version === '0.342.0')!;
  const late = { ...noteOf('scroll-bars'), id: 'late-note' };
  const changes = [noteOf('alternate-table-rows'), late];
  const faults = kit.faultsOf([{ ...release, commit: undefined, changes }], versions);
  assert.equal(faults.length, 1);
  assert.match(faults[0]!, /late-note.*main.*commit/);
  assert.deepEqual(kit.faultsOf([{ ...release, changes }], versions), []);
});

test('all three changes to 0.342.0 are news only before its release', () => {
  const release = updates.filter(one => one.version === '0.342.0');
  const at = (commit: string) => kit.updatesFor(release, commit, null, {
    reached: (hash, target) => spawnSync('git', ['merge-base', '--is-ancestor', hash, target]).status === 0,
    noted: (file, target) => {
      const result = spawnSync('git', ['show', target + ':updates/' + file], { encoding: 'utf8' });
      return result.status ? [] : (JSON.parse(result.stdout) as Update).changes.map(one => one.id);
    },
  }).map(one => one.id);
  assert.deepEqual(at('602a39e'), []);
  assert.deepEqual(at('5ea534c'), []);
  assert.deepEqual(at('01840b5'), ['alternate-table-rows', 'played-clock', 'scroll-bars']);
});
