// The side panel, the rail and faces as the classic client draws them (moonglass-200), read from the sheets: each of its
// measures a token whose default is what the kit drew before, and its quieter inks said by Mythwright's looks alone. How it
// looks is test/grounds.mjs's, test/frame.mjs's and test/faces.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KIT_TOKENS } from '../src/core/tokens.ts';

const sheet = (name: string) => readFileSync(join(import.meta.dirname, '../src/styles', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const body = (name: string, selector: string) => [...sheet(name).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => selectors!.split(/,(?![^(]*\))/).some((one) => one.trim() === selector)).map(([, , said]) => said!).join('');

test('the room between the rail’s places, and a panel head’s marks and the room between them, are tokens that start as they were', () => {
  for (const [id, init, css, name, selector] of [
    ['rail-gap', 6, '--mg-rail-gap', 'parts.css', '.mg-rail'],
    ['outline-tool-icon', 15, '--mg-outline-tool-icon', 'outline.css', '.mg-outline-head-tool .mg-icon'],
    ['outline-tool-gap', 2, '--mg-outline-tool-gap', 'outline.css', '.mg-outline-head-row'],
  ] as const) {
    const token = KIT_TOKENS.find((one) => one.id === id);
    assert.ok(token, `there is a token ${id}`);
    assert.deepEqual([token.init, 'css' in token && token.css], [init, css]);
    assert.ok(body(name, selector).includes(`var(${css}, ${init}px)`), `${selector} reads it`);
  }
});

test('a strong line’s ink, where a hovered line’s ground begins and a rail place’s dot are quieter only where a look says', () => {
  const said = { '--mg-outline-strong-ink': ['outline.css', 'var(--mg-text)'], '--mg-outline-ground-from': ['outline.css', '0'], '--mg-rail-dot': ['rail.css', 'var(--mg-ember)'] };
  for (const [name, [file, before]] of Object.entries(said)) {
    assert.ok(sheet(file!).includes(`var(${name}, ${before})`), `${name} falls back to what it was`);
    assert.match(sheet('looks/mythwright.css'), new RegExp(`${name}:`));
  }
});

test('a strong line is in the words’ ink while it is pointed at, chosen or the one shown', () => {
  const strong = [...sheet('outline.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , said]) => said!.includes('--mg-outline-strong-ink'));
  assert.equal(strong.length, 1);
  for (const state of [':hover', "[aria-selected='true']", "[aria-current='true']"]) assert.ok(strong[0]![1]!.includes(state), state);
});
