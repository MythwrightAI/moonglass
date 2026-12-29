import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const script = join(import.meta.dirname, '../scripts/update.mjs');
type Files = Map<string, string>;
const update = await import(new URL('../scripts/update.mjs', import.meta.url).href) as {
  report(result: unknown): string;
  typed(app: string, files: Files, place: string, source: Files): Promise<{ met: boolean; said: { file: string; line: number; col: number; code: string }[] }>;
  leftOf(result: unknown): Finding[];
  look(app: string, options: { lines: Files; to?: string; mended?: Set<string>; parse?: () => never }): Promise<{ unsettled: string[] }>;
};

const config = JSON.stringify({ compilerOptions: { types: [], skipLibCheck: true, allowImportingTsExtensions: true } });
const root = mkdtempSync(join(tmpdir(), 'update-test-'));
const app = join(root, 'client');
const scratch = join(root, 'scratch');
mkdirSync(scratch);
mkdirSync(join(app, 'ui/pages'), { recursive: true });
mkdirSync(join(root, 'moonglass/src'), { recursive: true });
const sibling = join(root, 'moonglass/src/version.ts');
writeFileSync(sibling, 'untouched');
const before = process.env.TMPDIR;
process.env.TMPDIR = scratch;
test.after(() => {
  if (before === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = before;
  rmSync(root, { recursive: true, force: true });
});

test('an exact commit works for a nested sibling import with or without at, leaving both trees alone', () => {
  const file = join(app, 'ui/pages/main.ts');
  const code = "export * from '../../../moonglass/src/core/emoji.ts';\n\n// mg-written-body\n";
  const mark = 'written-body-gone ui/pages/main.ts f48cdc9b';
  for (const [at, path] of [
    ['', '../../../moonglass/src'],
    ['../moonglass', '../../../moonglass/src'],
    ['target/moonglass/pinned', '../../target/moonglass/pinned/src'],
    ['', 'moonglass'],
  ] as const) {
    const settings = JSON.parse(config);
    if (path === 'moonglass') settings.compilerOptions.paths = { 'moonglass/*': ['./vendor/kit/src/*'] };
    writeFileSync(join(app, 'tsconfig.json'), JSON.stringify(settings));
    const record = `commit = "c52016c"\nmoonglass = "0.269.0"\n${at ? `at = "${at}"` : ''}\n[settled]\n"${mark}" = "checked"`;
    const text = code.replace('../../../moonglass/src', path);
    writeFileSync(file, text);
    writeFileSync(join(app, 'checked-with.toml'), record);
    const ran = spawnSync(process.execPath, [script, app, '--to', '26570a4', '--json'], { encoding: 'utf8' });
    assert.equal(ran.status, 0, ran.stderr + ran.stdout);
    const result = JSON.parse(ran.stdout);
    assert.deepEqual(result.unsettled, []);
    const { file: name, line, col, mark: key, settled } = result.changes[0].places[0];
    assert.deepEqual([name, line, col, key, settled], ['ui/pages/main.ts', 3, 4, mark, 'checked']);
    assert.match(update.report(result), /ui\/pages\/main.ts:3  settled: checked/);
    assert.deepEqual(readdirSync(scratch), []);
    assert.equal(readFileSync(file, 'utf8'), text);
    assert.equal(readFileSync(join(app, 'checked-with.toml'), 'utf8'), record);
    assert.deepEqual(readdirSync(app).sort(), ['checked-with.toml', 'tsconfig.json', 'ui']);
    assert.deepEqual(readdirSync(join(root, 'moonglass/src')), ['version.ts']);
    assert.equal(readFileSync(sibling, 'utf8'), 'untouched');
  }
});

test('concurrent siblings see their own versions, shared dependencies and original app coordinates', async () => {
  const files = new Map([
    ['tsconfig.json', config],
    ['ui/page.ts', "import { version } from '../../moonglass/src/version.ts';\nimport type { ComponentChildren } from 'preact';\nconst expected: 1 = version;"],
  ]);
  const results = await Promise.all([1, 2].map((version) => update.typed(app, files, '../moonglass', new Map([
    ['src/version.ts', `import type { ComponentChildren } from 'preact';
const kitError: never = 1;
export const version: ComponentChildren extends never ? never : ${version} = ${version};`],
  ]))));
  assert.deepEqual(results[0], { met: true, said: [] });
  assert.equal(results[1]!.met, true);
  assert.deepEqual(results[1]!.said.map(({ file, line, col, code }) => [file, line, col, code]), [['ui/page.ts', 3, 7, 'TS2322']]);
  assert.deepEqual(readdirSync(scratch), []);
});

// A stand-in for tsc: a script of the shell's that counts its runs, in a folder MOONGLASS_NODE_MODULES names; none
// is written where `script` is null. One compile is asked of it, as many at once as said.
function standIn(script: string | null, compilers = 1) {
  const modules = mkdtempSync(join(root, 'stand-in-'));
  mkdirSync(join(modules, '.bin'));
  const tsc = join(modules, '.bin/tsc');
  if (script !== null) writeFileSync(tsc, `#!/bin/sh\necho run >> "$0.runs"\nruns=$(wc -l < "$0.runs")\n${script}\n`, { mode: 0o755 });
  const code = `const { typed } = await import(${JSON.stringify(new URL('../scripts/update.mjs', import.meta.url).href)});
    try { console.log(JSON.stringify(await typed(${JSON.stringify(app)}, new Map([['tsconfig.json', '{}']]), '../moonglass', new Map([['src/version.ts', '']])))); }
    catch (error) { console.log(error.message); }`;
  // Its own count of what is run again, so that what is stopped here on purpose is not said by ./check.
  const again = join(modules, 'again');
  const ran = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, MOONGLASS_NODE_MODULES: modules, MOONGLASS_COMPILERS: String(compilers), MOONGLASS_RERUNS: again } });
  const lines = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').length : 0);
  return { said: ran.stdout.trim(), runs: lines(`${tsc}.runs`), again: lines(again), tsc };
}
const nothingFound = '{"met":false,"said":[]}';

