import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// What removes is drawn in the error ink only where it may be pressed (moonglass-232): the ink won over the fainter one of what
// may not, since its rule came later and was as strong.
const styles = new URL('../src/styles/', import.meta.url);
const rules = readdirSync(styles)
  .filter((one) => one.endsWith('.css'))
  .flatMap((file) => [...readFileSync(new URL(file, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ file, selector: selector!.trim(), body: body! })));

test('every rule that puts what is pressed in the error ink leaves out what may not be pressed', () => {
  // What removes: a settings line, a menu's line, a button, an act on the rows chosen.
  const removes = rules.filter(({ selector }) => /\.mg-line\[data-tone='error'\]|\.mg-menu-item\.is-danger|\.mg-button\.danger|\.mg-bulk-action\.mg-danger/.test(selector));
  assert.ok(removes.length >= 5, removes.map((one) => one.selector).join('; '));
  for (const { file, selector } of removes) assert.match(selector, /:not\((?::disabled, )?\[aria-disabled='true'\]\)/, `${file}: ${selector}`);
});
