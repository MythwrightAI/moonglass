import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// No two parts share a root class (moonglass-123): a class whose own rule (`.mg-x {` at the start of a line) is written in
// two stylesheets is two parts drawn under one name, each taking the other's look, as the visual's Sketch and the sketch
// canvas once both were `.mg-sketch`. The tiers' and the looks' sheets restyle the parts on purpose and are not read.
const STYLES = 'src/styles';
const RESTYLE = new Set(['tiered.css', 'tiers.css', 'neutral.css']);
/** One part whose rules are kept in two sheets, with why. */
const ONE_PART: Readonly<Record<string, string>> = {
  '.mg-row': "the table's row: its place and look in moonglass.css, its columns' widths in parts.css",
  '.mg-table-rows': "the table's rows: their place in moonglass.css, their columns' width in parts.css",
};

test('no two stylesheets write the own rule of one class, but one part kept in two with why', () => {
  const owners = new Map<string, Set<string>>();
  for (const file of readdirSync(STYLES).filter((name) => name.endsWith('.css') && !RESTYLE.has(name))) {
    for (const line of readFileSync(join(STYLES, file), 'utf8').split('\n')) {
      const own = /^(\.mg-[a-z0-9-]+) \{/.exec(line);
      if (own) owners.set(own[1]!, (owners.get(own[1]!) ?? new Set()).add(file));
    }
  }
  const shared = [...owners].filter(([, files]) => files.size > 1).map(([name, files]) => `${name} (${[...files].join(', ')})`);
  assert.deepEqual(shared.filter((one) => !Object.keys(ONE_PART).some((name) => one.startsWith(`${name} `))), []);
});

test("the sketch canvas's root and its parts are its own, apart from a visual's Sketch", () => {
  const canvas = readFileSync('src/preact/sketch.tsx', 'utf8') + readFileSync('src/preact/sketchbar.tsx', 'utf8');
  const visual = readFileSync('src/preact/played.tsx', 'utf8');
  assert.match(canvas, /class=\{`mg-sketchcanvas\$\{/);
  assert.ok(!/["'`\s.]mg-sketch[-"'`\s]/.test(canvas), 'the canvas draws nothing of the visual sketch');
  assert.match(visual, /class="mg-sketch"/);
  assert.ok(!/mg-sketchcanvas/.test(visual));
});
