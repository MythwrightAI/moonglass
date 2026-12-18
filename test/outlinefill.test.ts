// The line shown in an outline is filled (`currentFill`, moonglass-196) whatever else is so of it: pointed at, chosen, the
// keyboard there or gone. Several rules say a line's ground, some by many conditions; the fill's has to be the strongest of
// them, or the line a person is on loses its ground just as they use the outline. How it looks is test/paneloutlines.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const sheets = readdirSync(STYLES).filter((one) => one.endsWith('.css'));
const rules = sheets.flatMap((sheet) =>
  [...readFileSync(join(STYLES, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors!.split(/,(?![^(]*\))/).map((selector) => ({ sheet, selector: selector.trim(), body: body! }))),
);

/** How strong a selector of classes, attributes and plain conditions is: one for each, what is inside `:not` counted too. */
const strength = (selector: string) => (selector.replace(/:not\(/g, '(').match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) ?? []).length;
/** The rules that say the ground of a line itself, not of something in it. */
const grounds = rules.filter(({ selector, body }) => /\.mg-outline-line(?![\w-])[^\s>+~]*$/.test(selector) && /(^|;)\s*background(-color)?:/.test(body));
const fill = grounds.filter(({ selector }) => selector.includes("[data-current='filled']"));

test('the line shown has a ground of its own, the look’s third', () => {
  assert.equal(fill.length, 1, 'one rule says it');
  assert.match(fill[0]!.body, /--mg-outline-over:\s*var\(--mg-switch-off, var\(--mg-raised-solid\)\)/);
  assert.match(fill[0]!.body, /background:\s*linear-gradient\(var\(--mg-outline-over\), var\(--mg-outline-over\)\) var\(--mg-outline-begins\)/, 'from where the ground of one pointed at begins');
  assert.match(fill[0]!.selector, /\[aria-current='true'\]/);
});

test('no other rule of a line’s ground is as strong as the fill’s', () => {
  assert.ok(grounds.length > 4, 'the others are found');
  for (const other of grounds.filter((one) => one !== fill[0])) assert.ok(strength(other.selector) < strength(fill[0]!.selector), `${other.sheet}: ${other.selector}`);
});
