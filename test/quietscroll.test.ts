import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/quietscroll.css', import.meta.url), 'utf8');
const sheet = readFileSync(new URL('../src/styles/moonglass.css', import.meta.url), 'utf8');
/** What is quiet: a scroller saying `mg-quiet-scroll`, and a part saying `mg-quiet-scrolls` with every scroller in it. */
const QUIET = ':is(.mg-quiet-scroll, .mg-quiet-scrolls, .mg-quiet-scrolls *)';
const at = (rest: string) => QUIET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + rest;

test("a quiet scroller is in the kit's sheet", () => {
  assert.match(sheet, /@import '\.\/quietscroll\.css';/);
});

test("its bar is drawn nothing at rest, the look's grey while the pointer is over what scrolls, and clearer as it is held", () => {
  assert.match(css, new RegExp(at('::-webkit-scrollbar-thumb \\{[^}]*background: transparent padding-box;')));
  assert.match(css, new RegExp(at(':hover::-webkit-scrollbar-thumb \\{\\s*background-color: var\\(--mg-quiet-scroll\\);')));
  assert.match(css, new RegExp(at('::-webkit-scrollbar-thumb:active \\{[^}]*var\\(--mg-quiet-scroll-here\\)')));
  assert.match(css, new RegExp(at('::-webkit-scrollbar-button \\{\\s*display: none;')), 'and no arrows');
});

test('a part of the page that says it keeps every scroller in it quiet, the kit\'s own lists among them', () => {
  for (const rule of css.match(/^\s*[:.][^{}]*\{/gm) ?? []) assert.ok(rule.includes('.mg-quiet-scrolls'), `${rule} holds for a part too`);
});

test("where a bar cannot be drawn from the sheet, the system's thin one shows only while pointed at", () => {
  const fallback = css.slice(css.indexOf('@supports not selector(::-webkit-scrollbar)'));
  assert.match(fallback, new RegExp(at(' \\{[^}]*scrollbar-color: transparent transparent;')));
  assert.match(fallback, new RegExp(at(':hover \\{[^}]*scrollbar-color: var\\(--mg-quiet-scroll\\) transparent;')));
});
