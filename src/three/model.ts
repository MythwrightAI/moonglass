// A 3D model as the three module's surface (moonglass-126, M8; decision 0172), as Mythwright's client draws one
// (`views/modelview.tsx`, `model/drawing.ts`): the app reads its file into a three object (the kit fetches and decodes
// nothing) and hands it here; it is drawn among the page's colours over a floor, turned, zoomed and moved by the keys and
// gestures every surface has, and drawn only while something moves (`threeSurface`). Reset view is where it was first
// seen from, Fit the whole of it from where it is seen now, Floor shows or hides the floor; the line under it says how
// large it is and how many triangles it has.
//
//   const shown = modelIn3d({ object: read(file), app, unit: 'm' });
//   <ModelStage model={shown} name="car.glb" />

import { AmbientLight, Box3, Color, DirectionalLight, GridHelper, Group, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import type { MoonGlass, Surface } from '../core/app.ts';
import { floorOf, modelSizeSaid, wholeDistance } from '../core/model.ts';
import type { ModelShown } from '../core/model.ts';
import type { Tier } from '../core/tiers.ts';
import type { ThreeHandle } from './surface.ts';
import { threeSurface } from './surface.ts';

export interface ModelScene {
  /** The model, as the app read it. */
  object: Object3D;
  app: MoonGlass;
  /** What its figures are in: `m` for a glTF by its standard, `units` where the file says none. */
  unit?: string;
}

/** The triangles one mesh draws: by its index where it has one, else its points, held to its draw range. */
function trianglesOf(object: Object3D): number {
  const mesh = object as Object3D & { isMesh?: boolean; isInstancedMesh?: boolean; count?: number; geometry?: { index: { count: number } | null; attributes: Record<string, { count: number } | undefined>; drawRange: { count: number } } };
  if (!mesh.isMesh || !mesh.geometry) return 0;
  const points = mesh.geometry.index ? mesh.geometry.index.count : (mesh.geometry.attributes.position?.count ?? 0);
  const drawn = Math.min(points, Number.isFinite(mesh.geometry.drawRange.count) ? mesh.geometry.drawRange.count : points);
  return Math.floor(drawn / 3) * (mesh.isInstancedMesh ? (mesh.count ?? 1) : 1);
}

/** The page's colour for a token, as the browser computes it. */
function token(name: string, fallback: string): string {
  const probe = document.createElement('span');
  probe.hidden = true;
  probe.style.color = `var(${name}, ${fallback})`;
  document.body.append(probe);
  const said = getComputedStyle(probe).color;
  probe.remove();
  return said;
}

export function modelIn3d({ object, app, unit = 'm' }: ModelScene): ModelShown {
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.01, 10000);
  scene.add(new AmbientLight('#ffffff', 1.4));
  const sun = new DirectionalLight('#ffffff', 1.8);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const held = new Group();
  held.add(object);
  scene.add(held);
  held.updateMatrixWorld(true);
  const box = new Box3().setFromObject(held, true);
  const size = box.isEmpty() ? new Vector3(0, 0, 0) : box.getSize(new Vector3());
  const centre = box.isEmpty() ? new Vector3(0, 0, 0) : box.getCenter(new Vector3());
  const radius = Math.max(1e-3, Math.hypot(size.x, size.y, size.z) / 2);
  let triangles = 0;
  held.traverse((one) => {
    triangles += trianglesOf(one);
  });
  const floor = floorOf([box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z], radius);
  const grid = new GridHelper(floor.width, floor.lines, token('--mg-faint', '#888'), token('--mg-line-strong', '#555'));
  grid.position.set(floor.at[0], floor.at[1], floor.at[2]);
  scene.add(grid);
  scene.background = new Color(token('--mg-page-ground', token('--mg-bg', '#111')));
  let handle: ThreeHandle | null = null;
  let surface: Surface | null = null;
  const tier = () => (document.documentElement.dataset.tier as Tier | undefined) ?? 'reduced';
  return {
    said: modelSizeSaid([size.x, size.y, size.z], triangles, unit),
    mount(into: HTMLElement): Surface {
      surface = threeSurface(
        {
          scene,
          camera,
          frames: app.frames,
          tier,
          app,
          badge: false,
          bloom: false,
          rig: { centre, span: radius * 2.2, near: radius / 200, far: radius * 400 },
        },
        (made) => {
          handle = made;
        },
      )(into);
      return surface;
    },
    reset: () => handle?.home(),
    fit: () => handle?.rig?.frame(centre, wholeDistance(radius, camera.fov, camera.aspect)),
    seenFrom: () => [camera.position.x, camera.position.y, camera.position.z],
    floor(shown: boolean) {
      grid.visible = shown;
      app.frames.invalidate();
    },
  };
}
