import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT_DROPS, FORMAT_TOOLS, foldTools, formatWritten } from '../src/core/format.ts';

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