test('a compiler the system stops is run again, and what it then finds is taken', () => {
  for (const stop of ['kill -9 $$', 'exit 137']) {
    const { said, runs, again } = standIn(`[ "$runs" -gt 1 ] || ${stop}`);
    assert.deepEqual([said, runs, again], [nothingFound, 2, 1], stop);
  }
});

test('a compiler stopped every time is run with fewer beside it until alone, and then it is said why', () => {
  const alone = standIn('kill -9 $$');
  assert.deepEqual([alone.runs, alone.again], [2, 1]);
  assert.match(alone.said, /^The compiler could not finish: the system stopped it \(SIGKILL\), most likely for want of memory, also when it was run again with fewer beside it\. Close something that takes much memory, or ask for fewer at once with MOONGLASS_COMPILERS=2/);
  assert.match(standIn('exit 137').said, /the system stopped it \(code 137\)/);
});

test('a compiler that is not there is said with its path and the error’s own words, and is not tried again', () => {
  const { said, again, tsc } = standIn(null);
  assert.ok(said.startsWith(`The compiler could not finish: it was not found or could not be started, at ${tsc} (spawn ${tsc} ENOENT).`), said);
  assert.equal(again, 0);
});

test('a compiler that ends by itself and lists no fault is said with its code and last lines, and run once', () => {
  const { said, runs, again } = standIn('echo "panic: out of cheese" >&2\nexit 2');
  assert.equal(said, 'The compiler could not finish: it ended with code 2 and listed no fault. Its last lines:\npanic: out of cheese');
  assert.deepEqual([runs, again], [1, 0]);
  assert.match(standIn('kill -TERM $$').said, /^The compiler could not finish: the signal SIGTERM ended it\. It wrote nothing\.$/);
});

test('a fault the compiler reports is run exactly once', () => {
  const { said, runs, again } = standIn('echo "tsconfig.json(3,7): error TS2322: no"\nexit 1', 8);
  assert.deepEqual(JSON.parse(said).said.map((one: { code: string }) => one.code), ['TS2322']);
  assert.deepEqual([runs, again], [1, 0]);
});

test('unsafe pins and aliases are refused before compiling', async () => {
  for (const at of ['', '.', '..', '/absolute', 'C:/kit', '../other', '../../moonglass', 'pin/../../outside', 'node_modules/kit', '..\\kit']) {
    const lines = new Map([['checked-with.toml', `commit = "HEAD"\nat = "${at}"`]]);
    assert.match((await update.look(app, { lines })).unsettled[0]!, /Unsafe moon glass location/);
  }
  const lines = new Map([['checked-with.toml', 'commit = "HEAD"'], ['tsconfig.json', '{"compilerOptions":{"paths":{"moonglass/*":["../../outside/src/*"]}}}']]);
  assert.match((await update.look(app, { lines })).unsettled[0]!, /Unsafe moon glass location/);
});

