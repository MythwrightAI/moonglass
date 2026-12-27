import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { VimState, VimText } from '../src/core/vim.ts';
import { VIM_START, vimKey, vimKeyOf, vimSaid, vimSelection } from '../src/core/vim.ts';

/** Keys typed into a field: Vim's own taken by Vim, the rest typed into the field as a browser would in Insert. */
function typed(text: string, caret: number, keys: string, state: VimState = VIM_START): { state: VimState; field: VimText } {
  let field: VimText = { text, caret };
  let now = state;
  for (const key of split(keys)) {
    const done = vimKey(now, field, key);
    now = done.state;
    field = done.field;
    if (!done.handled) {
      if (key === 'Backspace') field = { text: field.text.slice(0, field.caret - 1) + field.text.slice(field.caret), caret: field.caret - 1 };
      else if (key.length === 1 || key === 'Enter') {
        const put = key === 'Enter' ? '\n' : key;
        field = { text: field.text.slice(0, field.caret) + put + field.text.slice(field.caret), caret: field.caret + 1 };
      }
    }
  }
  return { state: now, field };
}
/** `<Esc>` and `<C-r>` among plain letters. */
const split = (keys: string) => keys.match(/<Esc>|<C-r>|<C-d>|<CR>|<BS>|./gu)!.map((one) => ({ '<Esc>': 'Escape', '<C-r>': 'ctrl+r', '<C-d>': 'ctrl+d', '<CR>': 'Enter', '<BS>': 'Backspace' })[one] ?? one);
const text = (start: string, caret: number, keys: string) => typed(start, caret, keys).field.text;
const caret = (start: string, at: number, keys: string) => typed(start, at, keys).field.caret;

test('h, l, w, b, e, 0, ^ and $ move along a line, with counts', () => {
  const line = '  The body line, painted.';
  assert.equal(caret(line, 2, 'w'), 6);
  assert.equal(caret(line, 2, '3w'), 15, 'punctuation is a word of its own');
  assert.equal(caret(line, 6, 'e'), 9);
  assert.equal(caret(line, 15, 'b'), 11);
  assert.equal(caret(line, 15, 'B'), 11);
  assert.equal(caret(line, 10, '0'), 0);
  assert.equal(caret(line, 10, '^'), 2);
  assert.equal(caret(line, 2, '$'), line.length - 1);
  assert.equal(caret(line, 5, '2l'), 7);
  assert.equal(caret(line, 5, '9h'), 0, 'held to the line');
});

test('j and k keep their column across a short line; gg and G go to the first and last lines', () => {
  const lines = 'frame line\nbody\npaint shop';
  assert.equal(caret(lines, 7, 'j'), 14, 'the short line holds it at its end');
  assert.equal(caret(lines, 7, 'jj'), 23, 'and the column is kept for the next');
  assert.equal(caret(lines, 23, 'gg'), 0);
  assert.equal(caret(lines, 0, 'G'), 16);
  assert.equal(caret(lines, 0, '2G'), 11);
});

test('f, t, F and T find a letter on the line; ; and , find it again either way', () => {
  const line = 'a,b,c,d';
  assert.equal(caret(line, 0, 'f,'), 1);
  assert.equal(caret(line, 0, 'f,;'), 3);
  assert.equal(caret(line, 0, 't,'), 0, 't stops before it');
  assert.equal(caret(line, 0, '2f,'), 3);
  assert.equal(caret(line, 6, 'F,'), 5);
  assert.equal(caret(line, 0, 'f,;;,'), 3);
});

test('operators take a motion: dw, cw, d$, dfx, y and p, with counts and registers', () => {
  assert.equal(text('one two three', 0, 'dw'), 'two three');
  assert.equal(text('one two three', 0, '2dw'), 'three');
  assert.equal(text('one two three', 0, 'd2w'), 'three');
  assert.equal(text('one two three', 0, 'cwten<Esc>'), 'ten two three', 'cw changes to the word’s end, keeping the space');
  assert.equal(text('one two three', 4, 'd$'), 'one ');
  assert.equal(text('one two three', 4, 'D'), 'one ');
  assert.equal(text('one, two', 0, 'dt,'), ', two');
  assert.equal(text('one, two', 0, 'df,'), ' two');
  assert.equal(text('one two', 0, 'ywP'), 'one one two');
  assert.equal(text('one two', 0, '"ayw$"ap'), 'one twoone ');
  assert.equal(text('ab', 0, 'xp'), 'ba');
  assert.equal(text('abc', 1, 'X'), 'bc');
});

