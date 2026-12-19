// The keyboard given a frame later goes through `focusLater` (decision 0056): only where the keyboard is still where it
// was when it was asked, or nowhere. A part's own `requestAnimationFrame(() => …focus())` gives it whatever happened in
// that frame, and takes it from what the person, or a check, chose since: the TabsBlock's tab taken the keyboard back a
// frame after its name was written, from the box a second name was already being written in (moonglass-181).
//
// No part still needs an exception (moonglass-182).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..');

const STILL = new Set<string>();

function sources(folder: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(root, folder))) {
    const path = join(folder, name);
    if (statSync(join(root, path)).isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

/** Whether a source gives the keyboard in a frame of its own: a `requestAnimationFrame(` whose call names a focus. */
const ownFrameFocus = (text: string) => /requestAnimationFrame\((?:[^;\n]|\n(?!\s*\n))*?focus/i.test(text);

test('a part gives the keyboard a frame later only through focusLater: no other does so by a frame of its own', () => {
  const found = ['src/preact', 'src/templates'].flatMap(sources).filter((path) => ownFrameFocus(readFileSync(join(root, path), 'utf8')));
  const added = found.filter((path) => !STILL.has(relative(root, join(root, path))));
  assert.deepEqual(added, [], 'give the keyboard a frame later with focusLater (src/core/keyboard.ts), never a frame of the part’s own');
  const gone = [...STILL].filter((path) => !found.includes(path));
  assert.deepEqual(gone, [], 'these no longer do so: take them off the list');
});

test('the TabsBlock gives a tab the keyboard back through focusLater', () => {
  const text = readFileSync(join(root, 'src/preact/tabsblock.tsx'), 'utf8');
  assert.ok(/focusLater\(/.test(text) && !ownFrameFocus(text));
});
