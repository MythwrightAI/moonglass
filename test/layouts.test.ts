import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardFields, cardStep, colourOf, columnsIn, dateField, dateMoved, dayOf, dayStep, LAYOUT_SAYS, LAYOUTS, linesInSight, linesOf, monthDays, monthSaid, rowsByDay, titleField } from '../src/core/layouts.ts';
import type { Shown } from '../src/core/views.ts';
import { viewedFields, viewedSource } from '../src/core/views.ts';
import type { Field, Row, TableSource } from '../src/core/windowed.ts';

const fields: Field[] = [
  { id: 'order', name: 'Order' },
  { id: 'state', name: 'State' },
  { id: 'due', name: 'Due', kind: 'date' },
];
const rows: Row[] = [
  { order: 'SO-1', state: 'Shipped', due: '2027-01-04' },
  { order: 'SO-2', state: 'On hold', due: '2027-01-04' },
  { order: 'SO-3', state: 'Queued', due: '2027-01-31' },
  { order: 'SO-4', state: 'Queued', due: null },
];
const shownOf = (list: readonly Row[]): Shown[] => list.map((row, at) => ({ at, row }));

test('a row takes the colour of the first rule it keeps to, or none', () => {
  const colours = [
    { rule: { field: 'state', op: 'is' as const, value: 'Shipped' }, colour: 'green' as const },
    { rule: { field: 'state', op: 'is not' as const, value: 'Queued' }, colour: 'orange' as const },
  ];
  assert.deepEqual(rows.map((one) => colourOf(one, colours)), ['green', 'orange', null, null]);
  assert.equal(colourOf(rows[0]!, undefined), null);
});

test('a card is titled by the field asked for or the first; a calendar places by the date asked for or the first', () => {
  assert.equal(titleField(fields, 'state')?.id, 'state');
  assert.equal(titleField(fields, 'nothing')?.id, 'order');
  assert.equal(dateField(fields)?.id, 'due');
  assert.equal(dateField(fields, 'order')?.id, 'order', 'the field asked for, its cells read as dates where they are');
  assert.equal(dateField([{ id: 'a', name: 'A' }]), undefined);
});

test('cards fill lines across the width, a band a line of its own, each line placed under the one before', () => {
  assert.equal(columnsIn(1000, 220, 12), 4);
  assert.equal(columnsIn(100, 220, 12), 1, 'one at the least');
  const shown: Shown[] = [{ band: 'Queued', count: 3 }, ...shownOf(rows.slice(0, 3)), { band: 'Shipped', count: 1 }, { at: 3, row: rows[3]! }];
  const lines = linesOf(shown, 2, 150, 32);
  assert.deepEqual(lines.map((one) => ('band' in one ? one.band : one.cards)), ['Queued · 3', [1, 2], [3], 'Shipped · 1', [5]]);
  assert.deepEqual(lines.map((one) => one.top), [0, 32, 182, 332, 364]);
});

test('only the lines in sight are drawn, and a few each way', () => {
  const lines = linesOf(shownOf(Array.from({ length: 1000 }, () => ({}))), 4, 150, 32);
  assert.equal(lines.length, 250);
  assert.deepEqual(linesInSight(lines, 0, 600, 0), { first: 0, last: 4 });
  assert.deepEqual(linesInSight(lines, 15_000, 600, 2), { first: 98, last: 106 });
});

test('the arrows go across a gallery’s cards, line to line, keeping their place across', () => {
  const lines = linesOf([{ band: 'A', count: 3 }, ...shownOf(rows.slice(0, 3)), { band: 'B', count: 1 }, { at: 3, row: rows[3]! }], 2, 150, 32);
  assert.equal(cardStep(lines, 2, 'ArrowRight'), 3);
  assert.equal(cardStep(lines, 3, 'ArrowRight'), 5, 'past the band to the next card');
  assert.equal(cardStep(lines, 2, 'ArrowDown'), 3);
  assert.equal(cardStep(lines, 3, 'ArrowUp'), 1);
  assert.equal(cardStep(lines, 3, 'ArrowDown'), 5);
  assert.equal(cardStep(lines, 1, 'ArrowUp'), null);
  assert.equal(cardStep(lines, 1, 'End'), 5);
});

test('a month is six weeks from the Monday on or before its first, said as a person reads it', () => {
  const days = monthDays('2027-01-15');
  assert.equal(days.length, 42);
  assert.deepEqual(days[0], { date: '2026-12-28', day: 28, inMonth: false });
  assert.deepEqual(days[4], { date: '2027-01-01', day: 1, inMonth: true });
  assert.equal(days.filter((one) => one.inMonth).length, 31);
  assert.equal(monthSaid('2027-01-15'), 'January 2027');
});

