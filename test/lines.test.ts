import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineAtFirst, lineSaid, lineStep, linesOf, pressable } from '../src/core/lines.ts';
import type { SettingGroup } from '../src/core/lines.ts';

const press = () => {};
const groups: SettingGroup[] = [
  { id: 'a', heading: 'Rows', lines: [{ id: 'who', label: 'Who writes them', value: 'Everybody', opens: true, press }, { id: 'kept', label: 'Kept since 3 May' }] },
  { id: 'b', heading: 'Danger', lines: [{ id: 'csv', label: 'Export as CSV', press, disabled: 'Nothing to export yet.' }, { id: 'remove', label: 'Remove', tone: 'error', press }] },
];
const lines = linesOf(groups);

test('the lines of every group are walked in order, a line of words only or one disabled not pressable', () => {
  assert.deepEqual(lines.map((one) => one.id), ['who', 'kept', 'csv', 'remove']);
  assert.deepEqual(lines.map(pressable), [true, false, false, true]);
});

test('the arrows pass over the lines that are words only or disabled, and stay at either end', () => {
  assert.equal(lineStep(lines, 0, 'down'), 3);
  assert.equal(lineStep(lines, 3, 'down'), 3);
  assert.equal(lineStep(lines, 3, 'up'), 0);
  assert.equal(lineStep(lines, 0, 'up'), 0);
  assert.equal(lineStep(lines, 3, 'home'), 0);
  assert.equal(lineStep(lines, 0, 'end'), 3);
  assert.equal(lineStep([{ id: 'x', label: 'Words' }], 0, 'down'), 0);
});

test('the keys rest first on the line asked for where it may be pressed, else the first that may', () => {
  assert.equal(lineAtFirst(lines, 'remove'), 3);
  assert.equal(lineAtFirst(lines, 'kept'), 0);
  assert.equal(lineAtFirst(lines, null), 0);
  assert.equal(lineAtFirst([{ id: 'x', label: 'Words' }], null), -1);
});

test('a line is said with its value in words and why it may not be pressed', () => {
  assert.equal(lineSaid(lines[0]!), 'Who writes them, Everybody');
  assert.equal(lineSaid(lines[2]!), 'Export as CSV, Nothing to export yet.');
});
