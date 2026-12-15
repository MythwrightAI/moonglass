// The demo's Model (from the palette, moonglass-126): a 3D model on its stage as Mythwright's client shows one, here a
// small car the demo builds of boxes and wheels in place of a file an app would read; under it a stage still reading
// its model and one that cannot draw it, each saying so in its room.

import { useMemo } from 'preact/hooks';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three/webgpu';
import type { MoonGlass } from '../src/core/app.ts';
import { ModelStage } from '../src/preact/index.ts';
import { modelIn3d } from '../src/three/index.ts';

/** A car 4.2 m long of a body, a cabin and four wheels: 12 triangles a box, 4 wheels of 24 sides. */
function car(): Group {
  const paint = new MeshStandardMaterial({ color: '#3987e5' });
  const glass = new MeshStandardMaterial({ color: '#2a3340' });
  const rubber = new MeshStandardMaterial({ color: '#202020' });
  const body = new Mesh(new BoxGeometry(4.2, 0.7, 1.8), paint);
  body.position.set(0, 0.7, 0);
  const cabin = new Mesh(new BoxGeometry(2.2, 0.6, 1.6), glass);
  cabin.position.set(-0.2, 1.35, 0);
  const made = new Group();
  made.add(body, cabin);
  for (const [x, z] of [[1.4, 0.9], [1.4, -0.9], [-1.4, 0.9], [-1.4, -0.9]] as const) {
    const wheel = new Mesh(new CylinderGeometry(0.36, 0.36, 0.26, 24), rubber);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.36, z);
    made.add(wheel);
  }
  return made;
}

function Model({ app }: { app: MoonGlass }) {
  const shown = useMemo(() => modelIn3d({ object: car(), app, unit: 'm' }), []);
  // For a check: where the model is seen from.
  (window as unknown as { moonglassModel?: typeof shown }).moonglassModel = shown;
  return (
    <div class="demo-model">
      <div class="demo-model-main">
        <ModelStage model={shown} name="car.glb" kind="glTF" />
      </div>
      <div class="demo-model-small" data-case="reading">
        <ModelStage model={null} name="truck.glb" kind="glTF" />
      </div>
      <div class="demo-model-small" data-case="unable">
        <ModelStage model={null} name="tractor.glb" kind="glTF" unable="tractor.glb cannot be drawn here: this browser has no WebGL 2, or it is turned off. Download it to open it with a program that draws models." />
      </div>
    </div>
  );
}

export function addModel(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.model', name: 'Open view: Model', paletteOnly: true, run: () => app.openView('model') });
  app.views.add({ id: 'model', title: 'Model', glyph: 'cube', home: 'main', body: { kind: 'custom', component: () => <Model app={app} /> } });
}
