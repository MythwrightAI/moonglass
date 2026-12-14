// A simulation's stage as a three scene (decision 0124): what an app hands the Simulation template where its state is
// better seen in three dimensions. The app builds its scene once, in the look's colours, and shows each state on what
// it built; the scene is the three module's surface (`threeSurface`), drawn only in the app's frames and only when a
// state is shown or the camera moves, turned by a drag, zoomed by the wheel and moved by the keys every surface has.
//
//   const stage = simIn3d({ build: (scene, look) => …, show: (made, state, look) => …, centre: [0, 0, 0], span: 90 });
//   mountTemplate(simulation, root, { code: { model, stage } });

import { AmbientLight, DirectionalLight, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import type { SimLook, SimMounted, SimMountView, SimStage } from '../core/simstage.ts';
import type { Tier } from '../core/tiers.ts';
import { threeSurface } from './surface.ts';

export interface SimScene<S, T> {
  /** Makes what the scene shows, once, in the look's colours: its meshes, put in `scene`, handed back to `show`. */
  build(scene: Scene, look: SimLook): T;
  /** Shows a state on what `build` made: moved and coloured from it. Reads the state, never changes it. */
  show(made: T, state: S, look: SimLook): void;
  /** Where the camera looks, and how far it stands back to see the whole. */
  centre?: readonly [number, number, number];
  span?: number;
  /** What the stage shows, in words. */
  says?(state: S): string;
  /** What `build` made, given back when the stage goes. */
  dispose?(made: T): void;
}

export function simIn3d<S, T>(of: SimScene<S, T>): SimStage<S> {
  return {
    kind: 'mounted',
    says: of.says,
    mount(into: HTMLElement, view: SimMountView): SimMounted<S> {
      const scene = new Scene();
      const camera = new PerspectiveCamera(45, 1, 0.1, 10000);
      scene.add(new AmbientLight('#ffffff', 1.5));
      const sun = new DirectionalLight('#ffffff', 1.7);
      sun.position.set(1, 3, 2);
      scene.add(sun);
      const made = of.build(scene, view.look());
      let owed: S | null = null;
      const tier = () => (document.documentElement.dataset.tier as Tier | undefined) ?? 'reduced';
      const centre = of.centre ?? [0, 0, 0];
      const surface = threeSurface({
        scene,
        camera,
        frames: view.app.frames,
        tier,
        app: view.app,
        badge: false,
        seeThrough: true,
        bloom: false,
        rig: { centre: new Vector3(centre[0], centre[1], centre[2]), span: of.span ?? 100, near: 1, far: 5000 },
        update: () => {
          if (owed === null) return;
          of.show(made, owed, view.look());
          owed = null;
        },
      })(into);
      return {
        draw(state: S) {
          owed = state;
          view.app.frames.invalidate();
        },
        resize: (width, height, ratio) => surface.resize(width, height, ratio),
        dispose() {
          surface.dispose();
          of.dispose?.(made);
        },
      };
    },
  };
}
