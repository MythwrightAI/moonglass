import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as syntax from '../src/core/highlight.ts';
import { codeLines } from '../src/core/code.ts';
import { fenceTokens, languageLines } from '../src/core/language.ts';

test('A RISC-V loop has the same marks in numbered lines and a fence.', () => {
  const code = '.word 0xff#data\n.Lloop: addi t0, x5, -1;step\nbnez t0,.Lloop//again\n.ascii "#;//"';
  assert.ok(syntax.knowsLanguage('ASM'));
  const tokens = fenceTokens(code, 'asm');
  assert.deepEqual(codeLines(code, 'asm'), syntax.linesOf(tokens));
  assert.equal(tokens.map(t => t.text).join(''), code);
  const of = (kind: syntax.TokenKind) => tokens.filter(t => t.kind === kind).map(t => t.text);
  assert.deepEqual(of('instruction'), ['addi', 'bnez']);
  assert.deepEqual(of('register'), ['t0', 'x5', 't0']);
  assert.deepEqual(of('label'), ['.Lloop', '.Lloop']);
  assert.deepEqual(of('keyword'), ['.word', '.ascii']);
  assert.deepEqual(of('number'), ['0xff', '-1']);
  assert.deepEqual(of('comment'), ['#data', ';step', '//again']);
  assert.deepEqual(of('string'), ['"#;//"']);
});

test('An app can supply processor names to both the editor and a fence.', () => {
  const cpu = syntax.assemblyLanguage({ instructions: ['MOV'], registers: ['r7'] });
  const code = 'mov R7, 42';
  const tokens = languageLines(code, cpu).line(0);
  assert.deepEqual(tokens, fenceTokens(code, 'asm', [cpu]));
  assert.equal(tokens[0]?.kind, 'instruction');
  assert.equal(tokens[2]?.kind, 'register');
});

test('Only the shell needs a word boundary for a hash comment.', () => {
  const shell = String.raw`colour=#ff7a3c path=1,2 '#' "#" \#hash a\ #b # comment
echo $#;#next`;
  const comments = (code: string, lang: string) => syntax.highlight(code, lang).filter(t => t.kind === 'comment').map(t => t.text);
  assert.deepEqual(comments(shell, 'shell'), ['# comment', '#next']);
  for (const lang of ['python', 'toml']) {
    assert.deepEqual(comments(`n=1#one\nx='#'#two\ny="#"#three`, lang), ['#one', '#two', '#three']);
  }
});