test('doubled, an operator takes whole lines: dd, 2dd, cc, yy and p below, > and < move them in and out', () => {
  const lines = 'one\ntwo\nthree';
  assert.equal(text(lines, 4, 'dd'), 'one\nthree');
  assert.equal(text(lines, 0, '2dd'), 'three');
  assert.equal(text(lines, 8, 'dd'), 'one\ntwo', 'the last line takes the newline before it');
  assert.equal(text(lines, 0, 'yyjp'), 'one\ntwo\none\nthree');
  assert.equal(text(lines, 4, 'yyP'), 'one\ntwo\ntwo\nthree');
  assert.equal(text(lines, 4, 'ccdue<Esc>'), 'one\ndue\nthree');
  assert.equal(text(lines, 0, '>>j>>'), '  one\n  two\nthree');
  assert.equal(text('    one', 0, '<<'), '  one');
});

test('text objects: iw, aw, i" and a", i( and a( (nested), ip', () => {
  assert.equal(text('the body line', 5, 'diw'), 'the  line');
  assert.equal(text('the body line', 5, 'daw'), 'the line');
  assert.equal(text('say "two words" now', 8, 'di"'), 'say "" now');
  assert.equal(text('say "two words" now', 8, 'da"'), 'say  now');
  assert.equal(text('f(a, (b), c)', 3, 'di('), 'f()');
  assert.equal(text('f(a, (b), c)', 6, 'ci(x<Esc>'), 'f(a, (x), c)');
  assert.equal(text('f(a, (b), c)', 3, 'da('), 'f');
  assert.equal(text('one\ntwo\n\nthree', 4, 'dip'), '\nthree');
});

test('Insert: i, a, I, A, o and O, what is typed going to the field, Esc back to Normal a letter left', () => {
  assert.equal(text('body', 2, 'iXY<Esc>'), 'boXYdy');
  assert.equal(text('body', 2, 'aX<Esc>'), 'bodXy');
  assert.equal(text('  body', 4, 'IX<Esc>'), '  Xbody');
  assert.equal(text('body', 0, 'A!<Esc>'), 'body!');
  assert.equal(text('one\ntwo', 0, 'onew<Esc>'), 'one\nnew\ntwo');
  assert.equal(text('one\ntwo', 4, 'Onew<Esc>'), 'one\nnew\ntwo');
  const after = typed('body', 0, 'A!<Esc>');
  assert.equal(after.field.caret, 4, 'on the letter just typed');
  assert.equal(after.state.mode, 'normal');
});

test('Visual and Visual Line choose by motions and act with d, c, y, > and o', () => {
  assert.equal(text('one two three', 4, 'vlld'), 'one  three');
  assert.equal(text('one two three', 4, 'veyP'), 'one twotwo three');
  assert.equal(text('one\ntwo\nthree', 0, 'Vjd'), 'three');
  assert.equal(text('one\ntwo', 4, 'Vd'), 'one', 'the last line takes the line break before it');
  assert.equal(text('one\ntwo\nthree', 4, 'Vcnew<Esc>'), 'one\nnew\nthree');
  assert.equal(text('one two', 4, 'vlohd'), 'oneo', 'o goes to the other end');
  assert.equal(text('say "two words"', 7, 'vi"d'), 'say ""');
  assert.equal(text('one\ntwo', 0, 'Vj>'), '  one\n  two');
  const chosen = typed('one two', 4, 'vl');
  assert.deepEqual(vimSelection(chosen.state, chosen.field), { start: 4, end: 6 });
});

test('u takes back a change and Ctrl+R puts it again; . does the last change again, typing and all', () => {
  assert.equal(text('one two three', 0, 'dwdwu'), 'two three');
  assert.equal(text('one two three', 0, 'dwdwuu'), 'one two three');
  assert.equal(text('one two three', 0, 'dwu<C-r>'), 'two three');
  assert.equal(text('a b c d', 0, 'dw..'), 'd');
  assert.equal(text('one two three', 0, 'cwX<Esc>w.'), 'X X three');
  assert.equal(text('x\ny\nz', 0, 'A;<Esc>j.j.'), 'x;\ny;\nz;');
});

test('J joins lines, r replaces letters, ~ turns their case', () => {
  assert.equal(text('one\n   two', 0, 'J'), 'one two');
  assert.equal(text('one', 0, 'rX'), 'Xne');
  assert.equal(text('one', 0, '2rX'), 'XXe');
  assert.equal(text('one', 0, '2~'), 'ONe');
});

