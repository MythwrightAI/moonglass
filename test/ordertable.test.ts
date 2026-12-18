// A table's cells, heads and column menu as the classic client draws them (moonglass-209): the rules, and what the sheets and
// the looks say. How they look is test/ordertable.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { choiceTone, tagTone } from '../src/core/tone.ts';
import { placedBeside, viewedFields } from '../src/core/views.ts';
import type { Field } from '../src/core/windowed.ts';
import { columnWidths } from '../src/core/windowed.ts';
import { GLYPH_NAMES } from '../src/preact/glyphpaths.ts';
import { TABLE_LOOKS } from '../src/preact/tablelook.ts';

const sheet = (name: string) => readFileSync(join(import.meta.dirname, '../src/styles', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const fields: Field[] = [{ id: 'title', name: 'Title' }, { id: 'stage', name: 'Stage', kind: 'choice' }, { id: 'due', name: 'Due', width: 116 }];

test('a choice is drawn in the tone its name comes to, or the one the app says, the same wherever it is drawn', () => {
  assert.equal(choiceTone(undefined, 'paid'), tagTone('paid'));
  assert.deepEqual(['new', 'paid', 'sent', 'returned'].map((one) => choiceTone(undefined, one)), [7, 6, 8, 1], 'the tones the classic client gives these');
  assert.equal(choiceTone({ paid: 3 }, 'paid'), 3);
  assert.equal(choiceTone({ paid: 'sent' }, 'paid'), tagTone('sent'), 'a name stands for its own tone');
  assert.equal(choiceTone({ paid: 3 }, 'new'), tagTone('new'));
});

test('a column as wide as it was made, else as its field says, else the title the widest', () => {
  assert.deepEqual(columnWidths(fields, {}, TABLE_LOOKS.grid.widths), [420, 130, 116]);
  assert.deepEqual(columnWidths(fields, { stage: 90 }, TABLE_LOOKS.grid.widths), [420, 90, 116]);
  assert.deepEqual(columnWidths(fields, {}, TABLE_LOOKS.sheet.widths), [140, 140, 116], 'a sheet as it was');
  const turned = [fields[1]!, fields[0]!];
  assert.deepEqual(columnWidths(turned, { title: 300 }, TABLE_LOOKS.sheet.widths), [140, 300], 'a width goes with its column where it is moved');
});

test('a column made beside another stands there in the view, at either side, and its place among the rest is kept', () => {
  const order = ['title', 'stage', 'due'];
  assert.deepEqual(placedBeside(order, 'weight', 'stage', 'left'), ['title', 'weight', 'stage', 'due']);
  assert.deepEqual(placedBeside(order, 'weight', 'stage', 'right'), ['title', 'stage', 'weight', 'due']);
  assert.deepEqual(placedBeside(order, 'due', 'title', 'left'), ['due', 'title', 'stage'], 'one there already goes there');
  assert.deepEqual(placedBeside(order, 'weight', 'gone', 'left'), ['title', 'stage', 'due', 'weight']);
  const made = [...fields, { id: 'weight', name: 'Weight' }];
  const view = { id: 'all', name: 'All', shared: true, order: placedBeside(order, 'weight', 'due', 'left') };
  assert.deepEqual(viewedFields(made, view).map((one) => one.id), ['title', 'stage', 'weight', 'due']);
});

test('in a grid and a list numbers are in the words’ letters from the left and choices are tags; a sheet is as it was', () => {
  for (const look of ['grid', 'list'] as const) assert.deepEqual([TABLE_LOOKS[look].figures, TABLE_LOOKS[look].tags], ['words', true], look);
  assert.deepEqual([TABLE_LOOKS.sheet.figures, TABLE_LOOKS.sheet.tags], ['apart', false]);
  const table = sheet('table.css');
  const rule = /\.mg-table\[data-figures='words'\] \.mg-number:not\(\.mg-frozen\) \{([^}]*)\}/.exec(table)?.[1] ?? '';
  assert.match(rule, /justify-content:\s*flex-start/);
  assert.match(rule, /font-family:\s*inherit/);
  assert.match(rule, /font-size:\s*inherit/);
});

test('words longer than their column end in three dots, in a cell and a head', () => {
  const rule = /\.mg-cell-words \{([^}]*)\}/.exec(sheet('table.css'))?.[1] ?? '';
  for (const one of [/min-width:\s*0/, /overflow:\s*hidden/, /text-overflow:\s*ellipsis/]) assert.match(rule, one);
});

test('the column menu has the marks of the classic’s lines', () => {
  for (const one of ['insert-left', 'insert-right', 'sigma', 'freeze', 'funnel', 'column-type']) assert.ok(GLYPH_NAMES.includes(one), one);
});
