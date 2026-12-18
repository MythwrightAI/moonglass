// Where the keyboard stands is shown by the thing that has it, never by an edge round the whole panel it is in, and the
// composer's field is marked by its caret alone (moonglass-201). Read from the sheets; how it looks is test/focusglow.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STYLES = join(import.meta.dirname, '../src/styles');
const sheet = (name: string) => readFileSync(join(STYLES, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = (text: string) =>
  [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors!.split(/,(?![^(]*\))/).map((selector) => ({ selector: selector.trim(), body: body! })));
const sheets = readdirSync(STYLES).filter((one) => one.endsWith('.css'));
const looks = readdirSync(join(STYLES, 'looks')).filter((one) => one.endsWith('.css'));

test('a panel with the keyboard in it keeps its edge as it was', () => {
  const held = sheets.flatMap((name) => rules(sheet(name)).filter(({ selector }) => /^\.mg-group(\[[^\]]+\])*:focus-within$/.test(selector)));
  assert.ok(held.length > 0, 'the rule is found');
  for (const { selector, body } of held) assert.doesNotMatch(body, /(border(-color)?|outline)\s*:/, `${selector} draws an edge`);
});

test('no look puts the accent into the depth of a panel with the keyboard', () => {
  const depths = looks.flatMap((name) => [...sheet(join('looks', name)).matchAll(/--look-focus-depth:\s*([^;]+);/g)].map((found) => ({ name, depth: found[1]! })));
  assert.ok(depths.length > 5, 'the looks say theirs');
  for (const { name, depth } of depths) assert.doesNotMatch(depth, /accent/, `${name}: ${depth}`);
});

test('a composer’s field draws no ring and no glow: its caret shows the keyboard', () => {
  const field = rules(sheet('composer.css')).filter(({ selector }) => selector === '.mg-composer-field:focus-visible');
  assert.equal(field.length, 1);
  assert.match(field[0]!.body, /outline:\s*none/);
  assert.match(field[0]!.body, /box-shadow:\s*none/);
});

test('everything else keeps the kit’s mark of the keyboard', () => {
  const all = rules(sheet('focus.css'));
  assert.match(all.find(({ selector }) => selector === ':focus-visible')!.body, /outline:\s*2px solid var\(--mg-focus-ring/);
  assert.ok(all.some(({ body }) => /box-shadow:\s*var\(--mg-focus-glow\)/.test(body)));
});

test('where the keyboard is drawn, it is drawn in the keyboard’s ink, the accent where a look says no other', () => {
  const bare = ['moonglass.css', 'tiered.css', ...sheets].filter((name, at, all) => all.indexOf(name) === at).flatMap((name) =>
    rules(sheet(name))
      .filter(({ selector }) => /:focus(-visible|-within)?(?![\w-])/.test(selector) && !/:hover|:active|-chosen/.test(selector))
      .filter(({ body }) => /var\(--mg-accent\)/.test(body.replace(/var\(--mg-focus-(ring|ink), var\(--mg-accent\)\)/g, '').replace(/var\(--mg-(focus-glow-inset|cell-at), [^;]*/g, '')))
      .map(({ selector }) => `${name}: ${selector}`),
  );
  assert.deepEqual(bare, []);
});

test('grid iron, dark and light, keeps its orange from the keyboard', () => {
  const said = rules(sheet(join('looks', 'mythwright.css'))).filter(({ body }) => body.includes('--mg-focus-ink:'));
  assert.deepEqual(said.map(({ selector, body }) => [selector, /--mg-focus-ink:\s*([^;]+)/.exec(body)![1]]), [[":root[data-theme='grid-iron']", 'var(--mg-dim)']]);
});

test('what scrolls and fills its room has its line inside it, where nothing cuts it off', () => {
  const page = rules(sheet('focus.css')).filter(({ selector, body }) => selector.includes('.mg-page-body') && !selector.includes('[data-opened]') && /outline:/.test(body));
  assert.equal(page.length, 1);
  assert.match(page[0]!.body, /outline-offset:\s*-1px/);
  assert.match(page[0]!.body, /box-shadow:\s*none/);
});

test('what scrolls has no line round it while it has the keyboard only because its view was just opened', () => {
  const opened = rules(sheet('focus.css')).filter(({ selector }) => selector.includes('[data-opened]'));
  assert.equal(opened.length, 1);
  assert.match(opened[0]!.body, /outline:\s*none/);
  const source = readFileSync(new URL('../src/core/keyboard.ts', import.meta.url), 'utf8');
  assert.match(source, /addEventListener\('blur', \(\) => target\.removeAttribute\('data-opened'\), \{ once: true \}\)/, 'the mark goes as it is left, so that Tab back to it draws the line');
});
