// How a view's filter and sort are made (moonglass-223): the columns offered, what may be said of each, and a filter's
// parts, groups among them, put in, changed and taken away.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offersFound } from '../src/core/offers.ts';
import { ADD_GROUP, filterable, filterOffers, freshRule, groupClauses, groupOf, groupSaidOnly, offeredField, partSaid, ruleKept, ruleOn, sortOffers, STOP_SORTING, valueFor, waysOf, withoutPart, withPart } from '../src/core/viewpick.ts';
import type { Filter, Op, Rule } from '../src/core/views.ts';
import { keeps, matchesFilter, OPS, viewedSource } from '../src/core/views.ts';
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
  assert.equal(ways('title').contains, 'text');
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

const offered = (field: Partial<Field>, held?: string) => waysOf({ id: 'x', name: 'X', ...field }, held).map((one) => one.id).join(', ');

test('each kind of column is asked only what makes sense of it (moonglass-237)', () => {
  assert.equal(offered({}), 'is, is not, contains, does not contain, is empty, is not empty');
  assert.equal(offered({ kind: 'number' }), 'is, is not, >, <, ≥, ≤, is empty, is not empty');
  assert.equal(offered({ kind: 'date' }), offered({ kind: 'number' }));
  assert.equal(offered({ kind: 'choice', options: ['a'] }), 'is, is not, is empty, is not empty');
  // A moment is kept as a number and a link as an id: neither is what a person would type.
  assert.equal(offered({ kind: 'time' }), 'is empty, is not empty');
  assert.equal(offered({ kind: 'link' }), 'is empty, is not empty');
});

test('a box is ticked or not, in the list and on its chip', () => {
  const done: Field = { id: 'done', name: 'Done', kind: 'checkbox' };
  assert.deepEqual(waysOf(done).map((one) => one.said), ['is not ticked', 'is ticked']);
  assert.equal(partSaid({ field: 'done', op: 'is not empty' }, [done]), 'Done is ticked');
  assert.equal(partSaid({ field: 'done', op: 'is empty' }, [done]), 'Done is not ticked');
  assert.deepEqual([true, false, null].map((cell) => keeps(cell, { field: 'done', op: 'is not empty' })), [true, false, false]);
  // Where the app's server asks it as yes or no, the two are offered.
  assert.deepEqual(waysOf({ ...done, ways: ['is'] }).map((one) => one.value), [['true', 'false']]);
});

test('the app says which a column takes and no other is offered, and one that takes none is not among them', () => {
  assert.equal(offered({ kind: 'number', ways: ['≤', 'is', '≥'] }), 'is, ≥, ≤');
  assert.equal(offered({ ways: ['>', 'unheard of' as Op] }), '>');
  const fields: Field[] = [{ id: 'notes', name: 'Notes', ways: [] }, { id: 'total', name: 'Total', kind: 'number', ways: ['>'] }];
  assert.deepEqual(filterable(fields).map((one) => one.id), ['total']);
  assert.deepEqual(filterOffers(fields, mark).map((one) => one.title), ['Total', 'Add a filter group']);
  assert.deepEqual(filterOffers(fields.slice(0, 1), mark), []);
  assert.deepEqual(freshRule(fields), { field: 'total', op: '>', value: '' });
  assert.deepEqual(freshRule(FIELDS.slice(1)), { field: 'stage', op: 'is', value: 'new' });
});

test('a rule that holds a way no longer offered keeps it until it is changed, and filters as it did', () => {
  assert.equal(offered({ ways: ['is'] }, 'contains'), 'is, contains');
  assert.equal(offered({ ways: ['is'] }, 'is'), 'is');
  const title: Field = { id: 'title', name: 'Title', ways: ['is'] };
  const old = { field: 'title', op: 'contains', value: 'a' } as const;
  assert.equal(partSaid(old, [title]), 'Title contains a');
  assert.equal(matchesFilter({ title: 'cat' }, { join: 'all', rules: [old] }), true);
  assert.deepEqual(ruleOn({ ...old, value: 'b' }, title, old), { ...old, value: 'b' });
});

