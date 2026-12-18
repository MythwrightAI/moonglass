import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calledOf, colourOf, firstWordsInitials, initialsOf, stackOf, stackSaid, tileLetters } from '../src/core/avatar.ts';

test("a name's initials are its first and last words' first letters, or two of one word", () => {
  assert.equal(initialsOf('Ana Lima'), 'AL');
  assert.equal(initialsOf('ana maria de lima'), 'AL');
  assert.equal(initialsOf('claude-code'), 'CC');
  assert.equal(initialsOf('Ben'), 'BE');
  assert.equal(initialsOf('  '), '?');
  assert.equal(initialsOf('Émile Zola'), 'ÉZ');
});

test('a name keeps one of the look\'s eight colours', () => {
  assert.equal(colourOf('ana'), colourOf('ana'));
  const seen = new Set(['ana', 'ben', 'cleo', 'dev', 'eli', 'fay', 'gus', 'hal', 'ivy', 'jo'].map(colourOf));
  for (const one of seen) assert.ok(one >= 1 && one <= 8);
  assert.ok(seen.size > 3, 'names spread over the colours');
});

test('a stack shows as many as it may, the last place a "+N" where there are more', () => {
  assert.deepEqual(stackOf(['a', 'b', 'c'], 3), { shown: ['a', 'b', 'c'], more: 0 });
  assert.deepEqual(stackOf(['a', 'b', 'c', 'd', 'e'], 3), { shown: ['a', 'b'], more: 3 });
  assert.deepEqual(stackOf(['a', 'b'], 1), { shown: [], more: 2 });
  assert.equal(stackSaid(['Ana', 'Ben', 'Cleo', 'Dev', 'Eli'], 3), 'Ana, Ben and 3 more');
  assert.equal(stackSaid(['Ana', 'Ben'], 3), 'Ana and Ben');
  assert.equal(stackSaid([], 3), 'Nobody');
});

test('an agent and a bot are said to be one after their name, and a person, or one whose kind is not said, is their name', () => {
  assert.equal(calledOf({ name: 'line-builder', kind: 'agent' }), 'line-builder (agent)');
  assert.equal(calledOf({ name: 'conductor', kind: 'bot' }), 'conductor (bot)');
  assert.equal(calledOf({ name: 'Ana Lima', kind: 'person' }), 'Ana Lima');
  assert.equal(calledOf({ name: 'Ana Lima' }), 'Ana Lima');
});

test("a workspace's tile is its first letter, or its first two words' first letters", () => {
  assert.equal(tileLetters('Mythwright'), 'M');
  assert.equal(tileLetters('big leagues'), 'BL');
  assert.equal(tileLetters(''), '?');
});

test("initials by the first two words, as some apps make them, of the name before what is said after it", () => {
  assert.equal(firstWordsInitials('shop-architect-1'), 'SA');
  assert.equal(firstWordsInitials('conductor · Build times'), 'CO');
  assert.equal(firstWordsInitials('Ada Lovelace (with the key)'), 'AL');
  assert.equal(tileLetters('Upper Works', 1), 'U');
  assert.equal(tileLetters('Upper Works'), 'UW');
});
