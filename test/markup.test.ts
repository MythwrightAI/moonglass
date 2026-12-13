import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// The kit draws untrusted text (AGENTS.md, Security): nothing in src/ makes markup from a string, but where it is
// listed here with its reason and shown to be fed only the kit's own text. The list is empty: the two uses there were
// (the desktop chrome's glyphs and the gallery's thumbnails) are made as elements and an image instead.
const ALLOWED: Readonly<Record<string, string>> = {};

const root = join(import.meta.dirname, '..');
const files = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx|mjs|js)$/.test(name) ? [path] : [];
  });
const MARKUP = /\b(innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/;

test('nothing in src/ makes markup from a string (innerHTML, outerHTML, insertAdjacentHTML, dangerouslySetInnerHTML)', () => {
  const found: string[] = [];
  for (const path of files(join(root, 'src'))) {
    const at = relative(root, path);
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        // A comment may name them; only code is held.
        const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
        if (MARKUP.test(code) && !ALLOWED[`${at}:${i + 1}`]) found.push(`${at}:${i + 1}: ${line.trim()}`);
      });
  }
  assert.deepEqual(found, [], 'make it as elements, or list it in ALLOWED with why only the kit’s own text can reach it');
});

test('every use listed as allowed is still there and says why', () => {
  for (const [place, why] of Object.entries(ALLOWED)) {
    const [path, line] = place.split(':');
    assert.ok(why.length > 20, `${place} says why`);
    assert.match(readFileSync(join(root, path!), 'utf8').split('\n')[Number(line) - 1] ?? '', MARKUP, `${place} is still a use`);
  }
});
