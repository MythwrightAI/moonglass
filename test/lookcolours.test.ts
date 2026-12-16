// No look lets another's colours through, and one asked for with no sheet is said (moonglass-164).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOOK_SHEETS, lookMissing, THEMES } from '../src/core/tiers.ts';

const STYLES = join(import.meta.dirname, '..', 'src', 'styles');
const read = (path: string) => readFileSync(join(STYLES, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Each rule of a sheet, its selector and the tokens it sets. */
const rules = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector!.trim(), sets: [...body!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => ({ name: name!, value: value! })) }));
/** The colours the kit's own sheet gives as a value of its own: what shows through where a look says nothing of one. */
const GIVEN = rules(read('moonglass.css')).flatMap((one) => one.sets).filter((one) => /^--mg-/.test(one.name) && /^(#[0-9a-f]{3,8}|rgba?\([^)]*\))$/i.test(one.value.trim())).map((one) => one.name);

test('every look says every colour the kit has one of its own for, dark and light', () => {
  assert.ok(GIVEN.length > 25 && GIVEN.includes('--mg-tint-teal') && GIVEN.includes('--mg-cat-1'), GIVEN.join());
  for (const look of THEMES) {
    const all = rules(read(`looks/${LOOK_SHEETS[look]}`)).filter((one) => one.selector.includes(`[data-theme='${look}']`) && !/\s\./.test(one.selector));
    for (const light of [false, true]) {
      // The kit's own are the glow look's, dark.
      if (look === 'moon' && !light) continue;
      const says = new Set(all.filter((one) => one.selector.includes('[data-light]') === light).flatMap((one) => one.sets.map((set) => set.name)));
      assert.deepEqual(GIVEN.filter((one) => !says.has(one)), [], `${look}, ${light ? 'light' : 'dark'}, shows another look's`);
    }
  }
});

test('a look asked for with no sheet is said, with the sheet to import; one that is worn is not', () => {
  assert.equal(lookMissing('calm', ' calm'), null);
  assert.match(lookMissing('calm', 'moon')!, /^The look calm is asked for .* drawn in moon's colours: import moonglass\/src\/styles\/looks\/calm\.css/);
  assert.match(lookMissing('rose-pine', '')!, /no look's own colours: import .*mythwright\.css/);
  // A look of the app's own has a sheet the kit cannot know of.
  assert.equal(lookMissing('harbour', 'moon'), null);
});

test('every look has a sheet, and its sheet says which is worn', () => {
  for (const look of THEMES) {
    const css = read(`looks/${LOOK_SHEETS[look]}`);
    assert.ok(rules(css).some((one) => one.selector.includes(`[data-theme='${look}']`) && one.sets.some((set) => set.name === '--mg-worn' && set.value.trim() === look)), look);
  }
  assert.deepEqual([...new Set(Object.values(LOOK_SHEETS))].sort(), readdirSync(join(STYLES, 'looks')).sort());
});
