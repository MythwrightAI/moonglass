import { test } from 'node:test';
import assert from 'node:assert/strict';

import { against, looks, sheet } from './lookcolours.ts';

// A moment can be seen (decision 0235): its diamond is edged in the text's colour, worked out from what each look says, in
// every look, dark and light, against the lane and against a span of each of the eight colours under it. 3 to 1 at the least.
const LEAST = 3;
/** A span's ground: its colour over the panel's, as `timeline.css` mixes it. */
const SHARE = 0.32;

test('a moment is edged in the text’s colour, and a span is mixed as this test mixes it', () => {
  const css = sheet('timeline.css');
  assert.match(css, /\.mg-timeline-moment::before \{[^}]*border: 1\.5px solid var\(--mg-text\)/);
  assert.match(css, /\.mg-timeline-span \{[^}]*color-mix\(in srgb, var\(--mg-span\) 32%, var\(--mg-panel-solid\)\)/);
});

test('in every look a moment’s edge stands out from the lane and from a span of any colour under it', () => {
  // The eight colours are the kit's own where a look says none.
  const own = looks.find((one) => one.name.startsWith('moonglass.css') && !one.light)!;
  let mixed = 0;
  for (const { name, said } of looks) {
    const [edge, panel] = [said('text')!, said('panel-solid')!];
    assert.ok(against(edge, panel) >= LEAST, `${name}: on the lane ${against(edge, panel).toFixed(2)} to 1`);
    for (let n = 1; n <= 8; n += 1) {
      const colour = said(`cat-${n}`) ?? own.said(`cat-${n}`);
      if (!colour) continue;
      mixed += 1;
      const ground = colour.map((one, at) => one * SHARE + panel[at]! * (1 - SHARE));
      assert.ok(against(edge, ground) >= LEAST, `${name}: on a span of colour ${n} ${against(edge, ground).toFixed(2)} to 1`);
    }
  }
  assert.equal(mixed, looks.length * 8, 'every colour of every look was read');
});
