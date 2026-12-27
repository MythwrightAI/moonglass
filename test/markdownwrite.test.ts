// A document written in Markdown and kept (moonglass-165).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedPart, lineKindAt, listGoesOn, taskTicked, wordsIn } from '../src/core/markdownwrite.ts';

const at = (text: string, caret = text.length) => ({ text, start: caret, end: caret });

test('Enter in a list begins the next item as the one before was', () => {
  assert.deepEqual(listGoesOn(at('- Paint')), at('- Paint\n- '));
  assert.deepEqual(listGoesOn(at('2. Weld')), at('2. Weld\n3. '));
  assert.deepEqual(listGoesOn(at('  - [x] Seams')), at('  - [x] Seams\n  - [ ] '));
  assert.deepEqual(listGoesOn(at('> Said')), at('> Said\n> '));
  // In the middle of an item, what follows the caret goes to the next.
  assert.deepEqual(listGoesOn(at('- Paint dry', 7)), { text: '- Paint\n-  dry', start: 10, end: 10 });
});

test('Enter on an empty item ends the list, and outside a list or with words chosen it is the browser\'s', () => {
  assert.deepEqual(listGoesOn(at('- Paint\n- ')), at('- Paint\n'));
  assert.deepEqual(listGoesOn(at('1. One\n2. ')), at('1. One\n'));
  assert.equal(listGoesOn(at('Words')), null);
  assert.equal(listGoesOn({ text: '- Paint', start: 2, end: 5 }), null);
});

test('the kind of the line the caret is in is read from how it begins', () => {
  const text = '# Title\n## Part\nWords\n- one\n- [ ] two\n3. three\n> said';
  const kinds = text.split('\n').map((_, line) => lineKindAt(text, text.split('\n').slice(0, line).join('\n').length + (line ? 2 : 1)));
  assert.deepEqual(kinds, ['h1', 'h2', 'text', 'bullets', 'todo', 'numbers', 'quote']);
});

test('a task ticked where it is read is ticked in the words, code passed by', () => {
  const text = '- [ ] Weld\n```\n- [ ] not one\n```\n- [x] Paint\n- [ ] Dry';
  assert.equal(taskTicked(text, 1, false), '- [ ] Weld\n```\n- [ ] not one\n```\n- [ ] Paint\n- [ ] Dry');
  assert.equal(taskTicked(text, 2, true), '- [ ] Weld\n```\n- [ ] not one\n```\n- [x] Paint\n- [x] Dry');
});

test('words are counted without the marks or the addresses of links', () => {
  assert.equal(wordsIn('# The paint\n\n- **Dry** it, see [the notes](https://example.org/a b).'), 7);
  assert.equal(wordsIn(''), 0);
});

test('224 KB of addresses never closed is counted at once, and a closed one is still left out', () => {
  const text = '](a '.repeat((224 * 1024) / 4);
  const from = performance.now();
  const words = wordsIn(text);
  const ms = performance.now() - from;
  assert.ok(ms < 250, `it took ${Math.round(ms)} ms`);
  assert.equal(words, (224 * 1024) / 4);
  for (const [said, count] of [['[a](b c) d', 2], ['a](b c', 2], ['a](x ](y) z', 2], ['[a](b)[c](d', 2], ['x]() y', 2]] as const) assert.equal(wordsIn(said), count, said);
});

test('a change is the least part it touched', () => {
  assert.deepEqual(changedPart('The car', 'The red car'), { from: 4, to: 4, text: 'red ' });
  assert.deepEqual(changedPart('**a**', 'a'), { from: 0, to: 5, text: 'a' });
  assert.deepEqual(changedPart('same', 'same'), { from: 4, to: 4, text: '' });
});

test('a task on either side of a comment is ticked without writing into the comment', () => {
  const source = '- [ ] First\n<!--\n\n- [ ] Draft\n-->\n- [ ] Last';
  assert.equal(taskTicked(source, 0, true), source.replace('[ ] First', '[x] First'));
  assert.equal(taskTicked(source, 1, true), source.replace('[ ] Last', '[x] Last'));
});

test('ticks the right box on a shared line after a comment and keeps the line endings', () => {
  const source = '> <!-- here -->\r\n> - [ ] - [ ] Nested';
  assert.equal(taskTicked(source, 1, true), '> <!-- here -->\r\n> - [ ] - [x] Nested');
});
