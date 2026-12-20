import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageLines, fenceTokens, offerRange } from '../src/core/language.ts';
import type { CodeLanguage } from '../src/core/language.ts';

test('A line carries its state through skipped rows and a fence knows the second name.', () => {
  const language: CodeLanguage = {
    names: ['ink', 'pen'],
    tokens(text, state) {
      return { tokens: [{ text, kind: state ? 'label' : 'plain' }], state: state || text === '[' };
    },
  };
  assert.equal(languageLines('a\n[\nb\nc', language).line(3)[0]?.kind, 'label');
  const tokens = fenceTokens('[\nb', 'PEN', [language]);
  assert.equal(tokens.at(-1)?.kind, 'label');
  assert.equal(tokens.map(t => t.text).join(''), '[\nb');
});

test('A long file only colours requested rows and a broken tokenizer cannot change the text.', () => {
  let calls = 0;
  const lines = languageLines('abc\n'.repeat(50000), { tokens() { calls++; return []; } });
  assert.deepEqual(lines.line(49000), [{ kind: 'plain', text: 'abc' }]);
  assert.equal(calls, 1);
});

test('An offer replaces the prefix or the range the language gives.', () => {
  assert.deepEqual(offerRange('go ab', 5, {}), [3, 5]);
  assert.deepEqual(offerRange('go @ab', 5, { from: 3, to: 6 }), [3, 6]);
});

test('An edit keeps the state before it and recomputes the changed prefix without drawing skipped rows.', () => {
  const skipped: string[] = [];
  const language: CodeLanguage = {
    tokens(text, state, stateOnly) {
      if (stateOnly) skipped.push(text);
      return { tokens: [{ kind: state ? 'label' : 'plain', text }], state: text === '[' };
    },
  };
  const before = languageLines('one\ntwo\nthree', language);
  before.line(2);
  skipped.length = 0;
  const after = languageLines('one\n[\nthree', language, before);
  assert.equal(after.line(2)[0]?.kind, 'label');
  assert.deepEqual(skipped, ['[']);
});
