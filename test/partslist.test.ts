import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Part } from '../src/core/parts.ts';
import { askedWords, findParts } from '../src/core/parts.ts';
import { ASKED, HELD_OUT } from './partsasked.ts';

const PARTS = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'docs', 'parts.json'), 'utf8')) as Part[];

/** The askings the first three parts found do not answer, or that are answered where nothing does it. */
const missed = (askings: typeof ASKED) =>
  askings.flatMap(([asked, wanted]) => {
    const found = findParts(PARTS, asked, 3).map((one) => one.name);
    return (wanted.length ? found.some((one) => wanted.includes(one)) : !found.length) ? [] : [`${asked}: ${found.join(', ') || 'nothing'}`];
  });

test('asked in a person’s words, the part that does it is among the first three, and where none does none is found', () => {
  // Known and left: a viewer plays a video, and half of what is asked is enough.
  assert.deepEqual(missed(ASKED), ['video call: Viewer']);
  assert.deepEqual(missed(HELD_OUT), []);
});

test('every part says what it is for, what it is given, and how it is used', () => {
  assert.ok(PARTS.length > 170);
  for (const one of PARTS) {
    assert.ok(one.for && !/\*\/|@panel/.test(one.for), one.name);
    assert.ok(one.use.startsWith(`<${one.name}`), one.name);
    assert.ok(one.given.length + one.gives.length > 0, `${one.name} is given nothing: its options could not be read`);
  }
});

test('what a part is given is told from what it tells the app, with what must be given and what is said of each', () => {
  const drawer = PARTS.find((one) => one.name === 'ViewDrawer')!;
  assert.deepEqual(drawer.gives.map((one) => one.name), ['onClose', 'onSize']);
  assert.deepEqual(drawer.given.filter((one) => one.needed).map((one) => one.name), ['at', 'label']);
  assert.match(drawer.given.find((one) => one.name === 'edge')!.says!, /^The edge it stands at/);
  // Options had through another part's: what `AppDrawer` takes of a `Drawer`, less what the registry says.
  const app = PARTS.find((one) => one.name === 'AppDrawer')!;
  assert.ok(app.given.some((one) => one.name === 'header') && !app.given.some((one) => one.name === 'side') && app.given.some((one) => one.name === 'drawers'));
});

test('the words that count are those a part could be told by, each once and without its ending', () => {
  assert.deepEqual(askedWords('Show me some rows on the calendar, and a row'), ['row', 'calendar']);
  assert.deepEqual(askedWords('a kanban of choices'), ['board', 'choos']);
  assert.deepEqual(findParts(PARTS, 'something for my app'), []);
});

test('of two that do it as well, the one ready as a panel is first', () => {
  const part = (name: string, panel?: true): Part => ({ name, for: 'Rows in a table.', ...(panel ? { panel } : {}), file: '', given: [], gives: [], use: '' });
  assert.deepEqual(findParts([part('Aaa'), part('Bbb', true)], 'table rows').map((one) => one.name), ['Bbb', 'Aaa']);
});
