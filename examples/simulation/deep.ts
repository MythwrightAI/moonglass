// The wood as a three scene (decision 0124): each tree a green block and each fire a taller orange one, on the stage's
// ground, turned by a drag and zoomed by the wheel. Built through the three module's `simIn3d`, which an app loads only
// where it wants three dimensions (three is a peer the app supplies). It reads the state and changes nothing.

import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three/webgpu';
import type { Scene } from 'three/webgpu';
import type { SimCode, SimLook } from '../../src/core/simstage.ts';
import { simIn3d } from '../../src/three/sim.ts';
import type { WoodState } from './wood.ts';
import { FIRE, TREE, woodModel } from './wood.ts';

interface Made {
  scene: Scene;
  mesh: InstancedMesh | null;
  side: number;
}

const matrix = new Matrix4();
const colour = new Color();

/** The blocks for a field `side` wide, made again when its size changes. */
function blocks(made: Made, side: number): InstancedMesh {
  if (made.mesh && made.side === side) return made.mesh;
  if (made.mesh) {
    made.scene.remove(made.mesh);
    made.mesh.geometry.dispose();
    (made.mesh.material as MeshStandardMaterial).dispose();
  }
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0 }), side * side);
  mesh.frustumCulled = false;
  made.scene.add(mesh);
  made.mesh = mesh;
  made.side = side;
  return mesh;
}

function show(made: Made, state: WoodState, look: SimLook) {
  const mesh = blocks(made, state.side);
  const half = state.side / 2;
  state.cells.forEach((cell, at) => {
    const x = at % state.side;
    const y = (at - x) / state.side;
    const tall = cell === FIRE ? 1.6 : cell === TREE ? 1 : 0;
    // An empty cell is a block too small to be seen: a scale of nothing would leave three no inverse.
    const e = matrix.elements;
    e.fill(0);
    e[0] = e[10] = tall ? 0.9 : 1e-4;
    e[5] = tall || 1e-4;
    e[12] = x - half + 0.5;
    e[13] = tall / 2;
    e[14] = y - half + 0.5;
    e[15] = 1;
    mesh.setMatrixAt(at, matrix);
    mesh.setColorAt(at, colour.set(cell === FIRE ? look.tints.orange : look.tints.green));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

export const woodIn3d: SimCode<WoodState> = {
  model: woodModel,
  stage: simIn3d<WoodState, Made>({
    build: (scene) => ({ scene, mesh: null, side: 0 }),
    show,
    centre: [0, 0, 0],
    span: 140,
    says: (state) => `A wood of ${state.side} by ${state.side} cells in three dimensions at step ${state.step}.`,
    dispose: (made) => {
      made.mesh?.geometry.dispose();
      (made.mesh?.material as MeshStandardMaterial | undefined)?.dispose();
    },
  }),
};
