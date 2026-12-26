import assert from 'node:assert/strict';
import test from 'node:test';
import { readCell, shownCell } from '../src/core/cells.ts';
import { totalSaid, totalsFor } from '../src/core/totals.ts';
import { queryOf } from '../src/core/pagedview.ts';
import { editGroup, groupClauses, groupOf, groupSaidOnly, readRule } from '../src/core/viewpick.ts';
import type { Rule, View } from '../src/core/views.ts';
import { keeps, ruleSaid, sortRows, viewedSource } from '../src/core/views.ts';
import type { Field } from '../src/core/windowed.ts';

const field: Field = { id: 'elapsed', name: 'Elapsed', kind: 'duration' };

test('Durations round into the next unit and keep days separate from hours', () => {
  for (const [ms, words] of [
    [undefined, ''], [null, ''], [0, '0ms'], [48, '48ms'], [999.5, '1s'],
    [2349, '2.3s'], [2350, '2.4s'], [59949, '59.9s'], [59950, '1m'],
    [173000, '2m 53s'], [3599499, '59m 59s'], [3599500, '1h'],
    [11400000, '3h 10m'], [86370000, '1d'], [93600000, '1d 2h'],
  ] as const) assert.equal(shownCell(field, ms), words, String(ms));
});

test('Durations sort and total by milliseconds even when the displayed values tie', () => {
  assert.deepEqual(readCell(field, '48'), { ok: true, value: 48 });
  const rows = [120000, 2440, 48, 2400].map((elapsed) => ({ row: { elapsed } }));
  assert.deepEqual(sortRows(rows, [{ field: 'elapsed', dir: 'up' }]).map(({ row }) => row.elapsed), [48, 2400, 2440, 120000]);
  assert.deepEqual(totalsFor(field), ['sum', 'average', 'least', 'most', 'filled', 'empty']);
  const values = [2440, 2440, 0, null];
  assert.equal(totalSaid('sum', field, values), '4.9s');
  assert.equal(totalSaid('average', field, [2440, 0, undefined]), '1.2s');
  assert.equal(totalSaid('filled', field, values), '3');
  assert.equal(totalSaid('average', field, [null]), '–');
});

test('A duration reads short units, decimal hours and clocks in the unit the app keeps', () => {
  for (const [words, seconds] of [
    ['2m 30s', 150], ['150s', 150], ['1.5h', 5400], ['1h 20m', 4800],
    ['02:30', 150], ['1:02:30', 3750], [' 2 M  30 S ', 150], ['1 : 02 : 30', 3750],
    ['48ms', .048], ['1d 2h', 93600], ['0s', 0],
  ] as const) {
    assert.deepEqual(readCell(field, words), { ok: true, value: seconds * 1000 });
    assert.deepEqual(readCell({ ...field, unit: 's' }, words), { ok: true, value: seconds });
    assert.deepEqual(readCell({ ...field, unit: 'min' }, words), { ok: true, value: seconds / 60 });
  }
});

test('Bare numbers stay in the column unit and empty cells can be cleared', () => {
  for (const unit of ['ms', 's', 'min'] as const) {
    assert.deepEqual(readCell({ ...field, unit }, '90'), { ok: true, value: 90 });
    assert.deepEqual(readCell({ ...field, unit }, ' '), { ok: true, value: null });
  }
  assert.equal(shownCell({ ...field, unit: 's' }, 90), '1m 30s');
  assert.equal(shownCell({ ...field, unit: 'min' }, 90), '1h 30m');
});

test('A negative or unreadable length is refused with an example', () => {
  for (const words of ['-5', '-1h', '2m -1s', '2:60', '1:60:00', '1::2', '2m junk', '2m 30', '1.2.3s', 'later', 'Infinity', '9'.repeat(400)]) {
    const read = readCell(field, words);
    assert.ok(!read.ok && read.why.includes('2m 30s') && read.why.endsWith('.'), words);
  }
});

test('A duration total uses the kept numbers until the final display', () => {
  assert.equal(totalSaid('sum', { ...field, unit: 's' }, [150, 30]), '3m');
  assert.equal(totalSaid('average', { ...field, unit: 'min' }, [0, 0, 0, 0, 0, 0, 1]), '8.6s');
});

test('Leaving a rounded duration unchanged preserves the exact number used by filters', () => {
  const read = readCell(field, '2m 53s', 172900);
  assert.deepEqual(read, { ok: true, value: 172900 });
  assert.ok(keeps(read.value, { field: field.id, op: '<', value: '173000' }));
});

