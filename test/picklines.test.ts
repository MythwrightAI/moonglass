// Two or three ways to go on (moonglass-246): each line a button that says its title and its sentence, picked by a press; one that
// cannot be picked says why in place of its sentence and is not picked. How it looks and its keys are test/picklines.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, 'node_modules');
const skip = existsSync(join(modules, 'esbuild')) ? false : 'esbuild is not there';

type Node = { type: unknown; props: { children?: unknown; class?: string; [name: string]: unknown } };
async function pickLines(): Promise<(props: Record<string, unknown>) => Node> {
  const esbuild = (await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href)) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }> };
  const built = await esbuild.build({ entryPoints: [join(ROOT, 'src/preact/picklines.tsx')], bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], logLevel: 'silent' });
  return ((await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString('base64')}`)) as { PickLines: (props: Record<string, unknown>) => Node }).PickLines;
}

const isNode = (one: unknown): one is Node => typeof one === 'object' && one !== null && 'props' in one;
const under = (one: unknown): Node[] => (Array.isArray(one) ? one.flatMap(under) : isNode(one) ? [one, ...under(one.props.children)] : []);
const words = (one: unknown): string => (Array.isArray(one) ? one.map(words).join('') : isNode(one) ? words(one.props.children) : typeof one === 'string' ? one : '');

test('a way is a button with its title, its sentence and an arrow, picked by a press', { skip }, async () => {
  const PickLines = await pickLines();
  const picked: string[] = [];
  const list = PickLines({ label: 'How to add an agent', onPick: (id: string) => picked.push(id), lines: [{ id: 'here', title: 'An agent run here', says: 'On a model you choose.', icon: 'x' }, { id: 'outside', title: 'An agent from outside' }] });
  assert.equal(list.props['aria-label'], 'How to add an agent');
  const buttons = under(list).filter((one) => one.type === 'button');
  assert.equal(buttons.length, 2);
  assert.deepEqual(under(buttons[0]).filter((one) => one.props.class).map((one) => one.props.class), ['mg-pickline', 'mg-pickline-sign', 'mg-pickline-words', 'mg-pickline-title', 'mg-pickline-says', 'mg-pickline-on']);
  assert.ok(!under(buttons[1]).some((one) => one.props.class === 'mg-pickline-sign' || one.props.class === 'mg-pickline-says'), 'no empty box and no empty line where it has neither');
  (buttons[1]!.props.onClick as () => void)();
  assert.deepEqual(picked, ['outside']);
});

test('a way that cannot be picked says why in place of its sentence, and a press does nothing', { skip }, async () => {
  const PickLines = await pickLines();
  const picked: string[] = [];
  const list = PickLines({ label: 'How', onPick: (id: string) => picked.push(id), lines: [{ id: 'here', title: 'An agent run here', says: 'On a model you choose.', refused: 'No model is set up yet.' }] });
  const button = under(list).find((one) => one.type === 'button')!;
  assert.equal(button.props['aria-disabled'], true);
  assert.equal(button.props.disabled, undefined, 'it stays in reach of the keyboard, so that why is read');
  assert.equal(words(button), 'An agent run hereNo model is set up yet.');
  (button.props.onClick as () => void)();
  assert.deepEqual(picked, []);
});
