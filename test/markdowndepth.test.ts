// What somebody writes may not stop the reader (moonglass-377): quotes and lists stand in each other up to 100 deep, and
// links and emphasis too, what goes deeper being the words it is; and marks never closed are looked for once.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block, Inline } from '../src/core/markdown.ts';
import { parseInline, parseMarkdown, plainOf, taskOffsetsOf } from '../src/core/markdown.ts';

// A word at the end, or a line of dashes alone would be a rule.
const long = (start: string) => `${start.repeat(Math.ceil(100_000 / start.length))}x`;
const closed = (open: string, close: string) => {
  const times = Math.ceil(100_000 / (open.length + close.length));
  return open.repeat(times) + close.repeat(times);
};

/** Reads it and holds the reading to a second, or to `most` milliseconds. */
function inASecond(read: () => unknown, most = 1000): void {
  const from = performance.now();
  read();
  const took = performance.now() - from;
  assert.ok(took < most, `took ${took.toFixed(0)} ms`);
}

for (const start of ['> ', '- ', '1. ', '> - ', '[^a]: ', '[', '![', '*a ', '_a ']) {
  test(`100,000 characters of ${JSON.stringify(start)} are read in under a second`, () => inASecond(() => parseMarkdown(long(start))));
}
for (const [name, source] of [
  ['"*a **b " closed again', closed('*a **b ', 'c** d* ')],
  ['brackets in brackets', closed('[', ']')],
  ['addresses never closed', long('[a](')],
] as const) {
  test(`100,000 characters of ${name} are read in under a second`, () => inASecond(() => parseMarkdown(source)));
}
// These are read over again at each of the hundred depths, so they are given longer on a busy machine.
for (const [name, source] of [
  ['links in links', `${'['.repeat(20_000)}a${'](/x)'.repeat(20_000)}`],
  ['strong in strong', `${'**a '.repeat(17_000)}b${'**'.repeat(17_000)}`],
] as const) {
  test(`100,000 characters of ${name} are read in under three seconds`, () => inASecond(() => parseMarkdown(source), 3000));
}

/** How many of `kinds` stand in each other down the first branch, and the words at the bottom. */
function nest(blocks: Block[]): { deep: number; words: string } {
  const [first] = blocks;
  if (first?.kind === 'quote' || first?.kind === 'list') {
    const inner = nest(first.kind === 'quote' ? first.children : first.items[0]!.children);
    return { deep: inner.deep + 1, words: inner.words };
  }
  return { deep: 0, words: first?.kind === 'paragraph' ? plainOf(first.children) : '' };
}

for (const [name, marks] of [
  ['quotes', ['> ']],
  ['lists', ['- ']],
  ['numbered lists', ['1. ']],
  ['quotes and lists together', ['> ', '- ']],
] as const) {
  test(`${name} stand 100 deep in each other, and a mark past that is words`, () => {
    for (const [wanted, deep, words] of [[99, 99, 'deep'], [100, 100, 'deep'], [101, 100, `${marks[100 % marks.length]}deep`]] as const) {
      const source = `${Array.from({ length: wanted }, (_, at) => marks[at % marks.length]).join('')}deep`;
      assert.deepEqual(nest(parseMarkdown(source).blocks), { deep, words }, `${wanted} deep`);
    }
  });
}

test('lines of marks past the depth go on as one paragraph', () => {
  const lead = '> '.repeat(100);
  const source = `${lead}> one\n${lead}- two\n${lead}three`;
  assert.deepEqual(nest(parseMarkdown(source).blocks), { deep: 100, words: '> one - two three' });
});

/** The task boxes of blocks in the order Prose numbers them. */
function boxes(blocks: Block[]): boolean[] {
  return blocks.flatMap((block) => {
    if (block.kind === 'quote') return boxes(block.children);
    if (block.kind !== 'list') return [];
    return block.items.flatMap((item) => [...(item.task === null ? [] : [item.task]), ...boxes(item.children)]);
  });
}

test('task boxes are counted to the same depth as they are read', () => {
  for (const [lists, found] of [[99, 1], [100, 1], [101, 0]] as const) {
    const source = `${'- '.repeat(lists)}[x] deep\n\n- [ ] after`;
    const offsets = taskOffsetsOf(source);
    assert.equal(boxes(parseMarkdown(source).blocks).length, found + 1, `${lists} deep`);
    assert.deepEqual(offsets.map((at) => source[at]), found ? ['x', ' '] : [' '], `${lists} deep`);
  }
});

/** How many marks stand in each other, and the words. */
function marksIn(nodes: Inline[]): { deep: number; words: string } {
  let deep = 0;
  for (const node of nodes) if ('children' in node) deep = Math.max(deep, marksIn(node.children).deep + 1);
  return { deep, words: plainOf(nodes) };
}

// A closing run of many stars closes one pair and leaves the others for the words inside.
const strong = (times: number) => `${'**a '.repeat(times)}b${'**'.repeat(times)}`;

test('emphasis stands 100 deep in emphasis, and a mark past that is words', () => {
  for (const [wanted, deep, words] of [[99, 99, `${'a '.repeat(99)}b`], [100, 100, `${'a '.repeat(100)}b`], [101, 100, `${'a '.repeat(100)}**a b**`]] as const) {
    assert.deepEqual(marksIn(parseInline(strong(wanted))), { deep, words }, `${wanted} deep`);
  }
});

test('links and emphasis share the 100, a link past it being words', () => {
  const links = (wanted: number) => marksIn(parseInline(`${'['.repeat(wanted)}a${'](/x)'.repeat(wanted)}`));
  assert.deepEqual(links(99), { deep: 99, words: 'a' });
  assert.deepEqual(links(100), { deep: 100, words: 'a' });
  assert.deepEqual(links(101), { deep: 100, words: '[a](/x)' });
  assert.deepEqual(marksIn(parseInline(`${'['.repeat(100)}*a*${'](/x)'.repeat(100)}`)), { deep: 100, words: '*a*' });
});
