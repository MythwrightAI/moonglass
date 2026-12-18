import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { cellColourOf, colourOf, COLOURS, tintedSource } from '../src/core/layouts.ts';
import type { ColourRule } from '../src/core/layouts.ts';
import { drafted, viewedSource } from '../src/core/views.ts';
import type { View } from '../src/core/views.ts';
import type { Row } from '../src/core/windowed.ts';

const rows: Row[] = [
  { title: 'Order 1002', stage: 'paid', total: 18.5 },
  { title: 'Order 1003', stage: 'sent', total: 240 },
  { title: 'Order 1004', stage: 'returned', total: 12 },
];
const fields = [{ id: 'title', name: 'Title' }, { id: 'stage', name: 'Stage' }, { id: 'total', name: 'Total', kind: 'number' as const }];
const source = { fields, count: () => rows.length, read: (from: number, to: number) => rows.slice(from, to) };
const colours: ColourRule[] = [
  { rule: { field: 'stage', op: 'is', value: 'paid' }, colour: 'green', on: 'cell' },
  { rule: { field: 'total', op: '>', value: '100' }, colour: 'green', on: 'cell' },
  { rule: { field: 'stage', op: 'is', value: 'returned' }, colour: 'red' },
];
const view: View = { id: 'v', name: 'V', shared: true, colours };

test('a rule colours the whole row, as those already made do, or only the cell it looks at', () => {
  assert.deepEqual(rows.map((one) => colourOf(one, colours)), [null, null, 'red']);
  assert.deepEqual(rows.map((one) => fields.map((field) => cellColourOf(one, field.id, colours))), [[null, 'green', null], [null, null, 'green'], [null, null, null]]);
  assert.equal(cellColourOf(rows[0]!, 'stage', undefined), null);
});

test('where two rules fit the same cell, the first one counts', () => {
  const two: ColourRule[] = [{ rule: { field: 'total', op: '>', value: '100' }, colour: 'orange', on: 'cell' }, { rule: { field: 'total', op: '>', value: '200' }, colour: 'red', on: 'cell' }];
  assert.equal(cellColourOf(rows[1]!, 'total', two), 'orange');
});

test("a view's source says each, a band's line neither, and a rule turned from row to cell is a change to save", () => {
  const viewed = viewedSource(source, { ...view, group: 'stage' });
  const at = Array.from({ length: viewed.count() }, (_, index) => [viewed.bandAt(index) !== null, viewed.colourAt(index), viewed.cellColourAt(index, 'stage'), viewed.cellColourAt(index, 'total')]);
  assert.ok(at.filter(([band]) => band).every(([, row, stage, total]) => row === null && stage === null && total === null));
  assert.deepEqual(at.filter(([band]) => !band).map(([, ...said]) => said), [[null, 'green', null], [null, null, 'green'], ['red', null, null]]);
  assert.equal(drafted(view, { ...view, colours: colours.map((one) => ({ ...one, on: 'row' as const })) }), true);
});

test("an app's own answer stands in place of the view's rules, for a row and for a cell, and is asked of no band", () => {
  const asked: string[] = [];
  const tinted = tintedSource(viewedSource(source, { ...view, group: 'stage' }), (row, field) => {
    asked.push(String(row.title));
    if (!field) return row.stage === 'sent' ? 'blue' : null;
    return field.id === 'total' && Number(row.total) < 15 ? 'yellow' : undefined;
  });
  const said = Array.from({ length: tinted.count() }, (_, index) => [tinted.colourAt(index), tinted.cellColourAt(index, 'total'), tinted.cellColourAt(index, 'stage')]);
  assert.deepEqual(said.filter((one) => one.some(Boolean)), [['blue', null, null], [null, 'yellow', null]]);
  assert.ok(!asked.includes('undefined'));
  assert.equal(tinted.cellColourAt(1, 'no such column'), null);
});

test('in every look, dark and light, the words on a coloured ground are read easily', () => {
  const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const light = (of: number[]) => of.map((one) => one / 255).map((one) => (one <= 0.03928 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at]!, 0);
  const against = (a: number[], b: number[]) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  const folder = new URL('../src/styles/looks/', import.meta.url);
  let read = 0;
  for (const file of readdirSync(folder)) {
    const css = readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const said = (name: string) => new RegExp(`--mg-${name}: (#[0-9a-f]{6});`).exec(body!)?.[1];
      const [ground, text] = [said('bg'), said('text')];
      if (!ground || !text || !said('tint-red')) continue;
      read += 1;
      for (const colour of COLOURS) {
        const tint = rgb(said(`tint-${colour}`)!);
        const mixed = rgb(ground).map((one, at) => one + (tint[at]! - one) * 0.15);
        const ratio = against(rgb(text), mixed);
        assert.ok(ratio >= 4.5, `${file} ${selector!.trim()}: ${colour} ${ratio.toFixed(2)} to 1`);
      }
    }
  }
  assert.ok(read >= 8, `${read} looks read`);
});

test("Mythwright's looks have the classic's ground and bar", () => {
  const css = readFileSync(new URL('../src/styles/looks/mythwright.css', import.meta.url), 'utf8');
  assert.match(css, /--mg-tint-ground: 15%;/);
  assert.match(css, /--mg-tint-bar: 61%;/);
  assert.match(css, /--mg-tint-row-bar: 0px;/);
});