test('an unavailable app commit leaves the amount of work unknown', () => {
  const missing = 'f'.repeat(40);
  writeFileSync(join(app, 'checked-with.toml'), `commit = "${missing}"`);
  for (const args of [[], ['--json']]) {
    const ran = spawnSync(process.execPath, [script, app, ...args], { encoding: 'utf8' });
    assert.equal(ran.status, 2);
    assert.match(ran.stdout, new RegExp(`${missing}, which is not in this repository`));
    if (args.length) assert.equal(JSON.parse(ran.stdout).left, null);
    else assert.doesNotMatch(ran.stdout, /0 places left|nothing to do/i);
  }
});

test('an app whose record names no commit is told so in one sentence, and is looked through from a version said by hand', () => {
  writeFileSync(join(app, 'tsconfig.json'), config);
  writeFileSync(join(app, 'ui/pages/main.ts'), "export * from '../../../moonglass/src/core/emoji.ts';\n\n// mg-written-body\n");
  const run = (...args: string[]) => {
    const ran = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    return { status: ran.status, out: ran.stdout, said: () => JSON.parse(ran.stdout) };
  };
  writeFileSync(join(app, 'checked-with.toml'), 'moonglass = "0.269.0"');
  const bare = run(app);
  assert.equal(bare.status, 2);
  assert.equal(bare.out, 'Its checked-with.toml names no moon glass commit: say the version it was last checked with by hand, as --from 0.269.0\nThe remaining work is unknown.\n');
  // Before the app's folder or after it, with the record and with none.
  const from = run(app, '--from', '0.269.0', '--to', '26570a4', '--json');
  assert.equal(from.status, 1);
  const { from: began, left, unsettled, changes } = from.said();
  assert.deepEqual([began.version, began.first, left, unsettled], ['0.269.0', true, 1, []]);
  assert.deepEqual([changes[0].id, changes[0].places[0].line], ['written-body-gone', 3]);
  rmSync(join(app, 'checked-with.toml'));
  const none = run('--from', '0.269.0', '--to', '26570a4', app);
  assert.equal(none.status, 1);
  assert.match(none.out, /^From 0\.269\.0 \([0-9a-f]{7}, the first commit of that version, so what came later under it is listed too\) to 26570a4\n/);
  assert.match(run(app).out, /no checked-with\.toml: .*--from 0\.252\.0/);
  // A commit goes before what the record says, and is no first commit of anything.
  writeFileSync(join(app, 'checked-with.toml'), 'moonglass = "0.202.0"\ncommit = "nowhere"');
  const commit = run(app, '--from', 'c52016c', '--to', '26570a4', '--json').said();
  assert.deepEqual([commit.from.version, commit.from.first, commit.unsettled], ['0.269.0', undefined, []]);
  for (const [said, why] of [['0.269.99', /No commit in this repository's history says 0\.269\.99/], ['0.269', /0\.269 is no version, as 0\.341\.0 is, and no commit/], ['--json', /Say the version after --from/]] as const) {
    const ran = run(app, '--from', said);
    assert.equal(ran.status, 2, said);
    assert.match(ran.out, why);
  }
});

test('a version begun more than once is not guessed at', async () => {
  const { begunIn } = await import(new URL('../scripts/updates.mjs', import.meta.url).href) as { begunIn(log: string, version: string): string[] };
  const log = ['commit:aaa', '+  "version": "0.1.0",', 'commit:bbb', '-  "version": "0.1.0",', '+  "version": "0.2.0",', 'commit:ccc', '+  "version": "0.1.0",'].join('\n');
  assert.deepEqual([begunIn(log, '0.1.0'), begunIn(log, '0.2.0'), begunIn(log, '0.3.0')], [['aaa', 'ccc'], ['bbb'], []]);
});

interface Finding {
  file: string;
  line: number;
  col: number;
  mark: string;
  settled?: string;
}

test('settling a place leaves its neighbours, and an ambiguous old mark settles neither copy', () => {
  const folder = mkdtempSync(join(root, 'repeats-'));
  const block = '\n// mg-written-body\n\n';
  const pair = block.repeat(2);
  const same = '// mg-written-body mg-written-body';
  const pin = 'commit = "c52016c"\nmoonglass = "0.269.0"\nat = "../moonglass"\n[settled]\n';
  writeFileSync(join(folder, 'tsconfig.json'), config);
  writeFileSync(join(folder, 'kit.ts'), "export * from '../moonglass/src/core/emoji.ts';");
  const run = (files: Record<string, string>, keys: string[] = []) => {
    for (const [file, text] of Object.entries(files)) writeFileSync(join(folder, file), text);
    writeFileSync(join(folder, 'checked-with.toml'), pin + keys.map((key) => `"${key}" = "checked"`).join('\n'));
    const ran = spawnSync(process.execPath, [script, folder, '--to', '26570a4', '--json'], { encoding: 'utf8' });
    assert.equal(ran.status, 1, ran.stderr + ran.stdout);
    const result = JSON.parse(ran.stdout);
    const places: Finding[] = result.changes.flatMap((one: { places: Finding[] }) => one.places);
    const left = places.filter((one) => one.settled === undefined);
    assert.equal(result.left, left.length);
    assert.ok(update.report(result).includes(`"${left[0]!.mark}" =`));
    return (file: string) => left.filter((one) => one.file === file);
  };
  const first = run({ 'both.ts': pair, 'same.ts': same, 'removed.ts': pair, 'added.ts': block, 'changed.ts': pair });
  const keys = ['both.ts', 'same.ts', 'removed.ts', 'added.ts', 'changed.ts'].map((file) => first(file)[0]!.mark);
  assert.equal(keys[3], 'written-body-gone added.ts f48cdc9b');
  const left = run({ 'removed.ts': block, 'added.ts': pair, 'changed.ts': '// changed\n' + pair }, keys);
  assert.deepEqual(left('both.ts').map((one) => one.line), [5]);
  assert.deepEqual(left('same.ts').map((one) => one.col), [20]);
  assert.equal(left('removed.ts').length, 1);
  assert.equal(left('added.ts').length, 2);
  assert.equal(left('changed.ts').length, 2);
  // Of three alike, the next stands where the first stood once that is taken away, and nobody has looked at it.
  const line = '// mg-written-body\n';
  const three = run({ 'blocks.ts': block.repeat(3), 'lines.ts': line.repeat(3) });
  const looked = [three('blocks.ts')[0]!.mark, three('lines.ts')[0]!.mark, three('lines.ts')[2]!.mark];
  const still = run({}, looked);
  assert.deepEqual([still('blocks.ts').length, still('lines.ts').length], [2, 1]);
  const fewer = run({ 'blocks.ts': block.repeat(2), 'lines.ts': line.repeat(2) }, looked);
  assert.deepEqual([fewer('blocks.ts').length, fewer('lines.ts').length], [2, 2]);
  const more = run({ 'blocks.ts': block.repeat(4), 'lines.ts': line.repeat(4) }, looked);
  assert.deepEqual([more('blocks.ts').length, more('lines.ts').length], [4, 4]);
});

test('two compiler complaints for moved imports on one line are separate places', async () => {
  const path = '../moonglass/src/preact/prose.tsx';
  const lines = new Map([
    ['checked-with.toml', 'commit = "c63e0d3"\nmoonglass = "0.253.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve' } })],
    ['main.ts', `import { loadableImage as a } from '${path}'; import { loadableImage as b } from '${path}';`],
  ]);
  const result = await update.look(app, { lines, to: '43a47f8' });
  assert.deepEqual(result.unsettled, []);
  const left = update.leftOf(result);
  assert.equal(left.length, 2);
  assert.notEqual(left[0]!.mark, left[1]!.mark);
});

