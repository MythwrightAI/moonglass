import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('a card title is underlined on hover only when openable and at rest', () => {
  const css = readFileSync(new URL('../src/styles/board.css', import.meta.url), 'utf8');
  assert.match(css, /\.mg-board\[data-openable\]:not\(\[data-moving\]\) \[data-card-title\]:hover\s*\{[^}]*text-decoration: underline/);
});
