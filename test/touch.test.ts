import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/touch.css', import.meta.url), 'utf8');
const sheet = readFileSync(new URL('../src/styles/moonglass.css', import.meta.url), 'utf8');
const frame = readFileSync(new URL('../src/templates/templates.css', import.meta.url), 'utf8');

test("the rows a finger presses are in the kit's sheet, after the outline's and the menu's own", () => {
  const at = (name: string) => sheet.indexOf(`@import './${name}.css';`);
  assert.ok(at('touch') > 0, 'touch.css is imported');
  assert.ok(at('touch') > at('outline') && at('touch') > at('menu'), 'after outline.css and menu.css, so its heights hold');
});

test('where the pointer is a finger, an outline line and a menu item are at least 44 px tall, and nothing is touched elsewhere', () => {
  const inside = css.slice(css.indexOf('@media (pointer: coarse)'));
  assert.ok(inside.length < css.length, 'its rules are held to a coarse pointer');
  assert.match(inside, /\.mg-outline-line \{\s*height: max\(44px, calc\(var\(--mg-outline-height, 28px\) \* var\(--mg-tall\)\)\);/);
  assert.match(inside, /\.mg-menu-item \{\s*height: max\(44px, calc\(28px \* var\(--mg-tall\)\)\);/);
  for (const rule of css.match(/^[^@\s/*][^{}]*\{/gm) ?? []) assert.fail(`${rule} stands outside the coarse pointer's rules`);
});

test("where the pointer is a finger, the playback bar's controls are at least 44 px tall and its buttons 36 px wide", () => {
  const inside = css.slice(css.indexOf('@media (pointer: coarse)'));
  assert.match(inside, /\.mg-tbtn \{\s*width: 36px;\s*height: max\(44px, calc\(28px \* var\(--mg-tall\)\)\);/);
  assert.match(inside, /\.mg-transport\[data-transport\] > \.mg-tbtn \{\s*flex-basis: 36px;/);
  assert.match(inside, /\.mg-speed-now,\s*\.mg-speeds button \{\s*min-width: 36px;\s*min-height: 44px;/);
  assert.match(inside, /\.mg-scrub input \{\s*height: 44px;/);
  assert.match(inside, /::-webkit-slider-thumb \{[^}]*height: 44px;/);
});

test("a template's frame is as tall as what the browser shows of the page, with the window's height for a browser that has no other", () => {
  assert.match(frame, /\.tpl \{[^}]*height: 100vh;[^}]*height: 100dvh;/);
});