test('a compiler finding about a function lists both calls on the same line', async () => {
  const lines = new Map([
    ['checked-with.toml', 'commit = "5905fe9"\nmoonglass = "0.268.0"'],
    ['tsconfig.json', config],
    ['main.ts', "import { reactedSaid } from '../moonglass/src/core/emoji.ts';\nreactedSaid(null!, 'a'); reactedSaid(null!, 'b');"],
  ]);
  const result = await update.look(app, { lines, to: '8bc74d6', mended: new Set(['reacted-said-is-handed-the-emoji']) });
  assert.deepEqual(result.unsettled, []);
  assert.deepEqual(update.leftOf(result).map((one) => one.col), [1, 26]);
});

test('an unexplained compiler complaint at another column on the same line stays unsettled', async () => {
  const lines = new Map([
    ['checked-with.toml', 'commit = "5905fe9"\nmoonglass = "0.268.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, noImplicitAny: true } })],
    ['main.ts', "import { reactedSaid } from '../moonglass/src/core/emoji.ts'; reactedSaid(null!, 'a').split('').map(letter => letter);"],
  ]);
  const result = await update.look(app, { lines, to: '8bc74d6', mended: new Set(['reacted-said-is-handed-the-emoji']) });
  assert.match(result.unsettled.join('\n'), /main.ts:1.*letter/);
});

test('what a function written in place loses its types by is the question itself, and nothing unsettled', async () => {
  const lines = new Map([
    ['checked-with.toml', 'commit = "5905fe9"\nmoonglass = "0.268.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve', noImplicitAny: true } })],
    ['main.tsx', `import { Board, type BoardProps } from '../moonglass/src/preact/board.tsx';
declare const rest: Omit<BoardProps, 'onOpen'>;
export const drawn = <Board {...rest} onOpen={(card) => { console.log(card.id); }} />;
export const given: BoardProps = { ...rest, onOpen: (card) => {
  console.log([card].map(({ id }) => id));
} };
`],
  ]);
  const result = await update.look(app, { lines, to: '8bc74d6', mended: new Set(['a-title-opens-a-card']) });
  assert.deepEqual(result.unsettled, []);
  assert.deepEqual(update.leftOf(result).filter((one) => (one as { id?: string }).id === 'a-title-opens-a-card').map((one) => one.line), [3, 4]);
});

