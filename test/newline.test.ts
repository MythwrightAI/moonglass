import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indented } from '../src/core/code.ts';
import { indentStep, lineBroken, stepBack } from '../src/core/newline.ts';

/** `|` is the caret, and two of them stand round what is marked. */
function read(given: string): { text: string; from: number; to: number } {
  const [before, ...more] = given.split('|');
  return { text: [before, ...more].join(''), from: before!.length, to: before!.length + (more.length > 1 ? more[0]!.length : 0) };
}
const said = (text: string, at: number) => `${text.slice(0, at)}|${text.slice(at)}`;
function enter(given: string, step = 4, python = true): string {
  const { text, from, to } = read(given);
  const made = lineBroken(text, from, to, step, python);
  return said(text.slice(0, made.from) + made.insert + text.slice(made.to), made.from + made.insert.length);
}
function back(given: string, step = 4): string {
  const { text, from, to } = read(given);
  const start = from < to ? from : from - (from === 0 ? 0 : stepBack(text, from, step) || 1);
  return said(text.slice(0, start) + text.slice(to), start);
}
function holds(press: (given: string) => string, all: ReadonlyArray<readonly [string, string]>) {
  for (const [given, comes] of all) assert.equal(press(given), comes, JSON.stringify(given));
}

// MoonForge's two tables, as they stand.
const ENTER = [
  ['def f():\n    x = 1|', 'def f():\n    x = 1\n    |'],
  ['def f():\n    x = 1|\n    y = 2', 'def f():\n    x = 1\n    |\n    y = 2'],
  ['x = 1|', 'x = 1\n|'],
  ['def f():|', 'def f():\n    |'],
  ['def f():\n    for a in b:|\n    return 1', 'def f():\n    for a in b:\n        |\n    return 1'],
  ['if x:  # a note|', 'if x:  # a note\n    |'],
  ['if "#" in x:|', 'if "#" in x:\n    |'],
  ['    x = "a:|"', '    x = "a:\n    |"'],
  ['x = """\n    a:|\n"""', 'x = """\n    a:\n    |\n"""'],
  ['    # first:|', '    # first:\n    |'],
  ['    x = a[1:|]', '    x = a[1:\n    |]'],
  ['d = {\n    "a":|', 'd = {\n    "a":\n    |'],
  ['    x = 1; |y = 2', '    x = 1; \n    |y = 2'],
  ['if x:\n    |', 'if x:\n    \n    |'],
  ['    |    x = 1', '    \n    |    x = 1'],
  ['|    x = 1', '\n|    x = 1'],
  ['if x:\n|y', 'if x:\n\n|y'],
  ['    a = |1\n  b| = 2', '    a = \n    | = 2'],
  ['    if x:| y|', '    if x:\n    |'],
  ['\tx|', '\tx\n\t|'],
] as const;
const BACK = [
  ['if x:\n        |', 'if x:\n    |'],
  ['    |x', '|x'],
  ['      |x', '    |x'],
  ['     |x', '    |x'],
  ['    |    x', '|    x'],
  ['x\ny\n    |', 'x\ny\n|'],
  ['x\n\n    |', 'x\n\n|'],
  ['x\n    \n    |', 'x\n    \n|'],
  ['    |', '|'],
  ['x = 1    |', 'x = 1   |'],
  ['    x|', '    |'],
  ['a\n|    b', 'a|    b'],
  ['    |    |x', '    |x'],
  ['|        |x', '|x'],
  ['\t|x', '|x'],
] as const;

test('a new line of Python begins where the one before begins, and a step further in after a colon that opens a block', () => {
  holds((given) => enter(given), ENTER);
});
test('Backspace among the first spaces of a line goes back to the next whole step, and elsewhere is the browser’s', () => {
  holds((given) => back(given), BACK);
});

test('a quote, a bracket, a comment or a joined line decides whether a colon opens a block', () => {
  holds((given) => enter(given), [
    ['x = \'\'\'it\'s:|', 'x = \'\'\'it\'s:\n|'],
    ['x = """a\n""" if y else z\nif x:|', 'x = """a\n""" if y else z\nif x:\n    |'],
    ['x = "a\\"b:|', 'x = "a\\"b:\n|'],
    ['x = "open\nif y:|', 'x = "open\nif y:\n    |'],
    ['f(")")\nwhile x:   |', 'f(")")\nwhile x:   \n    |'],
    ['if x:  # (\\|', 'if x:  # (\\\n    |'],
    ['# a \\\nif x:|', '# a \\\nif x:\n    |'],
    ['x = 1  # then:|', 'x = 1  # then:\n|'],
  ]);
});

test('a condition over several lines counts its step from the line where the statement begins', () => {
  holds((given) => enter(given), [
    ['    if (a and\n            b):|', '    if (a and\n            b):\n        |'],
    ['    if a and \\\n            b:|', '    if a and \\\n            b:\n        |'],
    ['def f(a,\n      b):|', 'def f(a,\n      b):\n    |'],
    ['    x = """\n  """; y = 1\nif (x ==\n        """\n:\n"""):|', '    x = """\n  """; y = 1\nif (x ==\n        """\n:\n"""):\n    |'],
  ]);
});

test('Enter right after the colon of a one line block makes what follows the block', () => {
  holds((given) => enter(given), [
    ['if x:| y', 'if x:\n    |y'],
    ['    else:|   y = 2\nz', '    else:\n        |y = 2\nz'],
    // Only where a step is added.
    ['    x = a[1:| 2]', '    x = a[1:\n    | 2]'],
    ['if x: |y', 'if x: \n    |y'],
  ]);
  assert.equal(enter('if x:| y', 4, false), 'if x:\n| y');
});

test('a line indented with a tab gets one more tab', () => {
  holds((given) => enter(given), [['\tif x:|', '\tif x:\n\t\t|'], ['  \tif x:|', '  \tif x:\n  \t\t|']]);
});

test('the step is what the app says', () => {
  holds((given) => enter(given, 2), [['  if x:|', '  if x:\n    |']]);
  holds((given) => back(given, 2), [['     |x', '    |x'], ['    |x', '  |x']]);
});

test('another language keeps the spaces and nothing more', () => {
  holds((given) => enter(given, 4, false), [['loop:|', 'loop:\n|'], ['    a {|', '    a {\n    |']]);
});

test('a step is a whole number from 1 to 8, and nothing else is said', () => {
  assert.deepEqual([1, 4, 8].map(indentStep), [1, 4, 8]);
  assert.deepEqual([undefined, 0, 9, 2.5, -2, NaN].map(indentStep), [0, 0, 0, 0, 0, 0]);
});

test('Tab and Shift+Tab go by the step, two spaces where none is given', () => {
  assert.deepEqual(indented('ab', 1, 1, false, 4), { text: 'a    b', from: 5, to: 5 });
  assert.equal(indented('      a\n  b', 0, 11, true, 4).text, '  a\nb');
  assert.equal(indented('a\nb', 0, 3, false, 4).text, '    a\n    b');
  assert.deepEqual(indented('ab', 1, 1, false), { text: 'a  b', from: 3, to: 3 });
  assert.equal(indented('    a', 0, 5, true).text, '  a');
});
