import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterSave, answered, ask, canEdit, dayInWords, drafted, firstEditable, firstWritten, linkedIds, moveCell, nextEditable, readCell, sameCell, scrollAcross, shownCell, TABLE_BINDINGS, TABLE_COMMANDS, tableAction, tableKeys, tableKeysSaid, typedStart } from '../src/core/cells.ts';
import { heldRight } from '../src/preact/tablewidth.ts';
import { waysOf } from '../src/core/viewpick.ts';
import { ruleSaid } from '../src/core/views.ts';
import type { Field } from '../src/core/windowed.ts';
import { MoonGlass } from '../src/core/app.ts';
import type { Binding } from '../src/core/commands.ts';
import { dock, group } from '../src/core/dock.ts';

const name: Field = { id: 'name', name: 'Part', editable: true };
const qty: Field = { id: 'qty', name: 'Qty', kind: 'number', editable: true };
const station: Field = { id: 'station', name: 'Station', kind: 'choice', options: ['Frame', 'Paint'], editable: true };
const due: Field = { id: 'due', name: 'Due', kind: 'date', editable: true };
const checked: Field = { id: 'checked', name: 'Checked', kind: 'checkbox', editable: true };
const supplier: Field = { id: 'supplier', name: 'Supplier' };

test('Enter or F2 edits a cell; once editing, Enter saves and goes down, Tab right, Shift+Tab left and Esc leaves it', () => {
  const at = (press: string, editing: boolean) => tableAction(TABLE_BINDINGS, press, editing);
  assert.deepEqual([at('enter', false), at('f2', false), at('space', false), at('tab', false), at('shift+tab', false)], ['table.edit', 'table.edit', 'table.toggle', 'table.next', 'table.prev']);
  assert.deepEqual([at('enter', true), at('tab', true), at('shift+tab', true), at('escape', true)], ['table.save-down', 'table.save-right', 'table.save-left', 'table.cancel']);
  assert.deepEqual([at('up', false), at('down', false), at('left', false), at('right', false), at('home', false), at('end', false)], ['table.up', 'table.down', 'table.left', 'table.right', 'table.first', 'table.last']);
  assert.equal(at('up', true), null, 'the arrows move the caret in a cell being edited, not the cell');
  assert.equal(at('x', false), null, 'a letter is typing, which begins editing, not a command');
});

test("a person's own layer rebinds the table's keys, and one bound to nothing is unbound", () => {
  const own: Binding[] = [
    { keys: 'mod+enter', command: 'table.save-down', context: 'table-editing', layer: 'own' },
    { keys: 'f2', command: null, context: 'table', layer: 'own' },
  ];
  const bindings = [...TABLE_BINDINGS, ...own];
  assert.equal(tableAction(bindings, 'ctrl+enter', true), 'table.save-down');
  assert.equal(tableAction(bindings, 'meta+enter', true, true), 'table.save-down', 'mod is Command on a Mac');
  assert.equal(tableAction(bindings, 'f2', false), null);
  assert.equal(tableAction(bindings, 'enter', false), 'table.edit');
});

test('every table command has keys, and they read as a person reads them for a sheet', () => {
  const said = tableKeysSaid();
  assert.equal(said.length, TABLE_COMMANDS.length);
  assert.ok(said.every((one) => one.keys.length > 0));
  assert.deepEqual(said.find((one) => one.name.startsWith('Edit the cell'))!.keys, ['Enter', 'F2']);
  assert.deepEqual(said.find((one) => one.name === 'Leave the cell as it was')!.keys, ['Esc']);
  assert.deepEqual(said.find((one) => one.name === 'Save the cell and go left')!.keys, ['Shift+Tab']);
});

