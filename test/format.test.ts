import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARD_TOOLS, foldRow, FORMAT_DROPS, FORMAT_TOOLS, foldTools, formatWritten } from '../src/core/format.ts';

test('a tool wraps what is chosen, and unwraps what is wrapped already; with nothing chosen the caret is put between', () => {
  assert.deepEqual(formatWritten({ text: 'say hello now', start: 4, end: 9 }, 'bold'), { text: 'say **hello** now', start: 6, end: 11 });
  assert.deepEqual(formatWritten({ text: 'say **hello** now', start: 6, end: 11 }, 'bold'), { text: 'say hello now', start: 4, end: 9 });
  assert.deepEqual(formatWritten({ text: 'ab', start: 1, end: 1 }, 'code'), { text: 'a``b', start: 2, end: 2 });
  assert.deepEqual(formatWritten({ text: 'x', start: 0, end: 1 }, 'strike'), { text: '~~x~~', start: 2, end: 3 });
});

test('a link is put round what is chosen, its address chosen to be written', () => {
  const made = formatWritten({ text: 'see the sheet', start: 4, end: 13 }, 'link');
  assert.equal(made.text, 'see [the sheet](https://)');
  assert.equal(made.text.slice(made.start, made.end), 'https://');
});

test('each line chosen is begun as a list, numbered or quoted, and ended so where each was', () => {
  const two = { text: 'one\ntwo\nthree', start: 0, end: 7 };
  assert.equal(formatWritten(two, 'bullets').text, '- one\n- two\nthree');
  assert.equal(formatWritten(two, 'numbers').text, '1. one\n2. two\nthree');
  assert.equal(formatWritten({ text: '- one\n- two\nthree', start: 0, end: 11 }, 'bullets').text, 'one\ntwo\nthree');
  const quoted = formatWritten({ text: 'said it', start: 3, end: 3 }, 'quote');
  assert.deepEqual(quoted, { text: '> said it', start: 5, end: 9 });
  assert.equal(formatWritten({ text: 'let x', start: 0, end: 5 }, 'codeblock').text, '```\nlet x\n```');
});

test('a bar too narrow for every tool keeps "…" and drops the least used first, in the bar\'s order', () => {
  assert.deepEqual(foldTools(FORMAT_TOOLS, FORMAT_DROPS, 9 * 26, 26, 26), { kept: [...FORMAT_TOOLS], dropped: [] });
  const narrow = foldTools(FORMAT_TOOLS, FORMAT_DROPS, 6 * 26, 26, 26);
  assert.deepEqual(narrow.kept, ['bold', 'italic', 'code', 'link', 'bullets']);
  assert.deepEqual(narrow.dropped, ['strike', 'numbers', 'quote', 'codeblock']);
  // The tools never named in the drops stay, however narrow.
  assert.deepEqual(foldTools(FORMAT_TOOLS, FORMAT_DROPS, 10, 26, 26).kept, ['bold', 'link', 'bullets']);
});

test('underline wraps what is chosen in two pluses, as Mythwright writes it, and unwraps it again', () => {
  const made = formatWritten({ text: 'hello', start: 0, end: 5 }, 'underline');
  assert.deepEqual(made, { text: '++hello++', start: 2, end: 7 });
  assert.equal(formatWritten(made, 'underline').text, 'hello');
});

test('a kind of line makes each line chosen a heading of its size, or words again, its old marks taken off first', () => {
  assert.equal(formatWritten({ text: 'one', start: 1, end: 1 }, 'h2').text, '## one');
  assert.equal(formatWritten({ text: '## one', start: 4, end: 4 }, 'h3').text, '### one');
  assert.equal(formatWritten({ text: '# one\ntwo', start: 0, end: 9 }, 'text').text, 'one\ntwo');
  assert.equal(formatWritten({ text: 'a\nb', start: 0, end: 3 }, 'h1').text, '# a\n# b');
  // The caret stays on the words it was in.
  assert.deepEqual(formatWritten({ text: 'one', start: 2, end: 2 }, 'h1'), { text: '# one', start: 4, end: 4 });
});

test('a to-do list begins each line chosen with an open box, and ends it so where each was', () => {
  const two = { text: 'milk\neggs', start: 0, end: 9 };
  assert.equal(formatWritten(two, 'todo').text, '- [ ] milk\n- [ ] eggs');
  assert.equal(formatWritten({ text: '- [ ] milk\n- [ ] eggs', start: 0, end: 21 }, 'todo').text, 'milk\neggs');
});

test('a card’s box has the classic’s nine tools, without underline or a to-do list, and at its usual width none goes', () => {
  const tools = CARD_TOOLS.flat();
  assert.deepEqual(CARD_TOOLS.map((run) => run.join(' ')), ['bold italic', 'link numbers bullets', 'quote code codeblock']);
  // 26 px a tool and 1 between them, ¶ 37 and two rules of 13: what a card 358 px wide has beside Source.
  const extra = 37 + 2 * 13;
  assert.deepEqual(foldRow(tools, ['codeblock', 'quote'], 289, 27, extra), { snug: false, kept: tools, dropped: [] });
});

test('a card’s tools stand closer before any goes, and only then the least used go', () => {
  const tools = CARD_TOOLS.flat();
  const extra = 37 + 2 * 13;
  assert.deepEqual(foldRow(tools, ['codeblock', 'quote'], 250, 27, extra), { snug: true, kept: tools, dropped: [] });
  assert.deepEqual(foldRow(tools, ['codeblock', 'quote'], 240, 27, extra), { snug: true, kept: ['bold', 'italic', 'link', 'numbers', 'bullets', 'code'], dropped: ['quote', 'codeblock'] });
});
