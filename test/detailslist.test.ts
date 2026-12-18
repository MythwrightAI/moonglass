// In a details list a property's name stands on its value's first line (moonglass-183, the owner, 2026-12-17): the two
// share a baseline, whatever their heights and however many lines the value has. Centred on the whole value, the name of
// one 22 lines long stood 206 px under its first. What it comes to on the page is measured by test/records.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name: string) => readFileSync(join(import.meta.dirname, '..', 'src/styles', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** What `property` is in the one rule of `css` whose selector is exactly `selector`. */
function said(css: string, selector: string, property: string): string | undefined {
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors!.trim() === selector) return new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(body!)?.[1];
  }
  return undefined;
}

test('a name in a details list shares its value’s first baseline', () => {
  assert.equal(said(read('details.css'), ".mg-inspector[data-look='details'] .mg-inspect-part", 'align-items'), 'baseline');
});

test('a value’s words come first in its line, its swatch and its suffix laid over it, so the baseline is the words’', () => {
  const css = read('canvasframe.css');
  assert.equal(said(css, '.mg-inspect-swatch', 'position'), 'absolute');
  assert.equal(said(css, '.mg-inspect-suffixed::after', 'position'), 'absolute');
});