test("an option's value ends where the compiler's own syntax says, whatever brackets stand in its comments, strings and patterns", async () => {
  // `near` has a type only while Board takes onOpen, so its function loses its own too once that is refused: nobody asked for that.
  const head = `import { Board, type BoardProps } from '../moonglass/src/preact/board.tsx';
declare const rest: Omit<BoardProps, 'onOpen'>;
type Near = 'onOpen' extends keyof BoardProps ? (one: string) => void : unknown;
declare const Pair: (props: BoardProps & { near: Near }) => null;
`;
  // A bracket closed there does not end the value: these say nothing.
  const own = [
    'export const a = <Board {...rest} onOpen={/* } 😀 */ (card) => console.log(card)} />;',
    "export const a = <Board {...rest} onOpen={(console.log('}'), (card) => console.log(card))} />;",
    'export const a: BoardProps = { ...rest, onOpen: /* , } */ (card) => console.log(card) };',
    "export const a: BoardProps = { ...rest, onOpen: (/[)}]/.test(''), (card) => console.log(card)) };",
    'export const a: BoardProps = { ...rest, onOpen(card) { console.log(card); } };',
    "export const a: BoardProps = { ...rest, 'onOpen': (card) => console.log(card) };",
  ];
  // One opened there does not carry it on into the next: what the neighbour's function says is still said.
  const neighbours = [
    'export const a = <Pair {...rest} onOpen={/* { */ (card) => console.log(card)} near={(one) => console.log(one)} />;',
    "export const a = <Pair {...rest} onOpen={(card) => console.log(card, '({[')} near={(one) => console.log(one)} />;",
    'export const a: BoardProps & { near: Near } = { ...rest, onOpen: /* ( */ (card) => console.log(card), near: (one) => console.log(one) };',
    'export const a: BoardProps & { near: Near } = { ...rest, onOpen(card) { console.log(card, /[(]/); }, near: (one) => console.log(one) };',
  ];
  const lines = new Map([
    ['checked-with.toml', 'commit = "5905fe9"\nmoonglass = "0.268.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve', noImplicitAny: true } })],
    ...own.map((code, at) => [`own${at}.tsx`, head + code] as const),
    ['marked.tsx', '\uFEFF' + head + own[0]],
    ...neighbours.map((code, at) => [`near${at}.tsx`, head + code] as const),
  ]);
  const result = await update.look(app, { lines, to: '8bc74d6', mended: new Set(['a-title-opens-a-card']) });
  assert.equal(new Set(update.leftOf(result).filter((one) => one.line === 5).map((one) => one.file)).size, 11);
  assert.deepEqual(
    result.unsettled.map((one) => /at (\S+):5:\d+ \((Parameter '\w+') implicitly/.exec(one)?.slice(1).join(' ') ?? one).sort(),
    neighbours.map((_, at) => `near${at}.tsx Parameter 'one'`),
  );
});