test('the status line says the mode and the keys of a command not yet whole; a key is named as Vim names it', () => {
  assert.equal(vimSaid(VIM_START), 'NORMAL');
  assert.equal(vimSaid(typed('one', 0, '2d').state), 'NORMAL  2d');
  assert.equal(vimSaid(typed('one', 0, 'i').state), '-- INSERT --');
  assert.equal(vimSaid(typed('one', 0, 'V').state), '-- VISUAL LINE --');
  assert.equal(vimSaid(typed('one', 0, 'dz').state), 'NORMAL', 'a run that is no command is let go');
  assert.equal(vimKeyOf({ key: 'r', ctrlKey: true, metaKey: false, altKey: false }), 'ctrl+r');
  assert.equal(vimKey(VIM_START, { text: 'one', caret: 0 }, 'Escape').handled, false, 'Esc in Normal with nothing typed is left to the page');
  assert.equal(vimKey(VIM_START, { text: 'one', caret: 0 }, 'ctrl+k').handled, false, 'Ctrl and a letter is the app’s');
  assert.equal(vimKey(VIM_START, { text: 'one', caret: 0 }, 'q').handled, true, 'a letter that is no command is still Vim’s, never typed');
  assert.equal(vimKeyOf({ key: 'Shift', ctrlKey: false, metaKey: false, altKey: false }), null);
  assert.equal(vimKeyOf({ key: 'k', ctrlKey: false, metaKey: false, altKey: true }), null, 'Alt keys are the app’s');
});

test('/ and ? search forward and back round the ends; n and N find it again either way, with counts', () => {
  const lines = 'paint the body\nthen paint the roof\nand paint again';
  assert.equal(caret(lines, 0, '/paint<CR>'), 20);
  assert.equal(caret(lines, 0, '/paint<CR>n'), 39);
  assert.equal(caret(lines, 0, '/paint<CR>nn'), 0, 'round the end to the first');
  assert.equal(caret(lines, 0, '/paint<CR>2n'), 0);
  assert.equal(caret(lines, 20, '?paint<CR>'), 0);
  assert.equal(caret(lines, 20, '?paint<CR>N'), 20, 'N goes the other way');
  assert.equal(caret(lines, 0, '/zebra<CR>'), 0, 'nothing found, nothing moves');
  assert.equal(caret(lines, 0, '/paint<CR>/<CR>'), 39, 'Enter on nothing looks for the last again');
});

test('a search is typed in the status line: Backspace takes a letter off, or out of it when empty; Esc lets it go', () => {
  const half = typed('one two', 0, '/twx<BS>');
  assert.equal(vimSaid(half.state), '/tw');
  assert.equal(typed('one two', 0, '/two<Esc>').field.caret, 0);
  assert.equal(typed('one two', 0, '/<BS>').state.searching, null);
  assert.equal(typed('one two', 0, '/two<CR>').field.caret, 4);
});

test('* and # look for the whole word under the caret, forward and back', () => {
  const words = 'car cart car scar car';
  assert.equal(caret(words, 0, '*'), 9, 'not cart, not scar');
  assert.equal(caret(words, 0, '**'), 18);
  assert.equal(caret(words, 18, '#'), 9);
  assert.equal(caret(words, 0, '*N'), 0);
});

test('Ctrl+D and Ctrl+U go half the box down and up; + and - to the next and last lines’ first letter; } and { by paragraph', () => {
  const many = Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n');
  const down = vimKey(VIM_START, { text: many, caret: 0, half: 5 }, 'ctrl+d');
  assert.equal(down.handled, true);
  assert.equal(many.slice(0, down.field.caret).split('\n').length - 1, 5);
  const up = vimKey(down.state, { ...down.field, half: 5 }, 'ctrl+u');
  assert.equal(up.field.caret, 0);
  assert.equal(text(many, 0, 'd<C-d>').split('\n')[0], 'line 11', 'd and Ctrl+D take the lines between (ten where the box says none)');
  assert.equal(caret('one\n  two', 0, '+'), 6);
  assert.equal(caret('one\n  two', 6, '-'), 0);
  const paras = 'one\ntwo\n\nthree\nfour\n\nfive';
  assert.equal(caret(paras, 0, '}'), 8);
  assert.equal(caret(paras, 0, '}}'), 20);
  assert.equal(caret(paras, 20, '{'), 8);
});

test('Delete takes the letter under the caret; "_ takes words away and keeps the registers as they were', () => {
  assert.equal(vimKey(VIM_START, { text: 'abc', caret: 1 }, 'Delete').field.text, 'ac');
  assert.equal(text('one two', 0, 'yw"_dwP'), 'one two', 'what was yanked is still there to put');
});

test('Normal leaves F1 to the app while d waits for its motion', () => {
  const { state, field } = typed('two words', 0, 'd');
  const next = vimKey(state, field, 'F1');
  assert.equal(next.handled, false);
  assert.equal(next.state.pending, 'd');
  assert.equal(vimKey(next.state, next.field, 'w').field.text, 'words');
});