function shown(column: Field, values: number[], view: Partial<View>) {
  const rows = values.map((elapsed) => ({ elapsed }));
  const source = viewedSource({ fields: [column], count: () => rows.length, read: (a, b) => rows.slice(a, b) },
    { id: 'steps', name: 'Steps', shared: false, ...view });
  return source.read(0, source.count()).map((row) => row.elapsed);
}

for (const unit of ['ms', 's', 'min'] as const) {
  const column = { ...field, unit };
  const scale = unit === 'ms' ? 1000 : unit === 'min' ? 1 / 60 : 1;
  test(`A saved filter compares exact lengths in ${unit} after a round trip`, () => {
    for (const [words, n] of [['2m 30s', 150 * scale], ['1.5h', 5400 * scale], ['02:30', 150 * scale], ['150', 150]] as const) {
      const low = -1, high = n + 1;
      for (const [op, expected] of [
        ['>', [high]], ['<', [low]], ['≥', [n, high]], ['≤', [low, n]], ['is', [n]], ['is not', [low, high]], ['is empty', []],
      ] as const) {
        const filter = groupSaidOnly({ join: 'all', rules: [{ field: field.id, op, value: words }] }, [column]);
        const view = JSON.parse(JSON.stringify({ filter }));
        assert.deepEqual(shown(column, [low, n, high], view), expected, op + ' ' + words);
        assert.equal(view.filter.rules[0].value, op === 'is empty' ? undefined : String(n));
      }
    }
  });

  test(`Only finite durations count in ${unit}, including negative values from the source`, () => {
    const values = [NaN, -60 * scale, Infinity, 180 * scale, -Infinity];
    for (const [total, expected] of [['least', '-1m'], ['most', '3m'], ['sum', '2m'], ['average', '1m'], ['filled', '2']] as const)
      assert.equal(totalSaid(total, column, values), expected);
    for (const n of [NaN, Infinity, -Infinity]) assert.equal(shownCell(column, n), '');
    for (const op of ['>', '<', '≥', '≤', 'is empty'] as const) {
      const filter = { join: 'all', rules: [{ field: field.id, op, value: '0' }] } as const;
      assert.deepEqual(shown(column, values, { filter }), op === 'is empty' ? [NaN, Infinity, -Infinity] : op === '>' || op === '≥' ? [180 * scale] : [-60 * scale]);
    }
  });
}

test('Bad lengths block a whole group, including a nested rule', () => {
  for (const value of ['-1', 'NaN', 'Infinity', '-Infinity', '2:60', 'later']) {
    assert.equal(groupSaidOnly({ join: 'any', rules: [{ field: 'title', op: 'is', value: 'A' },
      { join: 'all', rules: [{ field: field.id, op: '>', value }] }] }, [field]), null);
  }
});

test('The chip rounds but equality to 2m 53s excludes 172900 milliseconds', () => {
  const rule: Rule = { field: field.id, op: 'is', value: '172900' };
  assert.equal(ruleSaid(rule, [field]), 'Elapsed is 2m 53s');
  const filter = groupSaidOnly({ join: 'all', rules: [{ ...rule, value: '2m 53s' }] }, [field])!;
  assert.deepEqual(shown(field, [172900, 173000], { filter }), [173000]);
});

test('NaN sorts last for numbers, and infinite durations also sort last in either direction', () => {
  for (const dir of ['up', 'down'] as const) {
    const sorts = [{ field: field.id, dir }];
    const ordered = dir === 'up' ? [-3, 9, 100] : [100, 9, -3];
    const values = [9, 100, NaN, -3];
    assert.deepEqual(sortRows(values.map(elapsed => ({ row: { elapsed } })), sorts).map(one => one.row.elapsed), [...ordered, NaN]);
    assert.deepEqual(shown(field, [...values, Infinity, -Infinity], { sorts }), [...ordered, NaN, Infinity, -Infinity]);
    assert.deepEqual(shown({ ...field, kind: 'number' }, [Infinity, 9, -Infinity], { sorts }), dir === 'up' ? [-Infinity, 9, Infinity] : [Infinity, 9, -Infinity]);
  }
});

