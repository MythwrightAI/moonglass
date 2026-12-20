import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionSearch } from '../src/core/sessions.ts';

const here = { id: 'a', title: 'Plan the trip', answers: 'Ada', lastUsed: 'Yesterday', running: true, app: 'Trips', appId: 'trips' };
const away = { ...here, app: 'Maps', appId: 'maps' };
const source = { appId: 'trips', rows: [here, away] };

test('only sessions here are listed by default or without a wider search, matching title and respondent', () => {
  assert.deepEqual(sessionSearch(source, '', false), [here]);
  assert.deepEqual(sessionSearch(source, ' ADA trip ', true), [here]);
  assert.deepEqual(sessionSearch(source, 'Maps', false), []);
});

test('only an explicit Everywhere search with words asks for results outside this app', async () => {
  const asked: string[] = [];
  const both = { ...source, everywhere: async (words: string) => (asked.push(words), [away]) };
  assert.deepEqual(sessionSearch(both, 'trip', false), [here]);
  assert.deepEqual(sessionSearch(both, '   ', true), []);
  assert.deepEqual(await sessionSearch(both, ' trip ', true), [away]);
  assert.deepEqual(asked, ['trip']);
});
