// An app handing the Simulation template its own model and stage (decision 0124): the wood, drawn on a 2D canvas, or
// with `?stage=3d` in three dimensions through the three module, loaded only then. Options as JSON in `?options=`, as
// the templates' page takes them. Built into dist/examples/simulation/ beside the demo.

import { simulation } from '../../src/templates/simulation/index.tsx';
import { mountTemplate } from '../../src/templates/kit.tsx';
import { wood } from './code.ts';

import { scenes } from './scenes.ts';
import { render } from 'preact';
import { MoonGlass } from '../../src/core/app.ts';
import { dock, group } from '../../src/core/dock.ts';
import { SceneView } from '../../src/preact/scene.tsx';
import type { Mark } from '../../src/core/scene.ts';

const query = new URLSearchParams(location.search);
let options: Record<string, unknown> = {};
try {
  options = query.get('options') ? JSON.parse(query.get('options')!) : {};
} catch {
  console.warn('?options= is not JSON; the defaults are used.');
}

const root = document.getElementById('root')!;
if (query.get('stage') === 'many') {
  const app = new MoonGlass(dock(group('stage',[])));
  root.style.height = '100%';
  const show = (step: number) => {
    const marks = Array.from({length:2000}, (_,i): Mark => ({
      kind:'circle', key:String(i), words:'Point '+i, size:8, tone:i%2 ? 'accent' : 'green',
      x:10+20*(i%50)+6*Math.cos(i+step/12), y:8+15*Math.floor(i/50)+5*Math.sin(i+step/12),
    }));
    render(<SceneView app={app} label="Two thousand points" marks={marks} />,root);
  };
  show(0);
  Object.assign(window,{ moonglassDemo:{app,show} });
} else {
  const scene = query.get('stage') === 'scenes';
  const defaults = scene ? { title:'Moving marks', charts:['Events'], rate:5, at:0 } : { title:'A wood', charts:['Trees','Burning'] };
  const code = scene ? scenes : query.get('stage') === '3d' ? (await import('./deep.ts')).woodIn3d : wood;
  const handle = mountTemplate(simulation, root, { options: { ...defaults, ...options }, keep: false, code });
  (window as unknown as Record<string, unknown>).moonglassTemplate = handle;
  (window as unknown as Record<string, unknown>).moonglassDemo = { app: handle.app };
}
