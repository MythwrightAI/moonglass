// Long runs in one line are read once (moonglass-379): each shape here is 100,000 characters that once took time about the
// square of its length, four to ten seconds. The answers beside them are those the reader gave before.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMarkdown } from '../src/core/markdown.ts';
import { numbersWritten, numberWritten } from '../src/core/written.ts';

const N = 100_000;
const gap = ' '.repeat(N);
const within = (what: () => void) => {
  const from = performance.now();
  what();
  const took = performance.now() - from;
  assert.ok(took < 1000, `took ${Math.round(took)} ms`);
};

const SHAPES: Readonly<Record<string, string>> = {
  'words, spaces and a word': `a${gap}x`,
  '50,000 lines of one letter': 'a\n'.repeat(N / 2),
  'a heading': `# a${gap}x`,
  'a heading of spaces alone before its word': `#${gap}x`,
  'a reference with no address': `[a]:${gap}x y`,
  'a reference with words after it': `[a]: b${gap}x`,
  'a line under a table’s head': `a|b\n|${gap}x`,
  'a line under a table’s head, after its dashes': `a|b\n|-${gap}x`,
  'a line under a heading': `a\n=${gap}x`,
  'a fence with spaces and a backtick': `\`\`\`${gap}\``,
  'a fence with letters and a backtick': `\`\`\`${'a'.repeat(N)}\``,
  'a link’s address': `[a](b${gap}x)`,
  'code of spaces': `\`${gap}\``,
  'a label': `[${gap}x]`,
  'an address in < >': `<a@${'a.'.repeat(N / 2)}`,
  'a list item ending in a line separator': `-${gap}\u2028`,
};

for (const [name, source] of Object.entries(SHAPES)) {
  test(`100,000 characters are read in under a second: ${name}`, () => within(() => parseMarkdown(source)));
}

test('a written cell of 100,000 spaces or digits is read as a number in under a second', () => {
  for (const cell of [gap, `${gap}x`, `5${gap}x`, `5${gap}`, '1'.repeat(N), `${'1'.repeat(N)}x`]) within(() => numberWritten(cell));
});

test('a heading of 100,000 spaces after a bracket is read for its unit in under a second', () => {
  within(() => numbersWritten(`a (${gap}b`, ['1']));
  within(() => numbersWritten(`a (${gap}abcdefghijklmnop)`, ['1']));
});

test('what a long run is read as has not changed', () => {
  const one = (source: string) => parseMarkdown(source).blocks[0];
  assert.deepEqual(one('#    ###'), { kind: 'heading', level: 1, id: 'section', children: [{ kind: 'text', text: '###' }] });
  assert.deepEqual(one('## a ##  '), { kind: 'heading', level: 2, id: 'a', children: [{ kind: 'text', text: 'a' }] });
  assert.deepEqual(one('# a#'), { kind: 'heading', level: 1, id: 'a', children: [{ kind: 'text', text: 'a#' }] });
  assert.equal(one('####### a')!.kind, 'paragraph');
  assert.deepEqual(one('~~~ JS  x\ny\n~~~'), { kind: 'code', lang: 'js', text: 'y' });
  assert.equal(one('``` a`')!.kind, 'paragraph');
  assert.deepEqual(one('a   \nb \nc'), { kind: 'paragraph', children: [{ kind: 'text', text: 'a' }, { kind: 'break' }, { kind: 'text', text: 'b c' }] });
  assert.deepEqual(one('`  a  `'), { kind: 'paragraph', children: [{ kind: 'code', text: ' a ' }] });
  assert.deepEqual(one('`   `'), { kind: 'paragraph', children: [{ kind: 'code', text: '   ' }] });
  assert.equal(JSON.stringify(one('<a@b.c>')).includes('mailto:a@b.c'), true);
  for (const no of ['<a@b>', '<a@.c>', '<a@b.>']) assert.equal(JSON.stringify(one(no)).includes('mailto:'), false, no);
  assert.deepEqual(numberWritten('10     –     20'), { value: 15, unit: '' });
  assert.deepEqual(numberWritten('5      min      28   s'), { value: 328 / 60, unit: 'min' });
  assert.equal(numberWritten('1     000'), null);
});
