import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propertiesShown, shownSaid, ViewEditing } from '../src/core/viewparts.ts';

const fields = [
  { id: 'title', name: 'Title' },
  { id: 'made', name: 'Created' },
  { id: 'by', name: 'Created by' },
  { id: 'edited', name: 'Last edited' },
  { id: 'editor', name: 'Last edited by' },
];

test("a view's properties are counted but the one each row is known by, as Mythwright says it", () => {
  assert.equal(shownSaid(propertiesShown(fields, { hidden: ['made', 'by', 'edited', 'editor'] })), '0 of 4 shown');
  assert.deepEqual(propertiesShown(fields, {}), { shown: 4, total: 4 });
  // The first in the view's order is the one rows are known by.
  assert.deepEqual(propertiesShown(fields, { order: ['by'], hidden: ['title'] }), { shown: 3, total: 4 });
  assert.deepEqual(propertiesShown([], {}), { shown: 0, total: 0 });
});

test('a part is opened only while views answer, and the last views drawn answer', () => {
  const editing = new ViewEditing();
  assert.equal(editing.open('filter'), false);
  const asked: string[] = [];
  const first = editing.attach((part) => (asked.push(`a:${part}`), true));
  const second = editing.attach((part) => (asked.push(`b:${part}`), true));
  first();
  assert.equal(editing.open('sort'), true);
  second();
  assert.equal(editing.showing, false);
  assert.equal(editing.open('group'), false);
  assert.deepEqual(asked, ['b:sort']);
});

test('a row is begun only while a table shows that takes one, and the app is told where none does (moonglass-225)', () => {
  const editing = new ViewEditing();
  assert.equal(editing.addRow(), false);
  let begun = 0;
  // A view with no lines answers its parts and no row.
  editing.attach(() => true);
  assert.equal(editing.addRow(), false);
  const table = editing.attachRows(() => ((begun += 1), true));
  assert.equal(editing.addRow(), true);
  const other = editing.attachRows(() => false);
  table();
  assert.equal(editing.addRow(), false, 'the table drawn last answers, and one that takes none says so');
  other();
  assert.equal(editing.addRow(), false);
  assert.equal(begun, 1);
});