test('the keys move cell by cell, held to the table, Tab on to the next row, and a page at a time', () => {
  const at = { row: 2, col: 1 };
  assert.deepEqual(moveCell(at, 'table.up', 5, 3), { row: 1, col: 1 });
  assert.deepEqual(moveCell(at, 'table.right', 5, 3), { row: 2, col: 2 });
  assert.deepEqual(moveCell({ row: 0, col: 0 }, 'table.left', 5, 3), { row: 0, col: 0 });
  assert.deepEqual(moveCell({ row: 4, col: 0 }, 'table.down', 5, 3), { row: 4, col: 0 });
  assert.deepEqual(moveCell({ row: 2, col: 2 }, 'table.next', 5, 3), { row: 3, col: 0 });
  assert.deepEqual(moveCell({ row: 2, col: 0 }, 'table.prev', 5, 3), { row: 1, col: 2 });
  assert.equal(moveCell({ row: 4, col: 2 }, 'table.next', 5, 3), null, 'Tab from the last cell leaves the table');
  assert.deepEqual(moveCell(at, 'table.page-down', 100, 3, 10), { row: 12, col: 1 });
  assert.deepEqual(moveCell(at, 'table.last', 100, 3), { row: 99, col: 1 });
  assert.equal(moveCell(at, 'table.up', 0, 3), null);
});

test('saving goes down, right or left, and stays where it cannot', () => {
  assert.deepEqual(afterSave({ row: 1, col: 1 }, 'down', 4, 3), { row: 2, col: 1 });
  assert.deepEqual(afterSave({ row: 1, col: 2 }, 'right', 4, 3), { row: 2, col: 0 });
  assert.deepEqual(afterSave({ row: 1, col: 0 }, 'left', 4, 3), { row: 0, col: 2 });
  assert.deepEqual(afterSave({ row: 3, col: 1 }, 'down', 4, 3), { row: 3, col: 1 });
});

test('a column is edited only where it says so and the source takes changes, and the New row goes across those alone', () => {
  assert.equal(canEdit(name, true), true);
  assert.equal(canEdit(name, false), false);
  assert.equal(canEdit(supplier, true), false);
  const fields = [supplier, name, qty, supplier, checked];
  assert.equal(firstEditable(fields), 1);
  assert.equal(nextEditable(fields, 2, 1), 4);
  assert.equal(nextEditable(fields, 4, 1), null);
  assert.equal(nextEditable(fields, 1, -1), null);
  assert.deepEqual(drafted(drafted(null, name, 'Gearbox'), qty, 3), { name: 'Gearbox', qty: 3 });
});

test('what is written is read as its column holds it, and a sentence says why where it cannot be', () => {
  assert.deepEqual(readCell(name, 'Door, left'), { ok: true, value: 'Door, left' });
  assert.deepEqual(readCell(qty, ' 1,200.5 '), { ok: true, value: 1200.5 });
  assert.deepEqual(readCell(qty, ''), { ok: true, value: null });
  assert.deepEqual(readCell(qty, 'twelve'), { ok: false, why: 'Qty takes a number, as 12 or 3.5.' });
  assert.deepEqual(readCell(station, 'paint'), { ok: true, value: 'Paint' }, 'a choice is matched whatever its case');
  assert.deepEqual(readCell(station, 'Wheels'), { ok: false, why: 'Station is one of Frame, Paint.' });
  assert.deepEqual(readCell(due, '2027-02-28'), { ok: true, value: '2027-02-28' });
  assert.equal(readCell(due, '2027-02-30').ok, false, 'a day that is not in the calendar');
  assert.deepEqual(readCell(checked, true), { ok: true, value: true });
  assert.deepEqual([shownCell(checked, true), shownCell(checked, false), shownCell(qty, null), shownCell(qty, 4)], ['Yes', 'No', '', '4']);
  assert.ok(sameCell(undefined, null) && !sameCell(4, '4'));
});

test('typing on a cell begins a text or a number with the key, opens a choice at the option it begins, and ticks no box', () => {
  assert.equal(typedStart(name, 'G', 'Gearbox'), 'G');
  assert.equal(typedStart(qty, '7', 3), '7');
  assert.equal(typedStart(station, 'p', 'Frame'), 'Paint');
  assert.equal(typedStart(station, 'z', 'Frame'), 'Frame');
  assert.equal(typedStart(due, '2', '2027-01-01'), '2027-01-01');
  assert.equal(typedStart(checked, 'x', true), null);
});

