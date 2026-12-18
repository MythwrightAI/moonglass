// How a view's filter and sort are made (moonglass-223): the columns offered, what may be said of each, and a filter's
// parts, groups among them, put in, changed and taken away.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offersFound } from '../src/core/offers.ts';
import { ADD_GROUP, filterOffers, groupClauses, groupOf, groupSaidOnly, offeredField, partSaid, sortOffers, STOP_SORTING, valueFor, waysOf, withoutPart, withPart } from '../src/core/viewpick.ts';
import type { Filter } from '../src/core/views.ts';
import { matchesFilter } from '../src/core/views.ts';
import type { Field } from '../src/core/windowed.ts';

const FIELDS: Field[] = [
  { id: 'title', name: 'Title' },
  { id: 'stage', name: 'Stage', kind: 'choice', options: ['new', 'paid', 'sent'] },
  { id: 'total', name: 'Total', kind: 'number' },
];
const mark = (field: Field) => field.kind ?? 'text';
const GROUP: Filter = { join: 'any', rules: [{ field: 'stage', op: 'is', value: 'paid' }, { join: 'all', rules: [{ field: 'total', op: '>', value: '40' }, { field: 'title', op: 'is not empty' }] }] };

test('Filter and Sort offer each column once with its mark, and what is not a column under them', () => {
  assert.deepEqual(filterOffers(FIELDS, mark).map((one) => [one.title, one.mark]), [['Title', 'text'], ['Stage', 'choice'], ['Total', 'number'], ['Add a filter group', 'plus']]);
  assert.deepEqual(sortOffers(FIELDS, mark).map((one) => one.title), ['Title', 'Stage', 'Total']);
  assert.deepEqual(sortOffers(FIELDS, mark, [{ field: 'stage', dir: 'down' }]).map((one) => `${one.title}${one.hint ?? ''}`), ['Title', 'Stage↓', 'Total', 'Stop sorting']);
});

test('a few letters narrow them, and a column is told from what stands under them whatever it is called', () => {
  assert.deepEqual(offersFound(filterOffers(FIELDS, mark), 'sta').map((one) => one.title), ['Stage']);
  assert.equal(offeredField('of:stage'), 'stage');
  assert.equal(offeredField(filterOffers([{ id: ADD_GROUP, name: 'Odd' }], mark)[0]!.id), ADD_GROUP);
  assert.equal(offeredField(ADD_GROUP), null);
  assert.equal(offeredField(STOP_SORTING), null);
});

test('a choice is or is not one of its own, a way that takes no value has none, and the rest is typed', () => {
  const ways = (id: string) => Object.fromEntries(waysOf(FIELDS.find((one) => one.id === id)).map((one) => [one.id, one.value]));
  assert.deepEqual(ways('stage').is, ['new', 'paid', 'sent']);
  assert.equal(ways('stage').contains, 'text');
  assert.equal(ways('stage')['is empty'], 'none');
  assert.equal(ways('total').is, 'text');
  const is = waysOf(FIELDS[1]).find((one) => one.id === 'is');
  assert.equal(valueFor(is, 'paid'), 'paid');
  assert.equal(valueFor(is, 'pa'), 'new');
});

test('a group is said in words, with what is inside it in brackets', () => {
  assert.equal(partSaid(GROUP, FIELDS), 'Stage is paid or (Total > 40 and Title is not empty)');
  assert.equal(partSaid(GROUP.rules[0]!, FIELDS), 'Stage is paid');
});

test('a part is put in, changed and taken away with every other left as it was, groups too', () => {
  const rule = { field: 'title', op: 'contains', value: 'a' } as const;
  const both = withPart(withPart(undefined, GROUP), rule);
  assert.deepEqual(both, { join: 'all', rules: [GROUP, rule] });
  assert.deepEqual(withoutPart(both, 1).rules, [GROUP]);
  assert.deepEqual(withPart(both, { ...rule, value: 'b' }, 1).rules, [GROUP, { ...rule, value: 'b' }]);
  assert.equal(withPart({ join: 'any', rules: [rule] }, GROUP).join, 'any');
});

test('a group made in the builder keeps the rows the same group made elsewhere keeps', () => {
  const made = groupSaidOnly(groupOf(GROUP.join, groupClauses(GROUP)))!;
  assert.deepEqual(made, GROUP);
  const rows = [{ title: 'a', stage: 'paid', total: 1 }, { title: 'b', stage: 'new', total: 50 }, { title: '', stage: 'new', total: 50 }, { title: 'c', stage: 'sent', total: 3 }];
  assert.deepEqual(rows.map((row) => matchesFilter(row, { join: 'all', rules: [made] })), [true, true, false, false]);
});

test('a rule with nothing typed in it is left out of its group, and a group of none is nothing', () => {
  const blank = { field: 'title', op: 'is', value: ' ' } as const;
  assert.deepEqual(groupSaidOnly({ join: 'any', rules: [blank, { field: 'total', op: 'is empty', value: 'left over' }] }), { join: 'any', rules: [{ field: 'total', op: 'is empty' }] });
  assert.equal(groupSaidOnly({ join: 'any', rules: [blank, { join: 'all', rules: [blank] }] }), null);
});
