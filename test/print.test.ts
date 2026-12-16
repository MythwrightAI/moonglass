// Printing (moonglass-165).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelAt, labelsLaid, MM, pageRule, pagesOf, paperOf, printScale, sheetOf } from '../src/core/print.ts';

test('a paper is found by its id or its name, in any case', () => {
  assert.equal(paperOf('A4')?.width, 210);
  assert.equal(paperOf('letter')?.name, 'Letter');
  assert.equal(paperOf('foolscap'), null);
});

test('a sheet turned is as wide as it was tall', () => {
  assert.deepEqual(sheetOf(paperOf('a4')!, 'landscape'), { width: 297, height: 210 });
  assert.deepEqual(sheetOf(paperOf('a4')!), { width: 210, height: 297 });
});

test('the browser is told the paper, turned, and the margin', () => {
  assert.equal(pageRule(paperOf('letter')!, 'landscape', 12.7), '@page { size: 279.4mm 215.9mm; margin: 12.7mm; }');
  assert.equal(pageRule(paperOf('a5')!), '@page { size: 148mm 210mm; margin: 10mm; }');
});

test('a view wider than the paper is made smaller to fit across it, never larger', () => {
  const a4 = paperOf('a4')!;
  assert.ok(Math.abs(printScale(1000, a4) - (190 * MM) / 1000) < 1e-9);
  assert.equal(printScale(300, a4), 1);
  assert.equal(printScale(0, a4), 1);
});

test('labels are laid as many as fit across and down, in the middle of the sheet', () => {
  const laid = labelsLaid({ width: 210, height: 297 }, { width: 63.5, height: 38.1 }, { x: 2.5, y: 0 }, 7);
  assert.equal(laid.columns, 3);
  assert.equal(laid.rows, 7);
  assert.equal(laid.perPage, 21);
  assert.ok(Math.abs(laid.left - 7.25) < 1e-9 && Math.abs(laid.top - 15.15) < 1e-9, JSON.stringify(laid));
  assert.deepEqual(labelAt(4, laid, { width: 63.5, height: 38.1 }, { x: 2.5, y: 0 }), { left: 7.25 + 66, top: laid.top + 38.1 });
  // A label larger than the sheet goes once a page.
  assert.equal(labelsLaid({ width: 100, height: 100 }, { width: 150, height: 150 }).perPage, 1);
});

test('things are put in pages, the last as full as it comes', () => {
  assert.deepEqual(pagesOf([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(pagesOf([], 21), []);
});
