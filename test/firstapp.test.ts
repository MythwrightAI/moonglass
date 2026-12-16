// The page an app's first writer reads (docs/first-app.md, moonglass-166) is short, and what it names is there.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const page = readFileSync(join(ROOT, 'docs/first-app.md'), 'utf8');
const app = join(ROOT, 'scripts/panel/app');

test('the page is read in a few minutes: under 1,100 words', () => {
  assert.ok(page.split(/\s+/).length < 1100, String(page.split(/\s+/).length));
});

test('every file it speaks of is in the app that is made, and every file made is spoken of', () => {
  const named = [...page.matchAll(/`(\w+(?:\.test)?\.(?:tsx?|css|html))`/g)].map((one) => one[1]!);
  for (const one of new Set(named)) assert.ok(existsSync(join(app, one)), one);
  for (const one of readdirSync(app)) if (one !== 'index.html') assert.ok(named.includes(one), `${one} is not spoken of`);
});

test('every page it links to is there', () => {
  for (const [, to] of page.matchAll(/\]\(([^)#]+)\)/g)) assert.ok(existsSync(join(ROOT, 'docs', to!)), to);
});

test('what it calls by name is in the kit', () => {
  const code = ['src/core/app.ts', 'src/core/history.ts', 'src/core/kept.ts', 'src/core/localfiles.ts', 'src/core/transport.ts', 'src/core/tooltip.ts', 'src/core/commands.ts', 'src/templates/kit.tsx', 'src/preact/index.ts'].map((one) => readFileSync(join(ROOT, one), 'utf8')).join('\n');
  for (const name of ['mountTemplate', 'keptStore', 'localFiles', 'History', 'TableView', 'TransportBar', 'transportCommands', 'Dialog', 'useHeard', 'tooltip', 'keysOf', 'openView', 'toasts', 'menus', 'dialogs', 'selection']) {
    assert.ok(page.includes(name), `the page says nothing of ${name}`);
    assert.match(code, new RegExp(`\\b${name}\\b`));
  }
});
