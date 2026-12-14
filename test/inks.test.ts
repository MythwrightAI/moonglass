import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barMenuAt, BLOCK_TURNS, blockMenuItems, inkMenu, inkSaid, TURN_INTO, turnMenu, WORD_INKS, wordInkOf } from '../src/core/inks.ts';

test("the palette is Mythwright's eight, in its order, each said with a capital", () => {
  assert.deepEqual([...WORD_INKS], ['grey', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive']);
  assert.equal(inkSaid('olive'), 'Olive');
  assert.equal(wordInkOf('blue'), 'blue');
  assert.equal(wordInkOf('#00f'), null, 'only a name of the palette');
  assert.equal(wordInkOf(undefined), null);
});

test('a colour menu offers Default and the palette under its heading, what the words all have checked', () => {
  const text = inkMenu('text', null);
  assert.equal(text.heading, 'Text colour');
  assert.deepEqual(text.lines.map((one) => one.id), ['', ...WORD_INKS]);
  assert.equal(text.lines.find((one) => one.checked)?.label, 'Default');
  const ground = inkMenu('ground', 'amber');
  assert.equal(ground.heading, 'Background');
  assert.equal(ground.label, 'Background colour');
  assert.deepEqual(ground.lines.filter((one) => one.checked).map((one) => one.id), ['amber']);
  assert.deepEqual(ground.lines[2]!.ink, { side: 'ground', colour: 'amber' });
});

test('Turn into offers eight kinds of line, what the line is checked, and none where it is none of them', () => {
  assert.deepEqual(TURN_INTO.map((one) => one.id), ['text', 'h1', 'h2', 'h3', 'bullets', 'numbers', 'todo', 'quote']);
  assert.deepEqual(turnMenu('h2').lines.filter((one) => one.checked).map((one) => one.id), ['h2']);
  assert.equal(turnMenu(null).lines.some((one) => one.checked), false);
});

test("a bar's menu stands under it, over it where the window has no room under it, and inside the window across", () => {
  const view = { width: 1000, height: 800 };
  assert.deepEqual(barMenuAt({ left: 100, top: 200, bottom: 234 }, { left: 160 }, { width: 170, height: 300 }, view), { left: 60, above: false });
  assert.equal(barMenuAt({ left: 100, top: 500, bottom: 534 }, { left: 100 }, { width: 170, height: 300 }, view).above, true);
  assert.equal(barMenuAt({ left: 100, top: 100, bottom: 600 }, { left: 100 }, { width: 170, height: 300 }, view).above, false, 'nor room over it: under');
  assert.deepEqual(barMenuAt({ left: 700, top: 200, bottom: 234 }, { left: 900 }, { width: 170, height: 100 }, view), { left: 122, above: false }, 'its right 8 px inside the window');
});

test("a block's menu: what it may be turned into, what it is checked, then apart what is done to it, a line only where it does something", () => {
  const middle = blockMenuItems({ kind: 'text', at: 1, of: 3, comments: true });
  const said = middle.map((one) => (one.kind === 'separator' ? '—' : one.kind === 'heading' ? `[${one.label}]` : one.label));
  assert.deepEqual(said, ['[Turn into]', ...BLOCK_TURNS.map((one) => one.label), '—', 'Duplicate', 'Move up', 'Move down', 'Comment', 'Delete']);
  assert.deepEqual(middle.filter((one) => one.kind !== 'separator' && one.kind !== 'heading' && one.checked).map((one) => (one.kind === 'separator' || one.kind === 'heading' ? '' : one.id)), ['turn:text']);
  const last = middle.at(-1)!;
  assert.equal('danger' in last && last.danger, true, 'Delete in the error ink');
  const first = blockMenuItems({ kind: 'h1', at: 0, of: 1 });
  assert.equal(first.some((one) => one.kind !== 'separator' && one.kind !== 'heading' && (one.id === 'up' || one.id === 'down' || one.id === 'comment')), false, 'the only block moves nowhere, and the page takes no comments');
  const divider = blockMenuItems({ kind: 'divider', at: 0, of: 2 });
  assert.equal(divider[0]!.kind !== 'heading' && divider[0]!.kind !== 'separator' && divider[0]!.id, 'duplicate', 'a divider is turned into nothing');
});
