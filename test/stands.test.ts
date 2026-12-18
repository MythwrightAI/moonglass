// How a list stands (moonglass-214, `src/core/stands.ts`), and what the kit's own sources say of theirs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Menus } from '../src/core/menu.ts';
import { pagedSource } from '../src/core/paged.ts';
import { pagedView } from '../src/core/pagedview.ts';
import type { Stands } from '../src/core/stands.ts';
import { isKnown, linesToFill, listShows, NOT_READ } from '../src/core/stands.ts';
import { viewedSource } from '../src/core/views.ts';
import type { TableSource } from '../src/core/windowed.ts';

const fields = [{ id: 'name', name: 'Name' }];
const view = { id: 'all', name: 'All', shared: true };
const tableOf = (names: () => string[], stands?: () => Stands | undefined): TableSource => ({ fields, count: () => names().length, read: (from, to) => names().slice(from, to).map((name) => ({ name })), ...(stands ? { stands } : {}) });

test('a list that holds nothing is empty only where its app says it has been read', () => {
  assert.deepEqual(listShows(0, 'here'), { shows: 'empty' });
  assert.deepEqual(listShows(0, 'reading'), { shows: 'reading', unsaid: false });
  assert.deepEqual(listShows(0), { shows: 'reading', unsaid: true }, 'left out, it is still being read');
});

test('a list that could not be read says why, or a sentence of the kit’s', () => {
  assert.deepEqual(listShows(0, { failed: 'The server is away.' }), { shows: 'failed', why: 'The server is away.' });
  assert.deepEqual(listShows(0, { failed: ' ' }), { shows: 'failed', why: NOT_READ });
});

test('what is here goes on being shown while it is read again, and where that is refused', () => {
  for (const stands of [undefined, 'reading', 'here', { failed: 'No.' }] as const) assert.deepEqual(listShows(3, stands), { shows: 'lines' });
});

test('how many there are is known of a list that is here or empty, and of no other', () => {
  assert.deepEqual([listShows(2), listShows(0, 'here'), listShows(0), listShows(0, { failed: 'No.' })].map(isKnown), [true, true, false, false]);
});

test('a loading look fills its room, and is never none nor a wall of lines', () => {
  assert.equal(linesToFill(280, 28), 10);
  assert.equal(linesToFill(2800, 28), 12);
  assert.equal(linesToFill(30, 28), 3);
  assert.equal(linesToFill(0, 28), 3);
  assert.equal(linesToFill(280, 0), 3);
});

test('a view stands as its source does, and one that keeps none of the rows there are is empty', () => {
  let names: string[] = [];
  let says: Stands | undefined = 'reading';
  const source = tableOf(() => names, () => says);
  const shows = (words = '') => {
    const one = viewedSource(source, view, words);
    return listShows(one.count(), one.stands?.()).shows;
  };
  assert.equal(shows(), 'reading');
  says = { failed: 'No.' };
  assert.equal(shows(), 'failed');
  says = 'here';
  assert.equal(shows(), 'empty');
  names = ['Sill', 'Roof'];
  says = undefined;
  assert.equal(shows(), 'lines');
  assert.equal(shows('wheel'), 'empty', 'its rows are here, and the words keep none');
});

test('a view passes Try again on to its source', () => {
  let asked = 0;
  const source = { ...tableOf(() => [], () => ({ failed: 'No.' })), again: () => void (asked += 1) };
  viewedSource(source, view).again?.();
  assert.equal(asked, 1);
  assert.equal(viewedSource(tableOf(() => []), view).again, undefined);
});

test('a source read a page at a time passes on how the app says it stands', () => {
  let says: Stands = 'reading';
  let asked = 0;
  const source = pagedSource({ fields, count: () => 0, fetch: async () => [], stands: () => says, again: () => void (asked += 1) });
  assert.equal(source.stands?.(), 'reading');
  says = 'here';
  assert.equal(source.stands?.(), 'here');
  source.again?.();
  assert.equal(asked, 1);
});

test('a view the server shows is being read until it is counted, then here, and refused says why', async () => {
  const waits: (() => void)[] = [];
  const later = (_ms: number, run: () => void) => void waits.push(run);
  const ask = { fields, view, fetchView: async () => [], now: () => 0, later };
  const counted = pagedView({ ...ask, countView: async () => ({ entries: 0, rows: 0 }) });
  counted.count();
  assert.equal(counted.stands?.(), 'reading');
  await counted.settled();
  assert.equal(counted.stands?.(), 'here');
  assert.equal(listShows(counted.count(), counted.stands?.()).shows, 'empty');
  const refused = pagedView({ ...ask, countView: async () => Promise.reject(new Error('The server is away.')) });
  refused.count();
  await refused.settled();
  assert.deepEqual(refused.stands?.(), { failed: 'The server is away.' });
});

test('a menu opens while what it holds is read or could not be, and one known to hold nothing does not', () => {
  let says: Stands | undefined;
  const menus = new Menus();
  menus.add({ id: 'where', title: 'Where', items: () => [], stands: () => says });
  const opens = () => {
    const did = menus.show('where', { x: 0, y: 0 });
    menus.hide();
    return did;
  };
  assert.equal(opens(), false, 'with nothing said, as it always was');
  says = 'reading';
  assert.equal(opens(), true);
  says = { failed: 'No.' };
  assert.equal(opens(), true);
  says = 'here';
  assert.equal(opens(), false);
});
