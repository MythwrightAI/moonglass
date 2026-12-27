// A note about one part is listed only for apps that use that part (moonglass-380).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const script = async (name: string): Promise<unknown> => import(new URL(`../scripts/${name}`, import.meta.url).href);
type Said = { unsettled: string[]; changes: { id: string; whole: boolean; places: { file: string; line: number }[] }[] };
const command = (await script('update.mjs')) as {
  look: (folder: string, options: object) => Promise<Said>;
  leftOf: (said: Said) => { id: string }[];
};
const kit = (await script('updates.mjs')) as { faultsOf: (updates: unknown[], versions: string[]) => string[] };
const versions = [...readFileSync(join(root, 'CHANGELOG.md'), 'utf8').matchAll(/^## (\d+\.\d+\.\d+) /gm)].map((one) => one[1]!);

/** What an app of one page hears, counted from 0.342.0, with what it has settled. */
async function heard(body: string, settled = '') {
  const lines = new Map([
    ['tsconfig.json', readFileSync(join(root, 'updates/kept/tsconfig.json'), 'utf8')],
    ['checked-with.toml', `at = "moonglass"\n[settled]\n${settled}`],
    ['page.tsx', `import { mac } from 'moonglass/preact/index.ts';\nexport const word = String(mac);\n${body}\n`],
  ]);
  // No option is asked of the compiler: the words are what is tried.
  const said = await command.look(root, { by: '0.341.0', lines, mended: new Set() });
  const told = said.changes.filter((one) => one.whole || one.places.length);
  return { said, ids: new Set(told.map((one) => one.id)), of: (id: string) => told.find((one) => one.id === id) };
}

/** A part by its name alone, so that the line is right whatever the part asks. */
const written = (...names: string[]) => names.map((name) => `declare const ${name}: () => null;\nexport const a${name} = <${name} />;`).join('\n');

const DIAGRAMS = ['diagram-arrow-words', 'code-and-diagrams-fade', 'diagram-words-at-their-middle', 'diagram-margins', 'diagram-fit'];

test('an app with no diagram hears nothing of diagrams', async () => {
  const { ids } = await heard('');
  assert.deepEqual(DIAGRAMS.filter((id) => ids.has(id)), []);
  assert.ok(ids.has('scroll-bars'), 'what every app meets is still said');
});

test('an app with a diagram is shown its file and line for each note on diagrams', async () => {
  const { of } = await heard(written('DiagramView'));
  for (const id of DIAGRAMS) assert.deepEqual(of(id)?.places.map((one) => [one.file, one.line]), [['page.tsx', 4]], id);
});

test('an app with only TableViews is still shown each note about what stands inside it', async () => {
  const { of } = await heard(written('TableViews'));
  for (const id of ['alternate-table-rows', 'outside-text-in-fields', 'view-tab-hover-ink', 'cell-mark-by-key', 'fold-table-groups', 'calendar-actions', 'table-filter-values', 'pressed-line-keys', 'slipped-press-open', 'keys-wait-for-a-cell', 'late-answer-leaves-the-keyboard'])
    assert.equal(of(id)?.places.length, 1, id);
});

test('a table that a view names by its kind is one too, and a template is heard of where it shows the change', async () => {
  const table = await heard("export const view = { kind: 'table' };");
  for (const id of ['alternate-table-rows', 'keys-wait-for-a-cell']) assert.ok(table.ids.has(id), id);
  const template = await heard('declare const mountTemplate: () => void;\nmountTemplate();');
  for (const id of ['narrow-playback', 'template-frame-size', 'dock-opened-narrow', 'image-fits-canvas', 'outside-text-in-fields']) assert.ok(template.ids.has(id), id);
});

test('a choice settled by its id stays settled where the note now finds its places', async () => {
  const before = await heard(written('TableViews'));
  assert.ok(command.leftOf(before.said).some((one) => one.id === 'table-filter-values'));
  const after = await heard(written('TableViews'), '"table-filter-values" = "the new"\n');
  assert.deepEqual(command.leftOf(after.said).filter((one) => one.id === 'table-filter-values'), []);
});

test('an outline that may choose several is still found where its options are spread', async () => {
  const outline = 'declare const Outline: (props: { several?: boolean; label?: string }) => null;\n';
  assert.ok((await heard(`${outline}export const a = (props: object) => <Outline {...props} />;`)).ids.has('plain-arrow-ends-a-choice'));
  assert.ok((await heard(`${outline}export const a = <Outline several />;`)).ids.has('plain-arrow-ends-a-choice'));
  assert.ok(!(await heard(`${outline}export const a = <Outline label="One" />;`)).ids.has('plain-arrow-ends-a-choice'));
});

const note = (says: string, whole: unknown) => kit.faultsOf([{ file: '0.99999.0.json', version: '0.99999.0', changes: [{ id: 'made-up', kind: 'looks', says, typescript: { find: { whole } } }] }], ['0.99999.0', ...versions]);

test('a note that names a part and says it is of the whole app is refused, and the part named', () => {
  assert.deepEqual(note('A DiagramView is drawn anew.', true), ['updates/0.99999.0.json: made-up: it names DiagramView and is of the whole app: find it by the part, or say in find.whole why every app meets it']);
});

test('a sentence in place of true says why every app meets it, and passes', () => {
  assert.deepEqual(note('A DiagramView is drawn anew.', 'Every page of the kit draws one.'), []);
});

test('a note that names no part may be of the whole app', () => {
  assert.deepEqual(note('Scroll bars are thinner, in DiagramViews too.', true), []);
});

test('an empty sentence, and anything else in its place, is refused', () => {
  for (const whole of ['', ' ', false, 1, []]) assert.ok(note('Scroll bars are thinner.', whole).includes('updates/0.99999.0.json: made-up: find.whole is true, or a sentence saying why every app meets it'), JSON.stringify(whole));
});
