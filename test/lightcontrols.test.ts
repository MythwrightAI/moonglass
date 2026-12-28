import { test } from 'node:test';
import assert from 'node:assert/strict';

import { against, looks, sheet } from './lookcolours.ts';

// Sliders and rows of choices can be seen on a light page (moonglass-403): worked out from the colours each light look says
// and the shares the kit's sheet mixes them in. Words need 4.5 to 1, what tells a control 3 to 1.
const rules = () => [...sheet('lightcontrols.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector!.trim(), body: body! }));
const ruleOf = (end: string) => {
  const found = rules().find((one) => one.selector.split(',').some((part) => part.trim().endsWith(end)));
  assert.ok(found, `a rule for ${end}`);
  return found.body;
};
/** The share of `--mg-<token>` in the mix a rule gives `property`, the rest being `other`. */
function share(end: string, property: string, token: string, other: string): number {
  const found = new RegExp(`(?:^|[\\s;])${property}: color-mix\\(in srgb, var\\(--mg-${token}\\) (\\d+)%, ${other.replace(/[()]/g, '\\$&')}\\)`).exec(ruleOf(end));
  assert.ok(found, `${end}: its ${property} mixes --mg-${token} with ${other}`);
  return Number(found[1]) / 100;
}
const mix = (one: number[], other: number[], of: number) => one.map((part, at) => part * of + other[at]! * (1 - of));

test('every rule for them is for a light look alone', () => {
  const all = rules().flatMap((one) => one.selector.split(',').map((part) => part.trim()));
  assert.ok(all.length > 0);
  assert.deepEqual(all.filter((one) => !one.startsWith(':root[data-light] ')), []);
});

test('in every light look the words of a row of choices can be read, the chosen one among them', () => {
  const row = share('.mg-segments', 'background', 'text', 'transparent');
  const chosen = share('.mg-segments-mark', 'background', 'accent', 'transparent');
  const words = share("button:not([aria-checked='true'])", 'color', 'text', 'var(--mg-dim)');
  for (const { name, said } of looks.filter((one) => one.light)) {
    for (const under of ['raised-solid', 'panel-solid']) {
      const ground = mix(said('text')!, said(under)!, row);
      const other = against(mix(said('text')!, said('dim')!, words), ground);
      assert.ok(other >= 4.5, `${name}, on ${under}: words not chosen ${other.toFixed(2)} to 1`);
      const own = against(said('text')!, mix(said('accent')!, ground, chosen));      assert.ok(own >= 4.5, `${name}, on ${under}: the chosen one's words ${own.toFixed(2)} to 1`);
    }
  }
});

test('in every light look the edges of a line, of its knob and of the chosen one stand out', () => {
  assert.match(ruleOf('::-webkit-slider-runnable-track'), /,\s*var\(--mg-dim\);/);
  assert.match(ruleOf('::-moz-range-track'), /,\s*var\(--mg-dim\);/);
  for (const thumb of ['::-webkit-slider-thumb', '::-moz-range-thumb']) assert.match(ruleOf(thumb), /border: 1px solid var\(--mg-dim\);/);
  assert.match(ruleOf('.mg-segments-mark'), /box-shadow: inset 0 0 0 1px var\(--mg-dim\), var\(--mg-chosen-mark\);/);
  const row = share('.mg-segments', 'background', 'text', 'transparent');
  const chosen = share('.mg-segments-mark', 'background', 'accent', 'transparent');
  for (const { name, said } of looks.filter((one) => one.light)) {
    for (const under of ['raised-solid', 'panel-solid']) {
      const line = against(said('dim')!, said(under)!);
      assert.ok(line >= 3, `${name}, on ${under}: the edge of the line and of the knob ${line.toFixed(2)} to 1`);
      const ground = mix(said('text')!, said(under)!, row);
      for (const [beside, colour] of [['its row', ground], ['its own ground', mix(said('accent')!, ground, chosen)]] as const) {
        const edge = against(said('dim')!, colour);
        assert.ok(edge >= 3, `${name}, on ${under}: the edge of the chosen one against ${beside} ${edge.toFixed(2)} to 1`);
      }
    }
  }
});

// The playback bar's speeds too (moonglass-405), in the choices' own colours. The bar stands on whatever the app has, so
// the page's ground is asked as well. Its chosen speed is the button itself: no mark glides.
test('in every light look the speeds of a playback bar can be read, and the edge of the chosen one stands out', () => {
  const row = share('.mg-speeds', 'background', 'text', 'transparent');
  const chosen = share(".mg-speeds button[aria-checked='true']", 'background', 'accent', 'transparent');
  const words = share(".mg-speeds button:not([aria-checked='true'])", 'color', 'text', 'var(--mg-dim)');
  assert.match(ruleOf(".mg-speeds button[aria-checked='true']"), /box-shadow: inset 0 0 0 1px var\(--mg-dim\), var\(--mg-chosen-mark\);/);
  for (const { name, said } of looks.filter((one) => one.light)) {
    for (const under of ['raised-solid', 'panel-solid', 'bg']) {
      const ground = mix(said('text')!, said(under)!, row);
      const other = against(mix(said('text')!, said('dim')!, words), ground);
      assert.ok(other >= 4.5, `${name}, on ${under}: speeds not chosen ${other.toFixed(2)} to 1`);
      const mine = mix(said('accent')!, ground, chosen);
      const own = against(said('text')!, mine);
      assert.ok(own >= 4.5, `${name}, on ${under}: the chosen speed ${own.toFixed(2)} to 1`);
      for (const [beside, colour] of [['its row', ground], ['its own ground', mine]] as const) {
        const edge = against(said('dim')!, colour);
        assert.ok(edge >= 3, `${name}, on ${under}: the edge of the chosen speed against ${beside} ${edge.toFixed(2)} to 1`);
      }
    }
  }
});

test('the keyboard on the chosen speed keeps its glow and its edge on a light page', () => {
  assert.match(ruleOf(".mg-speeds button[aria-checked='true']:focus-visible"), /box-shadow: inset 0 0 0 1px var\(--mg-dim\), var\(--mg-chosen-mark\), var\(--mg-focus-glow, 0 0 #0000\);/);
});