test('An app can read a duration rule and send a reopened group to a server without losing precision', () => {
  const column: Field = { ...field, unit: 's' };
  const read = readRule({ field: field.id, op: '>', value: '172900ms' }, column);
  assert.equal(read.wrong, undefined);
  const saved = { join: 'all', rules: [read.rule] } as const;
  const draft = editGroup(saved, [column]);
  assert.deepEqual(groupClauses(draft).map((line) => 'value' in line && line.value), ['2m 53s']);
  const filter = groupSaidOnly(groupOf(draft.join, groupClauses(draft)), [column])!;
  const query = queryOf({ id: 'steps', name: 'Steps', shared: false, filter });
  assert.deepEqual(query.filter, { join: 'all', rules: [{ field: field.id, op: '>', value: '172.9' }] });
  for (const words of ['-1s', '1:60', 'NaN', 'Infinity']) {
    const cell = readCell(column, words);
    assert.ok(!cell.ok);
    assert.deepEqual(readRule({ field: field.id, op: 'is', value: words }, column), { rule: null, wrong: cell.why });
  }
});

for (const unit of ['ms', 's', 'min'] as const) {
  test(`Decimal seconds, minutes and hours match exact values stored in ${unit}`, () => {
    const column = { ...field, unit };
    for (const [words, ms] of [['1.001s', 1001], ['1.07m', 64200], ['0.07h', 252000], ['1m 1.001s', 61001], ['0.048s', 48]] as const) {
      const exact = ms / (unit === 'ms' ? 1 : unit === 's' ? 1000 : 60000);
      assert.deepEqual(readCell(column, words), { ok: true, value: exact }, words);
      for (const op of ['is', '≥', '≤'] as const) {
        const { rule } = readRule({ field: field.id, op, value: words }, column);
        assert.ok(rule && keeps(exact, rule), op + ' ' + words);
      }
    }
    if (unit === 's') assert.deepEqual(readCell(column, '0.048'), { ok: true, value: 0.048 });
  });
}

test('Duration bands combine equal displays and put every missing length under Empty', () => {
  const rows = [172900, NaN, 173000, 9000, Infinity, -Infinity, null].map(elapsed => ({ elapsed }));
  function bands(column: Field) {
    const source = viewedSource({ fields: [column], count: () => rows.length, read: (a, b) => rows.slice(a, b) },
      { id: 'steps', name: 'Steps', shared: false, group: column.id });
    return Array.from({ length: source.count() }, (_, i) => source.bandAt(i)).filter(Boolean);
  }
  assert.deepEqual(bands(field), ['2m 53s · 2', '9s · 1', 'Empty · 4']);
  assert.deepEqual(bands({ ...field, kind: 'number' }), ['172900 · 1', 'NaN · 1', '173000 · 1', '9000 · 1', 'Infinity · 1', '-Infinity · 1', 'Empty · 1']);
});

test('A cell that reads 2.4s is never saved as 2 ms by being opened and left, or by 2.4s being typed', () => {
  assert.equal(shownCell(field, 2440), '2.4s');
  // Its editor begins with those words (test/duration.mjs presses it). Left so, all of the length stays.
  assert.deepEqual(readCell(field, '2.4s', 2440), { ok: true, value: 2440 });
  for (const before of [undefined, null, 2, 5000]) assert.deepEqual(readCell(field, '2.4s', before), { ok: true, value: 2400 });
  assert.deepEqual(readCell({ ...field, unit: 's' }, '2.4s'), { ok: true, value: 2.4 });
  assert.deepEqual(readCell(field, '2.4', 2440), { ok: false, why: '2.4 what? Write 2.4s or 2.4ms.' });
  assert.deepEqual(readCell(field, '2.4ms', 2440), { ok: true, value: 2.4 });
});

test('A bare edit asks for the smallest displayed unit or the column unit when they differ', () => {
  assert.deepEqual(readCell(field, '2.4', 2400), { ok: false, why: '2.4 what? Write 2.4s or 2.4ms.' });
  assert.deepEqual(readCell(field, '0', 2400), { ok: false, why: '0 what? Write 0s or 0ms.' });
  assert.deepEqual(readCell(field, '7', 172900), { ok: false, why: '7 what? Write 7s or 7ms.' });
  assert.deepEqual(readCell(field, '7', 20), { ok: true, value: 7 });
  const seconds: Field = { ...field, unit: 's' };
  assert.deepEqual(readCell(seconds, '7', 172.9), { ok: true, value: 7 });
  assert.deepEqual(readCell(seconds, '7', 0), { ok: false, why: '7 what? Write 7ms or 7s.' });
  const minutes: Field = { ...field, unit: 'min' };
  assert.deepEqual(readCell(minutes, '7', 90), { ok: true, value: 7 });
  assert.deepEqual(readCell(minutes, '7', 120), { ok: false, why: '7 what? Write 7h or 7min.' });
  const previous = { field: field.id, value: 2400 };
  assert.deepEqual(readRule({ field: field.id, op: '>', value: '3', previous }, field),
    { rule: null, wrong: '3 what? Write 3s or 3ms.' });
});
