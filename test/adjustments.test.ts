// The image editor's Adjustments (moonglass-190): what is kept as a slider is let go is the value it was let go at, whatever
// has been drawn by then. A double click sets a slider back and lets it go in one listener, before the panel is drawn
// again; what was kept was the model as it stood, which then put the slider back where it had been. The panel is the
// template's own, built as `test/outside.test.ts` builds a page; its model is a plain one with the same steps, for the
// template's needs a canvas.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '..');
const modules = process.env.MOONGLASS_NODE_MODULES ?? join(ROOT, 'node_modules');
const skip = existsSync(join(modules, 'esbuild')) ? false : 'esbuild is not there';

interface Adjusted {
  adjust: Record<string, number>;
}
interface Control {
  label: string;
  options: { reset: number; released: (value: number) => void };
}
interface Panel {
  state: { get: (label: string, otherwise: number) => number; set: (label: string, value: number) => void; release: (label: string) => void; listen: (heard: () => void) => void };
}
interface Steps {
  push: (state: Adjusted, label: string) => void;
  list: () => { label: string }[];
  undo: () => Adjusted | null;
}
interface Kit {
  adjustmentsPanel: (model: unknown, shown: string[]) => Panel;
  describe: (panel: Panel) => Control[];
  History: new (state: Adjusted, label: string) => Steps;
  NEUTRAL: Record<string, number>;
}

async function kit(): Promise<Kit> {
  const esbuild = (await import(pathToFileURL(join(modules, 'esbuild/lib/main.js')).href)) as { build: (options: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }> };
  const contents = ["{ adjustmentsPanel } from './src/templates/image/panels.tsx'", "{ describe } from './src/core/immediate.ts'", "{ History } from './src/core/history.ts'", "{ NEUTRAL } from './src/core/imaging.ts'"].map((one) => `export ${one};`).join('\n');
  const built = await esbuild.build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [modules], logLevel: 'silent' });
  return (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString('base64')}`)) as Kit;
}

/** The panel over a model, drawn again in a microtask after a change as Preact draws it; `slider` as it is drawn now. */
async function editor() {
  const { adjustmentsPanel, describe, History, NEUTRAL } = await kit();
  const heard = new Set<() => void>();
  const model = {
    state: { adjust: { ...NEUTRAL } } as Adjusted,
    history: null as unknown as Steps,
    tell: () => heard.forEach((one) => one()),
    listen: (one: () => void) => (heard.add(one), () => heard.delete(one)),
    commit(state: Adjusted, label: string) {
      this.state = state;
      this.history.push(state, label);
      this.tell();
    },
    show(state: Adjusted) {
      this.state = state;
      this.tell();
    },
  };
  model.history = new History(model.state, 'Open');
  const panel = adjustmentsPanel(model, ['exposure']);
  let controls = describe(panel);
  let owed = false;
  panel.state.listen(() => {
    if (owed) return;
    owed = true;
    queueMicrotask(() => ((owed = false), (controls = describe(panel))));
  });
  const slider = () => controls.find((one) => one.label === 'Exposure')!;
  return {
    slider,
    input: (value: number) => panel.state.set('Exposure', value),
    letGo: (value: number) => (panel.state.release('Exposure'), slider().options.released(value)),
    now: () => ({ slider: panel.state.get('Exposure', Number.NaN), picture: model.state.adjust.exposure, steps: model.history.list().map((one) => one.label) }),
  };
}
/** Between two listeners a browser calls itself, every microtask is run. */
const drawn = () => new Promise((done) => setImmediate(done));

test('a slider moved by a key is one step at the value it was let go at', { skip }, async () => {
  const one = await editor();
  one.input(0.6);
  await drawn();
  one.letGo(0.6);
  await drawn();
  assert.deepEqual(one.now(), { slider: 0.6, picture: 0.6, steps: ['Open', 'Exposure'] });
});

test('a double click puts a slider back to its reset value, the picture with it, as one step more', { skip }, async () => {
  const one = await editor();
  one.input(0.6);
  await drawn();
  one.letGo(0.6);
  await drawn();
  // As `ImmediateView` hears a double click: set and let go at once, nothing drawn between.
  const { reset } = one.slider().options;
  one.input(reset);
  one.letGo(reset);
  await drawn();
  assert.deepEqual(one.now(), { slider: 0, picture: 0, steps: ['Open', 'Exposure', 'Exposure'] });
});

test('a double click on a slider at its reset value already is no step', { skip }, async () => {
  const one = await editor();
  const { reset } = one.slider().options;
  one.input(reset);
  one.letGo(reset);
  await drawn();
  assert.deepEqual(one.now(), { slider: 0, picture: 0, steps: ['Open'] });
});