test("the app's answer is yes, or no with its sentence, whether said at once, later or by throwing", async () => {
  assert.deepEqual(answered(undefined), { ok: true });
  assert.deepEqual(answered(true), { ok: true });
  assert.deepEqual(answered('A part needs a name.'), { ok: false, why: 'A part needs a name.' });
  assert.deepEqual(answered(false), { ok: false, why: 'That change was not taken.' });
  assert.deepEqual(await ask(() => Promise.resolve('Not today.')), { ok: false, why: 'Not today.' });
  assert.deepEqual(await ask(() => Promise.reject(new Error('The server is away; try again in a moment.'))), { ok: false, why: 'The server is away; try again in a moment.' });
  assert.deepEqual(
    await ask(() => {
      throw new Error('Refused.');
    }),
    { ok: false, why: 'Refused.' },
  );
  assert.deepEqual(await ask(() => Promise.resolve()), { ok: true });
});

test('a column out of sight is scrolled to beside the frozen column', () => {
  const widths = [100, 100, 100, 100];
  assert.equal(scrollAcross(0, widths, 64, 0, 300), null);
  assert.equal(scrollAcross(3, widths, 64, 0, 300), 400 - 236);
  assert.equal(scrollAcross(0, widths, 64, 150, 300), 0);
});

test('a column is scrolled clear of what is held at the right edge', () => {
  const widths = [100, 100, 100, 100];
  // 300 px less the frozen 64 and the 40 held: 196 px are free.
  const held = { right: 40, fade: 0 };
  assert.equal(scrollAcross(3, widths, 64, 0, 300, held), 400 - 196);
  assert.equal(scrollAcross(1, widths, 64, 0, 300, held), 200 - 196);
  assert.equal(scrollAcross(0, widths, 64, 0, 300, held), null);
});

test('a column reached by the keys stands clear of the fade too, and one pressed only of what is held', () => {
  const widths = [100, 100, 100, 100];
  assert.equal(scrollAcross(3, widths, 64, 0, 300, { right: 40, fade: 28 }), 400 + 28 - 196);
  assert.equal(scrollAcross(3, widths, 64, 0, 300, { right: 40, fade: 28, by: 'press' }), 400 - 196);
  assert.equal(scrollAcross(3, widths, 64, 204, 300, { right: 40, fade: 28, by: 'write' }), null);
  // Nothing held: the fade is at the edge itself.
  assert.equal(scrollAcross(3, widths, 64, 0, 300, { fade: 28 }), 400 + 28 - 236);
  assert.equal(scrollAcross(1, widths, 64, 0, 300, { fade: 28 }), null);
});

test('a column wider than the room left is shown from its left edge, and a press does not move it', () => {
  const widths = [100, 300, 100];
  const held = { right: 40, fade: 28 };
  assert.equal(scrollAcross(1, widths, 64, 0, 300, held), 100);
  assert.equal(scrollAcross(1, widths, 64, 100, 300, held), null);
  assert.equal(scrollAcross(1, widths, 64, 0, 300, { ...held, by: 'press' }), null);
  assert.equal(scrollAcross(1, widths, 64, 250, 300, { ...held, by: 'press' }), null);
  // One that fits the room but not the room and the fade is shown from its left edge too.
  assert.equal(scrollAcross(1, [100, 180], 64, 0, 300, held), 100);
  // Writing shows its beginning, but leaves it where 60 px or more of its beginning are in sight.
  assert.equal(scrollAcross(1, widths, 64, 250, 300, { ...held, by: 'write' }), 100);
  assert.equal(scrollAcross(1, widths, 64, 0, 300, { ...held, by: 'write' }), null);
  assert.equal(scrollAcross(1, widths, 64, 0, 264, { ...held, by: 'write' }), null);
  assert.equal(scrollAcross(1, widths, 64, 0, 263, { ...held, by: 'write' }), 100);
});

test('a table that fits never scrolls, and one with no room left is left as it is', () => {
  const widths = [100, 100];
  for (const by of ['keys', 'press', 'write'] as const) {
    assert.equal(scrollAcross(0, widths, 64, 0, 600, { right: 40, fade: 28, by }), null);
    assert.equal(scrollAcross(1, widths, 64, 0, 600, { right: 40, fade: 28, by }), null);
    assert.equal(scrollAcross(1, widths, 64, 0, 100, { right: 40, fade: 28, by }), null);
  }
});

