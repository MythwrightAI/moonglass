// A name that opens its thing is underlined as it is pointed at and has nothing drawn behind it (decision 0198, moonglass-249), read
// from the sheets: each kind has its underline in names.css, and no sheet gives one a ground under the pointer or the keyboard.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const rules = ['', 'looks'].flatMap((folder) => readdirSync(join(STYLES, folder)).filter((one) => one.endsWith('.css')).flatMap((sheet) =>
  [...readFileSync(join(STYLES, folder, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors!.split(/,(?![^(]*\))/).map((selector) => ({ sheet, selector: selector.trim(), body: body! }))),
));
/** What is pressed to open a thing by its name. */
const NAMES = ['mg-card-tag-words', 'mg-mentioned', 'mg-mention-chip', 'mg-crumb', 'mg-contents-list', 'mg-files-entry', 'mg-commented-line', 'mg-boxed-open', 'mg-linked-row', 'mg-prose-page', 'mg-page-line', 'named'];
const of = (name: string) => (selector: string) => new RegExp(`\\.${name}(?![\\w-])`).test(selector);

test('each kind of name is underlined as it is pointed at', () => {
  const lines = rules.filter(({ sheet, selector, body }) => sheet === 'names.css' && selector.includes(':hover') && /text-decoration: underline|border-bottom-color/.test(body));
  for (const name of NAMES) assert.ok(lines.some(({ selector }) => of(name)(selector)), name);
});

test('and none has a ground of its own then, or with the keyboard on it', () => {
  for (const { sheet, selector, body } of rules) {
    if (!/:hover|:focus-visible/.test(selector) || !NAMES.some((name) => of(name)(selector))) continue;
    const ground = /(?:^|[;\s])background(?:-color)?:\s*([^;]+);/.exec(body)?.[1]?.trim();
    assert.ok(ground === undefined || ground === 'none' || ground === 'transparent', `${sheet}: ${selector} has ${ground}`);
  }
});

test("a board card's title is one too, where a press on it opens the card and nothing is carried", () => {
  const line = rules.find(({ sheet, selector }) => sheet === 'names.css' && selector.includes('[data-card-title]:hover'));
  assert.equal(line?.selector, '.mg-board[data-openable]:not([data-moving]) [data-card-title]:hover');
  assert.match(line!.body, /text-decoration: underline/);
});