test('a rule moved to another column takes a way that column has, with a value it can have', () => {
  const was = { field: 'title', op: 'contains', value: 'a' };
  assert.deepEqual(ruleOn({ ...was, field: 'stage' }, FIELDS[1], was), { field: 'stage', op: 'is', value: 'new' });
  assert.deepEqual(ruleOn({ ...was, field: 'total' }, FIELDS[2], was), { field: 'total', op: 'is', value: 'a' });
  const is = { field: 'title', op: 'is not', value: 'paid' };
  assert.deepEqual(ruleOn({ ...is, field: 'stage' }, FIELDS[1], is), { field: 'stage', op: 'is not', value: 'paid' });
});

test('every way offered of a kind of column tells its rows apart', () => {
  const cells: Record<string, { cells: (string | number | boolean | null)[]; value: string }> = {
    text: { cells: ['ab', 'b', null], value: 'b' },
    number: { cells: [1, 2, 3, null], value: '2' },
    date: { cells: ['2026-01-01', '2026-02-01', '2026-03-01', null], value: '2026-02-01' },
    choice: { cells: ['new', 'paid', null], value: 'paid' },
    checkbox: { cells: [true, false, null], value: '' },
    time: { cells: [1765000000000, null], value: '' },
    link: { cells: ['c1,c2', null], value: '' },
  };
  for (const [kind, { cells: all, value }] of Object.entries(cells)) {
    const ways = waysOf({ id: 'x', name: 'X', kind: kind as Field['kind'], options: kind === 'choice' ? ['new', 'paid'] : undefined });
    assert.ok(ways.length && ways.every((way) => OPS.includes(way.id)));
    for (const way of ways) {
      const kept = all.filter((cell) => keeps(cell, { field: 'x', op: way.id, value })).length;
      assert.ok(kept > 0 && kept < all.length, `${kind} ${way.id}: ${kept} of ${all.length}`);
    }
  }
});

import { queryOf } from '../src/core/pagedview.ts';
import { sortRows } from '../src/core/views.ts';
import { dayRange, resolvedFilter } from '../src/core/filterdays.ts';

test('a choice can include or exclude several values without changing a saved single value', () => {
  const rule = { field: 'stage', op: 'is' as const, value: 'paid', also: ['sent'] };
  assert.equal(waysOf(FIELDS[1])[0]?.many, true);
  assert.equal(keeps('sent', rule), true);
  assert.equal(keeps('sent', { ...rule, op: 'is not' }), false);
  assert.equal(keeps('sent', { ...rule, also: [] }), false);
  assert.equal(partSaid(rule, FIELDS), 'Stage is paid, sent');
});

test('calendar words include their last day and clamp a shorter month', () => {
  assert.deepEqual(dayRange('Past week', '2026-12-01'), ['2026-11-25', '2026-12-01']);
  assert.deepEqual(dayRange('Past month', '2026-03-31'), ['2026-03-01', '2026-03-31']);
  assert.deepEqual(dayRange('Next week', '2026-12-06'), ['2026-12-07', '2026-12-13']);
});

test('a day in words keeps a moment of its last day, and further choices go with is and is not alone', () => {
  const at = '2026-12-27T21:30:00Z';
  const held = (op: Rule['op'], day: 'Today' | 'Past week' | 'Yesterday') => matchesFilter({ due: at }, resolvedFilter({ join: 'all', rules: [{ field: 'due', op, day }] }, '2026-12-27'));
  assert.deepEqual([held('is', 'Today'), held('is', 'Past week'), held('≤', 'Today'), held('is', 'Yesterday'), held('>', 'Yesterday')], [true, true, true, false, true]);
  assert.deepEqual([held('is not', 'Today'), held('>', 'Today')], [false, false]);
  assert.deepEqual(ruleKept({ field: 'stage', op: 'contains', value: 'paid', also: ['sent'] }), { field: 'stage', op: 'contains', value: 'paid' });
});

test('all sorts reach the server and equal rows stay in source order after both sorts', () => {
  const sorts = [{ field: 'stage', dir: 'up' }, { field: 'total', dir: 'down' }] as const;
  const rows = [1, 4, 4].map((total, i) => ({ row: { stage: 'paid', total }, i }));
  assert.deepEqual(sortRows(rows, sorts).map(one => one.i), [1, 2, 0]);
  assert.deepEqual(queryOf({ id: 'a', name: 'All', shared: false, sorts }).sorts, sorts);
});