test('what is held at the right is the + and the tools and menu where those are pinned', () => {
  const laid = { number: 0, fill: true, add: true, tools: 2, menu: true, pinned: false };
  assert.equal(heldRight(laid), 40);
  assert.equal(heldRight({ ...laid, pinned: true }), 40 + 64 + 36);
  assert.equal(heldRight({ ...laid, add: false, pinned: true, menu: false }), 64);
  assert.equal(heldRight({ ...laid, add: false }), 0);
});

test("the table's commands are the app's while a table is drawn, act on the table that has the keyboard, and go with the last", () => {
  const app = new MoonGlass(dock(group('main', [])));
  const one = tableKeys(app);
  const two = tableKeys(app);
  assert.ok(app.commands.has('table.edit') && app.contexts.has('table-editing'));
  assert.deepEqual(app.unreachable().filter((command) => command.id.startsWith('table.')), [], 'every one has keys');
  const heard: string[] = [];
  assert.equal(app.run('table.down'), false, 'with no table that had the keyboard, nothing is done');
  two.activate((command) => (heard.push(command), true));
  assert.equal(app.run('table.down'), true);
  assert.deepEqual(heard, ['table.down']);
  two.release();
  assert.equal(app.run('table.down'), false);
  assert.ok(app.commands.has('table.edit'), 'still there while a table is drawn');
  one.release();
  one.release();
  assert.ok(!app.commands.has('table.edit') && !app.keymaps.has('moonglass.table'), 'taken away with the last table');
});

test('a day reads as it is kept unless its column says words, then as the language says a day', () => {
  const words: Field = { ...due, dayAs: 'words' };
  const said = new Date(Date.UTC(2026, 2, 1)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  assert.equal(shownCell(due, '2026-03-01'), '2026-03-01');
  assert.equal(shownCell(words, '2026-03-01'), said);
  assert.equal(dayInWords('2026-03-01', 'en-US'), 'Mar 1, 2026');
  assert.equal(dayInWords('not a day', 'en-US'), 'not a day');
  assert.equal(shownCell(words, null), '');
});

test("a link cell names its rows by their ids, read by their titles where the app gives them", () => {
  const carts: Field = { id: 'carts', name: 'Carts', kind: 'link', linkTitle: (id) => ({ c1: 'The red cart' })[id] };
  assert.deepEqual(linkedIds('c1, c2,,'), ['c1', 'c2']);
  assert.deepEqual(linkedIds(null), []);
  assert.equal(shownCell(carts, 'c1, c2'), 'The red cart, c2');
});

test('a new row begins in the first column that is written in, never at a box to tick (moonglass-225)', () => {
  const done = { id: 'done', name: 'Done', kind: 'checkbox', editable: true } as const;
  const title = { id: 'title', name: 'Title', editable: true };
  assert.equal(firstWritten([{ id: 'n', name: 'N' }, done, title]), 2);
  assert.equal(firstWritten([done]), null);
  assert.equal(firstWritten([]), null);
});

test('a column of switches says on and off, and is kept, sorted and asked as one of boxes to tick (moonglass-247)', () => {
  const box = { id: 'listens', name: 'Listens', kind: 'checkbox' } as const;
  const flag = { ...box, tickAs: 'switch' } as const;
  assert.deepEqual([true, false, null].map((value) => shownCell(flag, value)), ['On', 'Off', 'Off']);
  assert.deepEqual([true, false].map((value) => shownCell(box, value)), ['Yes', 'No']);
  assert.deepEqual(waysOf(flag).map((one) => [one.id, one.said]), [['is empty', 'is off'], ['is not empty', 'is on']]);
  assert.deepEqual(waysOf(flag).map((one) => one.id), waysOf(box).map((one) => one.id));
  assert.equal(ruleSaid({ field: 'listens', op: 'is not empty' }, [flag]), 'Listens is on');
  assert.equal(firstWritten([{ ...flag, editable: true }]), null, 'a new row never begins by turning one');
});
