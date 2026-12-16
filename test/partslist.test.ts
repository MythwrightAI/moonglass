import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Part } from '../src/core/parts.ts';
import { askedWords, findParts } from '../src/core/parts.ts';
import type { Asking } from './partsasked.ts';
import { FIRST, SECOND } from './partsasked.ts';

const PARTS = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'docs', 'parts.json'), 'utf8')) as Part[];

/** How a set of askings is answered: how many find a part that does it among the five, and how many are told falsely that one does. */
function score(askings: readonly Asking[]) {
  const found = askings.map(([asked, wanted]) => ({ asked, wanted, got: findParts(PARTS, asked) }));
  const answered = found.filter((one) => one.wanted.length);
  return {
    of: answered.length,
    found: answered.filter((one) => one.got.some((each) => one.wanted.includes(each.part.name))).length,
    none: found.filter((one) => !one.wanted.length).length,
    false: found.filter((one) => !one.wanted.length && one.got.some((each) => each.does)).length,
  };
}

test('what agents asked of the list, in their own words, finds a part that does it, and few are told falsely that one does', () => {
  // Floors, as it stands; both sets have been used to better the list, so they say nothing of askings yet to come. The
  // second found 43 of 56 as it was first asked (2026-12-15), before anything was changed for it.
  const [first, second] = [score(FIRST), score(SECOND)];
  assert.ok(first.found >= 74 && first.of === 75 && first.false <= 5, JSON.stringify(first));
  assert.ok(second.found >= 54 && second.of === 56 && second.false <= 1, JSON.stringify(second));
});

test('a part near what was asked says which words it says nothing of, and is never said to do it', () => {
  const mixer = findParts(PARTS, 'an audio mixer with faders');
  assert.ok(mixer.length > 0 && mixer.every((one) => !one.does), JSON.stringify(mixer.map((one) => one.part.name)));
  assert.deepEqual(mixer[0]!.lacks, ['mixer', 'faders']);
  assert.deepEqual(findParts(PARTS, 'a barcode scanner'), []);
});

test('a piece other parts are made with is found by its name alone', () => {
  assert.ok(!findParts(PARTS, 'a bar of tools over a plot').some((one) => one.part.helper));
  assert.equal(findParts(PARTS, 'PlotBar')[0]?.part.name, 'PlotBar');
});

test('every part says what it is for, what it is given, and how it is used', () => {
  assert.ok(PARTS.length > 170);
  for (const one of PARTS) {
    assert.ok(one.for && !/\*\/|@(panel|also|not|helper)/.test(one.for + (one.more ?? '')), one.name);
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
  assert.deepEqual(findParts([part('Aaa'), part('Bbb', true)], 'table rows').map((one) => one.part.name), ['Bbb', 'Aaa']);
});
