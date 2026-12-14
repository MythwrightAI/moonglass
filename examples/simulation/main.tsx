// An app handing the Simulation template its own model and stage (decision 0124): the wood, drawn on a 2D canvas, or
// with `?stage=3d` in three dimensions through the three module, loaded only then. Options as JSON in `?options=`, as
// the templates' page takes them. Built into dist/examples/simulation/ beside the demo.

import { simulation } from '../../src/templates/simulation/index.tsx';
import { mountTemplate } from '../../src/templates/kit.tsx';
import { wood } from './code.ts';

const query = new URLSearchParams(location.search);
let options: Record<string, unknown> = {};
try {
  options = query.get('options') ? JSON.parse(query.get('options')!) : {};
} catch {
  console.warn('?options= is not JSON; the defaults are used.');
}

const code = query.get('stage') === '3d' ? (await import('./deep.ts')).woodIn3d : wood;
const handle = mountTemplate(simulation, document.getElementById('root')!, { options: { title: 'A wood', charts: ['Trees', 'Burning'], ...options }, keep: false, code });
(window as unknown as Record<string, unknown>).moonglassTemplate = handle;
(window as unknown as Record<string, unknown>).moonglassDemo = { app: handle.app };
