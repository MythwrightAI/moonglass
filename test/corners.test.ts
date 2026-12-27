import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

/** Every stylesheet under a folder, its own folders included. */
function sheets(folder: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(root, folder))) {
    const path = join(folder, name);
    if (statSync(join(root, path)).isDirectory()) out.push(...sheets(path));
    else if (name.endsWith('.css')) out.push(path);
  }
  return out;
}

test('no corner is rounded by a number of its own: every border-radius is one of the tokens, 0 or inherit (decisions 0021, 0023)', () => {
  const literal: string[] = [];
  for (const path of ['src', 'demo', 'starter', 'examples'].flatMap(sheets)) {
    readFileSync(join(root, path), 'utf8').split('\n').forEach((line, i) => {
      const said = /border(?:-[a-z]+)*-radius:\s*([^;]+);/.exec(line);
      if (said && !said[1]!.split(/\s+/).every((one) => one === '0' || one === 'inherit' || /^var\(--mg-radius(-small|-round|-pill|-glass|-badge|-status|-reaction|-signin|-gallery|-page-code|-page-block|-page-image|-tab)?\)$/.test(one))) literal.push(`${path}:${i + 1}: ${said[1]}`);
    });
  }
  assert.deepEqual(literal, []);
});

test('the corners are nearly square: the radius 2 px, the small one 1 px, each by the round of the look (1 as usual); round and pill kept for circles and switches', () => {
  const css = readFileSync(join(root, 'src/styles/moonglass.css'), 'utf8');
  assert.match(css, /--mg-radius: calc\(2px \* var\(--mg-round\)\);/);
  assert.match(css, /--mg-radius-small: calc\(1px \* var\(--mg-round\)\);/);
  assert.match(css, /--mg-round: 1;/);
  assert.match(css, /--mg-radius-round: 50%;/);
  assert.match(css, /--mg-radius-pill: 999px;/);
});

test('every size of text in the kit goes by the size of the look (decision 0061): a number of pixels is written times --mg-size', () => {
  const unscaled: string[] = [];
  for (const path of sheets('src/styles')) {
    readFileSync(join(root, path), 'utf8').split('\n').forEach((line, i) => {
      if (/(?<![-\w])font-size:\s*\d+(\.\d+)?px;/.test(line)) unscaled.push(`${path}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(unscaled, []);
});

test('no stylesheet writes the default accent by its numbers: a light or a ground in the accent is made from --mg-accent, so it is the app’s own (moonglass-150)', () => {
  // Moon's accent dark and light, written out. They are said where the look sets its accent and its first chart colour.
  const accents = [/#46e3ff/i, /\b70[ ,]+227[ ,]+255\b/, /#0a8fbd/i, /\b10[ ,]+143[ ,]+189\b/];
  const written: string[] = [];
  for (const path of ['src', 'demo', 'starter', 'examples'].flatMap(sheets)) {
    readFileSync(join(root, path), 'utf8').split('\n').forEach((line, i) => {
      if (accents.some((one) => one.test(line)) && !/^\s*--mg-(accent|cat-1):/.test(line)) written.push(`${path}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(written, []);
});

test('every font size in the template frame follows the size of the look', () => {
  const css = readFileSync(join(root, 'src/templates/templates.css'), 'utf8');
  assert.deepEqual([...css.matchAll(/\bfont-size\s*:[^;}]+/g)].map(([rule]) => rule).filter(rule => !rule.includes('--mg-size')), []);
});
