import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

import { against, looks, sheet, styles } from './lookcolours.ts';

// A switch that is off can be seen (moonglass-221): worked out from what each look says, in every look, dark and light. What
// tells a control needs 3 to 1 against what it lies on.
const LEAST = 3;
const over = (under: number[], share: number) => under.map((one) => one + (255 - one) * share);

test('every look is read, dark and light', () => {
  assert.ok(looks.filter((one) => one.light).length >= 6, looks.map((one) => one.name).join('; '));
  assert.ok(looks.filter((one) => !one.light).length >= 4);
});

test('in every light look the edge and the knob of a switch that is off stand out', () => {
  for (const { name, said } of looks.filter((one) => one.light)) {
    const [ink, off] = [said('dim')!, said('switch-off')];
    assert.ok(off, `${name} says the ground of one that is off`);
    for (const ground of ['panel-solid', 'bg']) {
      const ratio = against(ink, said(ground)!);
      assert.ok(ratio >= LEAST, `${name}: its edge on ${ground} ${ratio.toFixed(2)} to 1`);
    }
    const knob = against(ink, off);
    assert.ok(knob >= LEAST, `${name}: its knob ${knob.toFixed(2)} to 1`);
  }
});

test('in every dark look its knob stands out, as it did', () => {
  for (const { name, said } of looks.filter((one) => !one.light)) {
    const ratio = against([255, 255, 255], over(said('panel-solid')!, 0.12));
    assert.ok(ratio >= LEAST, `${name}: ${ratio.toFixed(2)} to 1`);
  }
});

test('every switch the kit draws has it, and one that is on is as it was', () => {
  const css = sheet('switches.css');
  for (const part of ['.mg-switch:not([aria-checked=\'true\']) .mg-knob', ".mg-line-switch[data-on='false']", ".mg-prop-switch:not([aria-checked='true'])"]) assert.ok(css.includes(part), part);
  assert.doesNotMatch(css, /[^(]\[aria-checked='true'\]|data-on='true'/, 'no rule for one that is on');
  assert.match(css, /box-shadow: inset 0 0 0 1px var\(--mg-dim\)/);
  // A switch drawn by a class this test does not know is one nobody looked at in light.
  const known = new Set(['.mg-knob', '.mg-line-switch', '.mg-prop-switch']);
  const drawn = readdirSync(styles).filter((one) => one.endsWith('.css')).flatMap((file) => [...sheet(file).matchAll(/^(\.mg-[a-z-]*(?:switch|knob)) \{/gm)].map((one) => one[1]!));
  assert.deepEqual(drawn.filter((one) => !known.has(one) && one !== '.mg-backdrop-knob'), []);
});
