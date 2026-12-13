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
      if (said && !said[1]!.split(/\s+/).every((one) => one === '0' || one === 'inherit' || /^var\(--mg-radius(-small|-round|-pill|-glass)?\)$/.test(one))) literal.push(`${path}:${i + 1}: ${said[1]}`);
    });
  }
  assert.deepEqual(literal, []);
});

test('the corners are nearly square: the radius 2 px, the small one 1 px; round and pill kept for circles and switches', () => {
  const css = readFileSync(join(root, 'src/styles/moonglass.css'), 'utf8');
  assert.match(css, /--mg-radius: 2px;/);
  assert.match(css, /--mg-radius-small: 1px;/);
  assert.match(css, /--mg-radius-round: 50%;/);
  assert.match(css, /--mg-radius-pill: 999px;/);
});
