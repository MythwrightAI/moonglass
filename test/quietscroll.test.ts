import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/quietscroll.css', import.meta.url), 'utf8');
const sheet = readFileSync(new URL('../src/styles/moonglass.css', import.meta.url), 'utf8');

test('a quiet scroller is in the kit\'s sheet', () => {
  assert.match(sheet, /@import '\.\/quietscroll\.css';/);
});

test('its bar is drawn nothing at rest, the look\'s grey while the pointer is over what scrolls, and clearer as it is held', () => {
  assert.match(css, /\.mg-quiet-scroll::-webkit-scrollbar-thumb \{[^}]*background: transparent padding-box;/);
  assert.match(css, /\.mg-quiet-scroll:hover::-webkit-scrollbar-thumb \{\s*background-color: var\(--mg-quiet-scroll\);/);
  assert.match(css, /\.mg-quiet-scroll::-webkit-scrollbar-thumb:active \{[^}]*var\(--mg-quiet-scroll-here\)/);
  assert.match(css, /\.mg-quiet-scroll::-webkit-scrollbar-button \{\s*display: none;/, 'and no arrows');
});

test('where a bar cannot be drawn from the sheet, the system\'s thin one shows only while pointed at', () => {
  const fallback = css.slice(css.indexOf('@supports not selector(::-webkit-scrollbar)'));
  assert.match(fallback, /\.mg-quiet-scroll \{[^}]*scrollbar-color: transparent transparent;/);
  assert.match(fallback, /\.mg-quiet-scroll:hover \{[^}]*scrollbar-color: var\(--mg-quiet-scroll\) transparent;/);
});