test('a component is read to the end of its own tag, whatever signs stand in its strings and comments', async () => {
  const head = `import type { Shown } from '../moonglass/src/core/views.ts';
import { Cards, type CardsProps } from '../moonglass/src/preact/gallery.tsx';
const CARS: Shown[] = [{ row: { name: 'Estate' }, at: 0 }];
declare const read: Shown[];
`;
  const cards = (label: string, more: string, shown = 'CARS') => `<Cards shown={${shown}} fields={[]} title={undefined} label=${label}${more} />`;
  const picked = ' onPick={() => {}}';
  // Cards that can be chosen are asked about: the word stands after a sign that is no end of the tag.
  const asked = {
    'plain.tsx': `export const a = ${cards('"Cars"', picked)};`,
    'string.tsx': `export const a = ${cards('"Cars > 10"', picked)};`,
    'comment.tsx': `export const a = ${cards('{/* } > */ "Cars"}', picked)};`,
    'object.tsx': `export const a: CardsProps = { shown: CARS, fields: [], title: undefined, label: /* } > */ 'Cars', onPick: () => {} };`,
  };
  // Those that cannot are not, though the next one can: an open bracket does not carry the tag on into it.
  const quiet = {
    'next.tsx': `export const a = [${cards('"Cars {"', '')}, <p>{'onPick'}</p>];`,
    'nextcomment.tsx': `export const a = [${cards('{/* { */ "Cars"}', '')}, <p>{'onPick'}</p>];`,
  };
  const lines = new Map([
    ['checked-with.toml', 'commit = "8843f56"\nmoonglass = "0.252.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve' } })],
    ...Object.entries({ ...asked, ...quiet }).map(([file, code]) => [file, head + code] as const),
    // Whose list it is, is read from its own tag: this one's came from elsewhere, and the next one's stands in the app.
    ['whose.tsx', head + `export const a = [${cards('"Cars {"', '', 'read')}, ${cards('"Cars"', '')}];`],
  ]);
  const result = await update.look(app, { lines }) as { unsettled: string[]; changes: { id: string; places: (Finding & { who: string })[] }[] };
  const placesOf = (id: string) => result.changes.find((one) => one.id === id)!.places;
  assert.deepEqual(placesOf('cards-have-a-key').map((one) => one.file).sort(), Object.keys(asked).sort());
  assert.deepEqual(placesOf('a-list-in-hand-says-it-was-read').filter((one) => one.file === 'whose.tsx').map((one) => one.who), ['person', 'line']);
});

