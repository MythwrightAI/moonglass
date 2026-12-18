// A button with something of its own open says so by one ground, the same for every button of the kit, and by no frame round it
// (moonglass-204). Read from the sheets; how it looks is test/paneloutlines.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const rules = readdirSync(STYLES)
  .filter((one) => one.endsWith('.css'))
  .flatMap((sheet) => [...readFileSync(join(STYLES, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ sheet, selector: selector!.trim(), body: body! })));
const open = rules.filter(({ selector }) => /\[aria-expanded='true'\]/.test(selector));

test('one rule says an open button’s ground, a look’s to change', () => {
  const own = open.filter(({ sheet }) => sheet === 'openbutton.css');
  assert.equal(own.length, 1);
  assert.match(own[0]!.body, /background:\s*var\(--mg-open,/);
  for (const one of ['.mg-icon-button', '.mg-button:not(.primary)', '.mg-reply-tool', '.mg-fold-tab']) assert.ok(own[0]!.selector.includes(one), one);
});

test('no rule draws an edge, a ring or the accent round a button as it opens', () => {
  for (const { sheet, selector, body } of open) {
    assert.doesNotMatch(body, /--mg-accent/, `${sheet}: ${selector}`);
    assert.doesNotMatch(body, /(border(-color)?|outline)\s*:\s*(?!\s|transparent)/, `${sheet}: ${selector}`);
  }
});
