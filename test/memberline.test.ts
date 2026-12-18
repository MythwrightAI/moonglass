// A member's line as a box (moonglass-194): what a `PanelLine look="member-box"` is made of. The whole box may be pressed
// and an act of the app's in it is still its own button, so neither may stand inside the other; how an agent stands is
// said in words and not by a dot alone; and the looks there were are drawn as they were. How it measures is
// test/faces.mjs's. The part keeps no state, so it is called as it is and what it gives back is read.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, 'node_modules');
const skip = existsSync(join(modules, 'esbuild')) ? false : 'esbuild is not there';

interface Node {
  type: unknown;
  props: Record<string, unknown> & { children?: unknown };
}
type Line = (props: Record<string, unknown>) => Node;

async function panelLine(): Promise<Line> {
  const esbuild = (await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href)) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }> };
  const built = await esbuild.build({ entryPoints: [join(ROOT, 'src/preact/panel.tsx')], bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], logLevel: 'silent' });
  return ((await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString('base64')}`)) as { PanelLine: Line }).PanelLine;
}

const isNode = (one: unknown): one is Node => typeof one === 'object' && one !== null && 'type' in one && 'props' in one;
const inside = (one: unknown): unknown[] => (Array.isArray(one) ? one.flatMap(inside) : isNode(one) ? [one, ...inside(one.props.children)] : one === null || one === undefined || typeof one === 'boolean' ? [] : [one]);
const nodes = (one: unknown) => inside(one).filter(isNode);
const words = (one: unknown) => inside(one).filter((each) => !isNode(each)).join('');
const classed = (one: unknown, name: string) => nodes(one).filter((each) => String(each.props.class ?? '').split(' ').includes(name));
const buttons = (one: unknown) => nodes(one).filter((each) => each.type === 'button');
const act = { type: 'button', props: { children: 'Make manager' } };

test('a box that may be pressed and the act in it are two buttons, neither inside the other', { skip }, async () => {
  const PanelLine = await panelLine();
  const open = () => {};
  const line = PanelLine({ look: 'member-box', title: 'line-builder', onOpen: open, action: act });
  const all = buttons(line);
  assert.equal(all.length, 2);
  for (const one of all) assert.equal(buttons(one.props.children).length, 0);
  const [opens] = classed(line, 'mg-boxed-open');
  assert.equal(opens?.props.onClick, open);
  assert.equal(words(opens), 'line-builder');
});

test('a box the app opens nothing with has no button of its own', { skip }, async () => {
  const PanelLine = await panelLine();
  assert.equal(buttons(PanelLine({ look: 'member-box', title: 'Ana Moreno' })).length, 0);
});

test('what is said under the name is a line each, what is nothing left out', { skip }, async () => {
  const PanelLine = await panelLine();
  const line = PanelLine({ look: 'member-box', title: 'line-builder', said: ['Builds for the line', null, 'On SO-52041', false] });
  assert.deepEqual(classed(line, 'mg-boxed-said').map(words), ['Builds for the line', 'On SO-52041']);
  assert.deepEqual(classed(PanelLine({ look: 'member-box', title: 'a', said: 'One line' }), 'mg-boxed-said').map(words), ['One line']);
});

test('what it is stands at the right, its name in the ink of its kind, and how it stands is said in words', { skip }, async () => {
  const PanelLine = await panelLine();
  const line = PanelLine({ look: 'member-box', title: 'line-builder', kind: 'agent', what: 'agent · manager', stands: { tone: 'good', says: 'Working' } });
  assert.equal(line.props['data-kind'], 'agent');
  assert.deepEqual(classed(line, 'mg-boxed-what').map(words), ['agent · manager']);
  const [dot] = classed(line, 'mg-boxed-stands');
  assert.equal(dot?.props['data-tone'], 'good');
  assert.equal(dot?.props.role, 'img');
  assert.equal(dot?.props['aria-label'], 'Working');
});

test('the looks there were are made as they were', { skip }, async () => {
  const PanelLine = await panelLine();
  for (const look of [undefined, 'list', 'member']) {
    const line = PanelLine({ look, title: 'Install', said: 'Once', action: act });
    assert.equal(line.props['data-look'], look);
    assert.deepEqual(nodes(line).map((one) => one.props.class ?? one.type), ['mg-boxed-line', 'mg-boxed-words', 'mg-boxed-line-title', 'mg-boxed-said', 'mg-boxed-action', 'button']);
  }
});
