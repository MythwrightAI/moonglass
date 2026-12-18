import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutEdges } from '../src/core/cutedges.ts';
import { glyphDrawing, GLYPH_NAMES } from '../src/preact/glyphpaths.ts';

const sheet = (name: string) => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), 'utf8');
const ruleOf = (css: string, selector: string) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `${selector} has a rule`);
  return css.slice(at, css.indexOf('}', at));
};

test('a row fades at an edge only where there is more past it, and one that fits at neither', () => {
  assert.deepEqual(cutEdges({ left: 0, width: 300, whole: 300 }), { left: false, right: false });
  assert.deepEqual(cutEdges({ left: 0, width: 300, whole: 300.6 }), { left: false, right: false }, 'a part of a pixel is nothing more');
  assert.deepEqual(cutEdges({ left: 0, width: 300, whole: 500 }), { left: false, right: true });
  assert.deepEqual(cutEdges({ left: 90, width: 300, whole: 500 }), { left: true, right: true });
  assert.deepEqual(cutEdges({ left: 200, width: 300, whole: 500 }), { left: true, right: false });
  assert.deepEqual(cutEdges({ left: 0, width: 0, whole: 0 }), { left: false, right: false }, 'nor one out of sight');
});

test("every row of tabs of the kit's fades: a view's, a panel's and a page's", () => {
  const css = sheet('smalllooks.css');
  for (const row of ['.mg-viewtabs', '.mg-tabsblock-row']) assert.ok(css.includes(row), row);
  for (const part of ['head.tsx', 'tabsblock.tsx']) assert.match(readFileSync(new URL(`../src/preact/${part}`, import.meta.url), 'utf8'), /useCutEdges\(row\)/, part);
});

test("a board's column has the classic's mark, and a page's icon has lines on it", () => {
  assert.ok(GLYPH_NAMES.includes('rules'));
  assert.match(readFileSync(new URL('../src/preact/board.tsx', import.meta.url), 'utf8'), /columnMark = 'rules'/);
  assert.match(glyphDrawing('page').d, /M9 12h6/);
});

test('plain blocks are ruled over, under their head and at their foot, with no ground to the head, and code is one ink', () => {
  const css = sheet('smalllooks.css');
  assert.match(ruleOf(css, '.mg-prose[data-plain] table'), /border-bottom: 1px solid var\(--mg-dim\)/);
  const cells = ruleOf(css, '.mg-prose[data-plain] :is(th, td)');
  assert.match(cells, /border: 0;/);
  assert.match(cells, /border-top: 1px solid var\(--mg-line\)/);
  assert.match(cells, /background: none/);
  assert.match(ruleOf(css, '.mg-prose[data-plain] :is(th, tbody tr:first-child > td)'), /border-top-color: var\(--mg-dim\)/);
  assert.match(ruleOf(css, ".mg-prose[data-plain] .mg-prose-code [class^='mg-tok-']"), /color: inherit/);
});

test("a form's boxes to tick are larger than the browser's, each on a line of its own room", () => {
  const css = sheet('smalllooks.css');
  assert.match(ruleOf(css, ".mg-field-form :is(input[type='checkbox'], input[type='radio'])"), /width: calc\(16px \* var\(--mg-size\)\)/);
});
