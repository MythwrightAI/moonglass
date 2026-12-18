import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAR_DROPS, BAR_TOOLS, barDroppable, barDropped, barFold, barFolds, barGroups, barHas, barMore, barSaid } from '../src/core/composerbar.ts';

test("the bar has Mythwright's order: the emoji, the marks, the kind of line, the link and the lists, quote and code, Widen, then the second send", () => {
  assert.deepEqual(barHas(BAR_TOOLS, { emoji: true, widen: true, discuss: true }), ['emoji', 'bold', 'italic', 'underline', 'strike', 'lines', 'link', 'numbers', 'bullets', 'quote', 'code', 'codeblock', 'widen', 'discuss']);
  assert.deepEqual(barHas(['bold', 'h1', 'link']), ['bold', 'lines', 'link']);
});

test("as the bar narrows the block of code goes first and the second send last; bold, the link and the list never go", () => {
  const has = barHas(BAR_TOOLS, { emoji: true, widen: true, discuss: true });
  assert.equal(barDroppable(has), 11);
  assert.deepEqual(barDropped(3, has), ['codeblock', 'code', 'quote']);
  assert.deepEqual(barDropped(99, has), [...BAR_DROPS]);
  for (const kept of ['bold', 'link', 'bullets']) assert.ok(!BAR_DROPS.includes(kept as never));
  // What the bar does not have is not counted.
  assert.deepEqual(barDropped(2, barHas(['bold', 'quote', 'codeblock'])), ['codeblock', 'quote']);
});

test('"…" offers what is off the bar in its own order, the kind of line as each kind, never the second send', () => {
  const dropped = barDropped(11, barHas(BAR_TOOLS, { emoji: true, widen: true, discuss: true }));
  assert.deepEqual(barMore(dropped, BAR_TOOLS), ['emoji', 'italic', 'underline', 'strike', 'text', 'h1', 'h2', 'h3', 'numbers', 'quote', 'code', 'codeblock', 'widen']);
  assert.deepEqual(barMore(['lines'], ['h2', 'h3']), ['h2', 'h3']);
});

test('the tools stand in three groups, a group left out where none of it is on the bar', () => {
  const has = barHas(BAR_TOOLS);
  assert.deepEqual(barGroups(has, []), [
    ['bold', 'italic', 'underline', 'strike', 'lines'],
    ['link', 'numbers', 'bullets'],
    ['quote', 'code', 'codeblock'],
  ]);
  assert.deepEqual(barGroups(has, barDropped(5, has)), [['bold', 'italic', 'underline', 'strike'], ['link', 'bullets']]);
});

test('the bar draws its tools closer before it drops any, and what is off it begins with the next step', () => {
  const has = barHas(BAR_TOOLS, { emoji: true });
  assert.deepEqual(barFold(0, has), { snug: false, dropped: [] });
  assert.deepEqual(barFold(1, has), { snug: true, dropped: [] });
  assert.deepEqual(barFold(3, has), { snug: true, dropped: ['codeblock', 'code'] });
  assert.equal(barFold(barFolds(has), has).dropped.length, barDroppable(has));
});

test('the bar’s tools are called as Mythwright’s classic client calls them', () => {
  assert.deepEqual((['strike', 'quote', 'codeblock', 'bold'] as const).map(barSaid), ['Strikethrough', 'Quotation', 'Block of code', 'Bold']);
});
