// Where the keyboard is takes the look's ink for it at every tier, the accent where a look says none; what somebody chose
// stays in the accent (moonglass-373). Read from the sheets; how it looks is test/cells.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const rules = (name: string) =>
  [...readFileSync(join(STYLES, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) =>
    selectors!.split(/,(?![^(]*\))/).map((selector) => ({ name, selector: selector.trim(), body: body! })),
  );
const said = (name: string, selector: string) => {
  const found = rules(name).filter((one) => one.selector === selector);
  assert.ok(found.length, `${name} has ${selector}`);
  return found.map((one) => one.body).join('');
};
const INK = /var\(--mg-focus-ink,\s*var\(--mg-accent\)\)/g;
const plain = (body: string) => /var\(--mg-accent\)|220, 123, 50|196, 84, 10/.test(body.replace(INK, ''));

test('the frame round a cell is never in the plain accent, at any tier', () => {
  const frames = ['tiered.css', 'table.css'].flatMap((name) => [...readFileSync(join(STYLES, name), 'utf8').matchAll(/(?:--mg-cell-at:|box-shadow:\s*var\(--mg-cell-at,)[^;]*;/g)].map(([line]) => line));
  assert.equal(frames.length, 3, 'the root, the full tier and the table’s own');
  for (const line of frames) assert.ok(!plain(line), line);
});

test('grid iron says the frame and the edge in grey once, and no block of its own says the accent over it', () => {
  const grid = rules(join('looks', 'mythwright.css')).filter((one) => one.selector.startsWith(":root[data-theme='grid-iron']"));
  for (const token of ['--look-cell-at:', '--look-focus-border:']) {
    const saying = grid.filter((one) => one.body.includes(token));
    assert.equal(saying.length, 1, `${token} is said by ${saying.map((one) => one.selector).join(' and ')}`);
    assert.ok(!plain(saying[0]!.body.split(token)[1]!.split(';')[0]!), token);
  }
});

const ROW = ".mg-row[aria-selected='true']";
const AT = `${ROW}:not(:where(.mg-row-picked))`;
const TICKED = `${ROW}:where(.mg-row-picked)`;
const ROWS: [string, (row: string) => string][] = [
  ['moonglass.css', (row) => row],
  ['moonglass.css', (row) => `${row} .mg-frozen`],
  ['tiered.css', (row) => row],
  ['table.css', (row) => row],
  ['table.css', (row) => `.mg-table[data-pinned] ${row} > :is(.mg-cell-tools, .mg-cell-menu)`],
  [join('looks', 'mythwright.css'), (row) => `:root[data-theme='grid-iron'] ${row}`],
  [join('looks', 'mythwright.css'), (row) => `:root[data-theme='grid-iron'][data-light] ${row}`],
];
// The bar follows the ink where a look says one, and is the look's own token where it says none.
const BAR = /var\(--mg-row-at,\s*var\(--mg-row-chosen\)\)/;

test('the row the arrows are on is never in the plain accent', () => {
  for (const [name, selector] of ROWS) {
    const body = said(name, selector(AT)).replace(BAR, '');
    assert.ok(!plain(body) && !/var\(--mg-row-chosen\)/.test(body), `${name}: ${selector(AT)} { ${body.trim()} }`);
  }
  assert.match(said('tiered.css', AT), /--mg-row-at:[^;]*var\(--mg-focus-ink\)/);
  assert.match(said('tiered.css', AT), BAR);
});

test('a ticked row stays in the accent', () => {
  for (const [name, selector] of ROWS) assert.match(said(name, selector(TICKED)), /--mg-accent|--mg-row-chosen|220, 123, 50|196, 84, 10/, `${name}: ${selector(TICKED)}`);
});

test('the lit line of a short list is in the keyboard’s ink', () => {
  const lit: [string, string][] = [
    ['composer.css', ".mg-composer-offers li[aria-selected='true']"],
    ['code.css', ".mg-code-help [aria-selected='true']"],
    ['code.css', ".mg-code-help [role='option']:hover"],
    ['search.css', ".mg-search-offers li[aria-selected='true']"],
    ['emoji.css', ".mg-emoji-one[aria-selected='true']"],
    ['calendar.css', ".mg-week-day[aria-selected='true']"],
    ['layouts.css', ".mg-month-day[aria-selected='true']"],
    ['fields.css', ".mg-tagbox-lines li[aria-selected='true']"],
  ];
  for (const [name, selector] of lit) {
    const body = said(name, selector).replace(/var\(--mg-lit-words,\s*var\(--mg-accent\)\)/, '');
    assert.match(body, INK, `${name}: ${selector}`);
    assert.ok(!plain(body), `${name}: ${selector} { ${body.trim()} }`);
  }
  assert.match(said('search.css', ".mg-search-offers li[aria-selected='true']"), /--mg-lit-words:[^;]*var\(--mg-text\)[^;]*var\(--mg-focus-ink\)/);
});

test('what somebody chose stays in the accent, though it looks alike', () => {
  const chosen: [string, string][] = [
    ['parts.css', ".mg-tree li[aria-selected='true']"],
    ['sessions.css', '.mg-session-results [aria-selected=true]'],
    ['head.css', ".mg-viewtab[aria-selected='true']"],
    ['dialog.css', ".mg-dialog-section[aria-selected='true']"],
    ['fields.css', ".mg-calendar-day[aria-selected='true']"],
    ['fields.css', ".mg-listbox li[aria-selected='true']"],
    ['viewer.css', ".mg-viewer-thumb[aria-selected='true']"],
  ];
  for (const [name, selector] of chosen) assert.ok(plain(said(name, selector)), `${name}: ${selector}`);
});