const cardKey = 'cards-have-a-key';
const cardList = 'a-list-in-hand-says-it-was-read';
async function inspectCards(examples: Record<string, string>, parse?: () => never) {
  const head = `import { Cards, type CardsProps } from '../moonglass/src/preact/gallery.tsx';
const base = { shown: [], fields: [], title: undefined, label: 'Cars' };
`;
  const lines = new Map([
    ['checked-with.toml', 'commit = "8843f56"\nmoonglass = "0.252.0"'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve' } })],
    ...Object.entries(examples).map(([file, code]) => [file, head + code] as const),
  ]);
  return cardFindings(lines, parse);
}

async function cardFindings(lines: Files, parse?: () => never) {
  const result = await update.look(app, { lines, parse, mended: new Set([cardKey, cardList]) }) as {
    unsettled: string[];
    changes: { id: string; places: (Finding & { who: string; why?: string })[] }[];
  };
  return { unsettled: result.unsettled, places: (id: string) => result.changes.find(change => change.id === id)!.places };
}

const plainCards = 'export const a = <Cards shown={[]} fields={[]} title={undefined} label="Cars" />;';

test('a syntax fault invalidates only its own file and leaves its places for review', async () => {
  // A syntax error stops tsc before type checking. Use a note found by words in both files.
  const message = 'export const a = <MessageList label="Thread" />;';
  const { unsettled, places } = await inspectCards({ 'broken.tsx': message + '\nconst missing = ;', 'good.tsx': message });
  assert.match(unsettled.join('\n'), /broken.tsx:4.*mend it and run this again/i);
  assert.deepEqual(places('reply-is-offered-first').map(one => [one.file, one.who]), [['broken.tsx', 'person']]);
});

test('a JSX spread allows whitespace and comments but a string is no spread', async () => {
  const { places } = await inspectCards({
    'space.tsx': 'export const a = <Cards { ...base} />;',
    'comment.tsx': 'export const a = <Cards {/* props */ ...base} />;',
    'break.tsx': 'export const a = <Cards {\n...base} />;',
    'label.tsx': plainCards.replace('"Cars"', '"{..."'),
  });
  assert.deepEqual(places(cardKey).map(one => one.file).sort(), ['break.tsx', 'comment.tsx', 'space.tsx']);
});

test('props outside a tag are reviewed when another statement in the file mentions the option', async () => {
  const code = 'export const props: CardsProps = base;';
  const { places } = await inspectCards({ 'picked.tsx': code + '\nexport const handlers = { onPick: () => {} };' });
  assert.deepEqual(places(cardKey).map(one => [one.file, one.who]), [['picked.tsx', 'person']]);
});

test('props outside a tag are quiet if the app never names the option', async () => {
  const { places } = await inspectCards({ 'quiet.tsx': 'export const props: CardsProps = base;' });
  assert.deepEqual(places(cardKey), []);
});

test('props outside a tag are reviewed when another module supplies the option on the tag', async () => {
  const { places, unsettled } = await inspectCards({
    'props.ts': "export const props: CardsProps = { shown: [], fields: [], title: undefined, label: 'Cars' };",
    'view.tsx': "import { props } from './props.ts'; export const a = <Cards {...props} onPick={() => {}} />;",
    'quiet.tsx': plainCards,
  });
  assert.deepEqual(unsettled, []);
  assert.deepEqual(places(cardKey).map(({ file, who, why }) => [file, who, why]),
    [['props.ts', 'person', 'the option may be supplied separately']]);
});

test('props outside a tag ignore the vendored kit and non-code files', async () => {
  const lines = new Map([
    ['checked-with.toml', 'commit = "8843f56"\nmoonglass = "0.252.0"\nat = "vendor/kit"\n# onPick'],
    ['tsconfig.json', JSON.stringify({ compilerOptions: { ...JSON.parse(config).compilerOptions, jsx: 'preserve' } })],
    ['props.ts', `import type { CardsProps } from './vendor/kit/src/preact/gallery.tsx';
export const props: CardsProps = { shown: [], fields: [], title: undefined, label: 'Cars' };`],
    ['vendor/kit/src/other.ts', 'export const onPick = true;'],
    ['style.css', '.onPick {}'],
    ['data.json', '{"onPick": true}'],
    ['index.html', '<p>onPick</p>'],
  ]);
  const quiet = await cardFindings(lines);
  assert.deepEqual(quiet.unsettled, []);
  assert.deepEqual(quiet.places(cardKey), []);
  lines.set('vendor/kit-extra/handlers.cjs', 'exports.onPick = () => {};');
  assert.deepEqual((await cardFindings(lines)).places(cardKey).map(one => one.file), ['props.ts']);
});

test('props outside a tag that take in others are reviewed, though the option is named in no line of the file', async () => {
  const { places } = await inspectCards({
    'tight.tsx': 'export const props: CardsProps = {...base};',
    'space.tsx': 'export const props: CardsProps = { ...base };',
    'comment.tsx': 'export const props: CardsProps = { /* from elsewhere */ ...base };',
    'made.tsx': 'export function made(): CardsProps {\n  return { ...base };\n}',
    'words.tsx': "export const props: CardsProps = { shown: [], fields: [], title: undefined, label: '{...base}' };",
    'apart.tsx': 'export const other = { ...base };\nexport const props: CardsProps = base;',
  });
  assert.deepEqual(places(cardKey).map(one => [one.file, one.who]).sort(), ['comment.tsx', 'made.tsx', 'space.tsx', 'tight.tsx'].map(file => [file, 'person']));
});

test('parser failure leaves a component for a person even when a declaration looks static', async () => {
  const { places, unsettled } = await inspectCards({ 'cards.tsx': plainCards }, () => { throw new Error('parser unavailable'); });
  assert.deepEqual(places(cardList).map(one => one.who), ['person']);
  assert.match(unsettled.join('\n'), /could not be parsed.*parser unavailable/);
});

test('after moving an import the report says when to change the app’s copy or pin', () => {
  const result = { changes: [], unsettled: [], written: [{ file: 'app.ts', line: 1, before: 'old', after: 'new', id: 'move' }] };
  const { version } = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
  assert.ok(update.report(result).includes(`copy or pin of moon glass to ${version} before running the type check`));
  assert.doesNotMatch(update.report({ ...result, written: [] }), /copy or pin/);
});
