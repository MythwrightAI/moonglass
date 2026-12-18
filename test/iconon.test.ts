// An icon button that is on (moonglass-197, Mythwright's Follow): where the app says it is on, the same drawing filled and
// its words in the text's ink, with no ground laid, as Mythwright's bell. It is said to be pressed to whoever cannot see the
// drawing. A button pressed while what it opens is open keeps its ground as it was. How it looks is test/heads.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, 'node_modules');
const skip = existsSync(join(modules, 'esbuild')) ? false : 'esbuild is not there';

type Node = { type: unknown; props: Record<string, unknown> };
async function iconButton(): Promise<(props: Record<string, unknown>) => Node> {
  const esbuild = (await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href)) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }> };
  const built = await esbuild.build({ entryPoints: [join(ROOT, 'src/preact/head.tsx')], bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], loader: { '.css': 'empty' }, logLevel: 'silent' });
  return ((await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString('base64')}`)) as { IconButton: (props: Record<string, unknown>) => Node }).IconButton;
}

/** The rules of head.css, each selector with its body, comments taken out. */
const rules = [...readFileSync(join(ROOT, 'src/styles/head.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors!.split(',').map((selector) => ({ selector: selector.trim(), body: body! })));

test('a button the app says is on is said to be pressed, and drawn as on', { skip }, async () => {
  const IconButton = await iconButton();
  const on = IconButton({ label: 'Stop following', icon: 'bell', words: 'Following', on: true });
  assert.equal(on.props['aria-pressed'], true);
  assert.equal(on.props['data-on'], '');
  const off = IconButton({ label: 'Follow', icon: 'bell', words: 'Follow', on: false });
  assert.equal(off.props['aria-pressed'], false);
  assert.equal(off.props['data-on'], undefined);
  const plain = IconButton({ label: 'Copy link', icon: 'link' });
  assert.equal(plain.props['aria-pressed'], undefined, 'one the app says nothing of is no toggle');
  assert.equal(IconButton({ label: 'Filter', icon: 'filter', pressed: true }).props['data-on'], undefined, 'pressed is as it was');
});

test('on, its drawing is filled, in the text’s ink, with no ground but as it is pointed at', () => {
  const fill = rules.find(({ selector }) => selector === ".mg-icon-button[data-on] .mg-icon path");
  assert.match(fill?.body ?? '', /fill:\s*currentColor/);
  const bare = rules.find(({ selector, body }) => selector.startsWith('.mg-icon-button[data-on]') && /background:\s*transparent/.test(body));
  assert.ok(bare, 'a rule takes the ground away');
  assert.match(bare!.selector, /:not\(:hover\)/, 'pointed at, it has the ground every button has');
  assert.match(bare!.body, /color:\s*var\(--mg-text\)/);
});
