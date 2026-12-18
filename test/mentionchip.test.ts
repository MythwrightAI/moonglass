// A page's or a card's chip grows stronger as it is pointed at, as pages draw it (moonglass-179): it rests on the look's
// raised grey and takes the next one, the third, under the pointer. It had the two the other way round, and sank into
// the page as it was pointed at.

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

test('a mention’s chip rests on the raised grey and takes the third, the stronger, as it is pointed at', () => {
  assert.equal(groundOf('.mg-mention-chip'), 'var(--mg-raised-solid)');
  assert.equal(groundOf('.mg-mention-chip:hover'), 'var(--mg-switch-off, var(--mg-raised-solid))');
});
