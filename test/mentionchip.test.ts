// A page's or a card's chip rests on the look's raised grey (moonglass-179) and stays on it as it is pointed at: it is a name
// that opens its thing, so the rule under its title is what answers the pointer (decision 0198, moonglass-249).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(import.meta.dirname, '..', 'src/styles/mention.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The ground of the one rule whose selector is exactly `selector`. */
function groundOf(selector: string): string | undefined {
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectors!.trim() === selector) return /background:\s*([^;]+);/.exec(body!)?.[1];
  }
  return undefined;
}

test('a mention’s chip rests on the raised grey and stays on it as it is pointed at', () => {
  assert.equal(groundOf('.mg-mention-chip'), 'var(--mg-raised-solid)');
  assert.ok(!/\.mg-mention-chip[^{}]*:hover[^{}]*\{[^{}]*background/.test(css), 'no ground of its own under the pointer');
});
