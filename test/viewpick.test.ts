// How a view's filter and sort are made (moonglass-223): the columns offered, what may be said of each, and a filter's
// parts, groups among them, put in, changed and taken away.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offersFound } from '../src/core/offers.ts';
import { ADD_GROUP, filterOffers, groupClauses, groupOf, groupSaidOnly, offeredField, partSaid, sortOffers, STOP_SORTING, valueFor, waysOf, withoutPart, withPart } from '../src/core/viewpick.ts';
import type { Filter } from '../src/core/views.ts';
import { matchesFilter, viewedSource } from '../src/core/views.ts';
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

const OWN = { own: 'stage-any-of', says: 'Stage is any of paid, sent', with: ['paid', 'sent'] };

test('a condition the kit does not know is said in the app’s words, and said to be there where it gives none (moonglass-234)', () => {
  assert.equal(partSaid(OWN, FIELDS), 'Stage is any of paid, sent');
  assert.equal(partSaid({ own: 'x' }, FIELDS), 'Another condition');
  assert.equal(partSaid({ join: 'any', rules: [OWN, { field: 'total', op: '>', value: '40' }] }, FIELDS), 'Stage is any of paid, sent or Total > 40');
  // One written as a rule with a way of the app's, or as nothing the kit has ever seen.
  assert.equal(partSaid({ field: 'stage', op: 'any of', value: ['paid', 'sent'] } as never, FIELDS), 'Stage any of paid, sent');
  assert.equal(partSaid({ anything: true } as never, FIELDS), 'Another condition');
});

test('a change beside it leaves it as it was, in a group’s builder too', () => {
  const rule = { field: 'title', op: 'contains', value: 'a' } as const;
  const filter = withPart(withPart(undefined, OWN), rule);
  assert.equal(withPart(filter, { ...rule, value: 'b' }, 1).rules[0], OWN);
  assert.equal(withoutPart(filter, 1).rules[0], OWN);
  assert.deepEqual(withoutPart(filter, 0).rules, [rule]);
  const several = { field: 'stage', op: 'any of', value: ['paid', 'sent'] } as never;
  const group: Filter = { join: 'any', rules: [OWN, rule, several] };
  assert.deepEqual(groupSaidOnly(groupOf(group.join, groupClauses(group))), group);
});

test('whether a row keeps to it is the source’s answer, and with none no row given is hidden', () => {
  const rows = [{ title: 'a', stage: 'paid' }, { title: 'b', stage: 'new' }, { title: 'a', stage: 'sent' }];
  const filter: Filter = { join: 'all', rules: [OWN, { field: 'title', op: 'is', value: 'a' }] };
  const view = { id: 'v', name: 'V', shared: false, filter };
  const source = { fields: FIELDS, count: () => rows.length, read: (from: number, to: number) => rows.slice(from, to) };
  const names = (one: ReturnType<typeof viewedSource>) => one.read(0, one.count()).map((row) => row.stage);
  assert.deepEqual(names(viewedSource({ ...source, holds: (row, rule) => (rule.with as string[]).includes(String(row.stage)) }, { ...view, filter: { join: 'all', rules: [OWN] } })), ['paid', 'sent']);
  assert.deepEqual(names(viewedSource(source, view)), ['paid', 'sent']);
  assert.equal(matchesFilter(rows[1]!, { join: 'all', rules: [{ field: 'stage', op: 'any of', value: ['paid'] } as never] }), true);
});
