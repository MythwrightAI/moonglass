// The row open beside its table stands on grey whatever else is so of it (moonglass-226): pointed at, chosen, coloured, in every
// look. Several rules say a row's ground, the looks' own among them; this one has to be the strongest, but for a row ticked.
// How it looks is test/openrow.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const rules = ['', 'looks'].flatMap((folder) => readdirSync(join(STYLES, folder)).filter((one) => one.endsWith('.css')).flatMap((sheet) =>
  [...readFileSync(join(STYLES, folder, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors!.split(/,(?![^(]*\))/).map((selector) => ({ sheet, selector: selector.trim(), body: body! }))),
));
/** How strong a selector of classes, attributes and plain conditions is: one for each, what is inside `:not` counted too, and one of `:is`. */
const strength = (selector: string) => (selector.replace(/:is\(([^,()]*)[^)]*\)/g, '$1').replace(/:not\(/g, '(').match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) ?? []).length;
const grounds = rules.filter(({ selector, body }) => /\.mg-row(?![\w-])[^\s>+~]*$/.test(selector) && /(^|;)\s*(background(-color)?|--mg-row-tint):/.test(body));
const open = grounds.filter(({ selector }) => selector.includes('[data-open]'));

test('the row open beside its table has one ground, solid, for its cells and for those that stay as it is scrolled', () => {
  assert.equal(open.length, 1);
  assert.match(open[0]!.body, /--mg-row-tint:\s*var\(--mg-row-open,/);
  assert.match(open[0]!.body, /background:\s*var\(--mg-row-tint\)/);
  assert.ok(open[0]!.selector.includes(':not(.mg-row-picked)'), 'a row ticked keeps its own');
});

test('no other rule of a row’s ground is as strong, in any look', () => {
  assert.ok(grounds.length > 10, String(grounds.length));
  for (const other of grounds.filter((one) => one !== open[0] && !one.selector.includes('.mg-row-picked'))) assert.ok(strength(other.selector) < strength(open[0]!.selector), `${other.sheet}: ${other.selector}`);
});
