import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEW_TAB, openAfterMove, openAfterRemove, tabName, tabStep } from '../src/core/tabsblock.ts';

test('a tab is named on one line and apart from the block\'s others by a number', () => {
  assert.equal(tabName('  Field   notes ', ['Notes']), 'Field notes');
  assert.equal(tabName('Notes', ['Notes', 'News']), 'Notes 2');
  assert.equal(tabName(NEW_TAB, [NEW_TAB, `${NEW_TAB} 2`]), `${NEW_TAB} 3`);
  assert.equal(tabName('   ', ['Notes']), '');
});

test('the arrows go along the row round its ends, Home and End to the first and last', () => {
  assert.equal(tabStep('ArrowRight', 2, 3), 0);
  assert.equal(tabStep('ArrowLeft', 0, 3), 2);
  assert.equal(tabStep('Home', 2, 3), 0);
  assert.equal(tabStep('End', 0, 3), 2);
  assert.equal(tabStep('ArrowDown', 0, 3), null);
  assert.equal(tabStep('ArrowRight', 0, 0), null);
});

test('the tab open stays open as tabs are moved and removed round it', () => {
  assert.equal(openAfterMove(0, 0, 2), 2);
  assert.equal(openAfterMove(1, 0, 2), 0);
  assert.equal(openAfterMove(1, 2, 0), 2);
  assert.equal(openAfterMove(0, 1, 2), 0);
  assert.equal(openAfterRemove(2, 0, 3), 1);
  assert.equal(openAfterRemove(1, 1, 3), 1);
  assert.equal(openAfterRemove(2, 2, 3), 1);
  assert.equal(openAfterRemove(0, 1, 3), 0);
});
