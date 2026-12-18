// What is pressed to close or clear, as the owner asked (moonglass-181, 2026-12-17): a tab's close mark pointed at has
// no ground of its own, only the mark grows lighter, in every tab strip; and the browser's own clear button of every
// search box is pressed with the hand.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const sheet = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of every rule of `css` one of whose selectors is exactly `selector`, as `property: value` pairs. */
function declared(css: string, selector: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors!.split(',').some((one) => one.trim().replace(/\s+/g, ' ') === selector)) continue;
    for (const line of body!.split(';')) {
      const [property, ...value] = line.split(':');
      if (property?.trim() && value.length) out.set(property.trim(), value.join(':').trim());
    }
  }
  return out;
}

/** Each tab strip's close mark, pointed at, and where it is drawn. */
const CLOSE_MARKS = [
  { sheet: 'src/styles/tabs.css', hover: '.mg-tab-close:hover' },
  { sheet: 'src/styles/head.css', hover: '.mg-viewtab-drop:hover' },
];

test('a tab’s close mark pointed at has no ground of its own: only the mark grows lighter, in every tab strip', () => {
  for (const one of CLOSE_MARKS) {
    const rules = declared(sheet(one.sheet), one.hover);
    assert.ok(rules.size, `${one.hover} is drawn in ${one.sheet}`);
    assert.equal(rules.get('background'), undefined, `${one.hover} draws no ground`);
    assert.equal(rules.get('background-color'), undefined, `${one.hover} draws no ground`);
    assert.equal(rules.get('color'), 'var(--mg-text)', `${one.hover} takes the words' ink, lighter than the dim or faint it rests in`);
  }
});

test('the browser’s own clear button of every search box is pressed with the hand', () => {
  const rules = declared(sheet('src/styles/moonglass.css'), "input[type='search']::-webkit-search-cancel-button");
  assert.equal(rules.get('cursor'), 'pointer');
});
