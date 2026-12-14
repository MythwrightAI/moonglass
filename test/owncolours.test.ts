import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrastOf, mixed, ownColourList, unreadableColours } from '../src/core/owncolours.ts';
import type { OwnColours } from '../src/core/owncolours.ts';

const IRON: OwnColours = { ground: '#0c0c0c', text: '#e9e9e9', accent: '#dc7b32', ok: '#58c08a', bad: '#f0585c', info: '#6aaaf0', agent: '#8fa8c4', card: '#f2c230' };

test("a theme's colours are worked out as Mythwright's client works them out, grounds a step at a time towards the text", () => {
  const list = ownColourList(IRON);
  assert.equal(list['--mg-bg'], '#0c0c0c');
  assert.equal(list['--mg-panel'], mixed('#0c0c0c', '#e9e9e9', 0.04));
  assert.equal(list['--mg-raised'], mixed('#0c0c0c', '#e9e9e9', 0.075));
  assert.equal(list['--mg-switch-off'], mixed('#0c0c0c', '#e9e9e9', 0.13));
  assert.equal(list['--mg-dim'], mixed('#e9e9e9', '#0c0c0c', 0.3));
  assert.equal(list['--mg-faint'], mixed('#e9e9e9', '#0c0c0c', 0.55));
  assert.equal(list['--mg-record'], '#8fa8c4');
  assert.equal(list['--mg-error'], '#f0585c');
  assert.equal(list['color-scheme'], 'dark');
  assert.equal(list['--mg-own-row-chosen'], 'rgba(220, 123, 50, 0.13)');
});

test('a light ground is worn light, with the warn and ember inks of a light look', () => {
  const list = ownColourList({ ...IRON, ground: '#f1f1f1', text: '#161616' });
  assert.equal(list['color-scheme'], 'light');
  assert.equal(list['--mg-warn'], '#8a6d00');
  assert.equal(list['--mg-bg-2'], mixed('#f1f1f1', '#ffffff', 0.6));
});

test('what is written on the accent is read against it, dark on a light accent and light on a dark one', () => {
  assert.ok(contrastOf(ownColourList({ ...IRON, accent: '#f2c230' })['--mg-accent-ink']!, '#f2c230') > 7);
  assert.ok(contrastOf(ownColourList({ ...IRON, accent: '#1f3a8a' })['--mg-accent-ink']!, '#1f3a8a') > 7);
});

test('colours that cannot be read are refused in a sentence that says what to do', () => {
  assert.equal(unreadableColours(IRON), null);
  assert.match(unreadableColours({ ...IRON, text: '#111111' }) ?? '', /too near the ground/);
  assert.match(unreadableColours({ ...IRON, accent: 'orange' }) ?? '', /accent colour is not one: write it as #rrggbb/);
  assert.match(unreadableColours(null) ?? '', /eight/);
});

test("every look of Mythwright's says an agent's ink, its own agent colour, dark and light (gap 248)", async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../src/styles/looks/mythwright.css', import.meta.url), 'utf8');
  const said = [...css.matchAll(/--mg-agent: (#[0-9a-f]{6});/g)].map((one) => one[1]);
  assert.deepEqual(said, ['#8fa8c4', '#4a637d', '#c4a7e7', '#907aa9', '#bb9af7', '#7847bd']);
  assert.equal(ownColourList(IRON)['--mg-agent'], '#8fa8c4');
});