test('a month of only the weeks it touches is four, five or six weeks from the Monday on or before its first', () => {
  assert.equal(monthDays('2026-12-14', 'touched').length, 35);
  assert.deepEqual(monthDays('2026-12-14', 'touched').at(-1), { date: '2027-01-03', day: 3, inMonth: false });
  assert.equal(monthDays('2027-02-01', 'touched').length, 28);
  assert.equal(monthDays('2026-08-01', 'touched').length, 42);
});

test('rows are placed on their day; one without a date is left out', () => {
  const days = rowsByDay(shownOf(rows), 'due');
  assert.deepEqual([...days], [['2027-01-04', [0, 1]], ['2027-01-31', [2]]]);
});

test('a row is placed by a moment on the day it is here, as by a date written as words (gap 176)', () => {
  const noon = new Date(2027, 0, 4, 12, 30).getTime();
  assert.equal(dayOf('2027-01-04'), '2027-01-04');
  assert.equal(dayOf(noon), '2027-01-04');
  assert.equal(dayOf(new Date(2027, 0, 31, 23, 59).toISOString()), '2027-01-31');
  assert.equal(dayOf('soon'), null);
  assert.equal(dayOf(0), null);
  const made = shownOf([{ id: 'a', made: noon }, { id: 'b', made: null }, { id: 'c', made: new Date(2027, 0, 5, 1).getTime() }] as never);
  assert.deepEqual([...rowsByDay(made, 'made')], [['2027-01-04', [0]], ['2027-01-05', [2]]]);
  assert.equal(dateField([{ id: 'made', name: 'Made', kind: 'time' }] as never)?.id, 'made');
});

test('the keys move a day, a week, and a month, a month keeping its day where it can', () => {
  assert.equal(dayStep('2027-01-31', 'ArrowRight'), '2027-02-01');
  assert.equal(dayStep('2027-01-03', 'ArrowUp'), '2026-12-27');
  assert.equal(dayStep('2027-01-31', 'PageDown'), '2027-02-28');
  assert.equal(dayStep('2027-03-15', 'PageUp'), '2027-02-15');
  assert.equal(dateMoved('2027-12-31', 1), '2028-01-01');
  assert.equal(dayStep('2027-01-01', 'x'), null);
});

test('a viewed source colours its rows by the view’s rules, bands none', () => {
  const source: TableSource = { fields, count: () => rows.length, read: (a, b) => rows.slice(a, b) };
  const viewed = viewedSource(source, { id: 'v', name: 'V', shared: false, group: 'state', colours: [{ rule: { field: 'state', op: 'is', value: 'Queued' }, colour: 'blue' }] });
  const said = Array.from({ length: viewed.count() }, (_, i) => viewed.colourAt(i));
  assert.deepEqual(said, [null, null, null, null, null, 'blue', 'blue'], 'bands On hold, Queued, Shipped each lead their rows');
});

test('every kind of view the kit has says what it is for, in a sentence of its own (moonglass-224)', () => {
  const said = LAYOUTS.map((one) => LAYOUT_SAYS[one]);
  assert.ok(said.every((one) => /^[A-Z].+\.$/.test(one)), said.join(' '));
  assert.equal(new Set(said).size, LAYOUTS.length);
});

test('cards take the first other text and the visible tags in view order, leaving dates and numbers out', () => {
  const all: Field[] = [
    ...fields, { id: 'note', name: 'Note', kind: 'text' }, { id: 'qty', name: 'Quantity', kind: 'number' },
    { id: 'stage', name: 'Stage', options: ['New'] }, { id: 'labels', name: 'Labels', cardTags: 'list' },
    { id: 'owner', name: 'Owner', cardTags: id => ({ id, name: id }) }, { id: 'refs', name: 'Parts', kind: 'link' },
    { id: 'hidden', name: 'Hidden', kind: 'choice' },
  ];
  const visible = viewedFields(all, { id: 'v', name: 'View', shared: false, order: ['refs', 'note'], hidden: ['hidden'] });
  const { words, tags } = cardFields(visible, fields[0]);
  assert.equal(words?.id, 'note');
  assert.deepEqual(tags.map(one => one.id), ['refs', 'stage', 'labels', 'owner']);
  assert.equal(cardFields(fields, fields[0]).words?.id, 'state');
  assert.deepEqual(cardFields(tags, tags[0]), { words: undefined, tags: tags.slice(1) });
});

test('measured lines place the next band below the tallest card and keep estimates for unseen lines', () => {
  const shown: Shown[] = [...shownOf(rows), { band: 'More', count: 0 }];
  assert.deepEqual(linesOf(shown, 2, 108, 34, 34, new Map([[0, 151]])).map(one => one.top), [0, 151, 259]);
});
