// The same assembly line in 3D, on moon glass's three.js surface (src/three): the belt, a gantry over each station,
// and cars built up as they pass, moved from the line's one time so the 2D and 3D views always agree. Loaded only
// when its tab is first shown. Clicking a car or a gantry selects it, as clicking in the 2D view does.

import type { Object3D } from 'three/webgpu';
import { BoxGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3 } from 'three/webgpu';
import type { MoonGlass, Surface } from '../src/core/app.ts';
import type { FrameScheduler } from '../src/core/frames.ts';
import type { Selection } from '../src/core/selection.ts';
import type { Tier } from '../src/core/tiers.ts';
import { threeSurface } from '../src/three/index.ts';
import type { ThreeStats } from '../src/three/index.ts';
import { PAINT_HEX, paintOf, START, STATION_NAMES, stepped } from './line/scene.ts';
import type { StationKind } from './line/scene.ts';

export interface Line3dView {
  app: MoonGlass;
  frames: FrameScheduler;
  selection: Selection;
  time(): number;
  stations(): readonly StationKind[];
  tier(): Tier;
  lamp(kind: StationKind): boolean;
  neutral(): boolean;
  report(stats: ThreeStats): void;
}

const SLOT = 6;
const MOVING = 0.55;
const PRIMER = new Color('#8d95a8');

const box = (w: number, h: number, d: number, colour: string, options: { emissive?: string; intensity?: number; metal?: number } = {}) => {
  const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: options.metal ?? 0.2, emissive: options.emissive ?? '#000000', emissiveIntensity: options.intensity ?? 0 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

interface Car {
  group: Group;
  frame: Mesh;
  drive: Mesh;
  body: Mesh;
  cabin: Mesh;
  wheels: Mesh[];
  paint: MeshStandardMaterial;
}

function makeCar(): Car {
  const group = new Group();
  const frame = box(4.2, 0.35, 1.9, '#7d8aa8', { metal: 0.6 });
  frame.position.y = 0.75;
  const drive = box(1.1, 0.6, 1.1, '#ff8a3d', { emissive: '#ff8a3d', intensity: 0.6 });
  drive.position.set(1.0, 1.15, 0);
  const paint = new MeshStandardMaterial({ color: '#8d95a8', roughness: 0.35, metalness: 0.4 });
  const body = new Mesh(new BoxGeometry(4.4, 1.0, 2.0), paint);
  body.position.y = 1.4;
  const cabin = new Mesh(new BoxGeometry(2.3, 0.8, 1.8), paint);
  cabin.position.set(-0.3, 2.3, 0);
  for (const one of [body, cabin]) one.castShadow = one.receiveShadow = true;
  const wheels = [-1.4, 1.4].flatMap((x) =>
    [-1, 1].map((z) => {
      const wheel = new Mesh(new CylinderGeometry(0.5, 0.5, 0.35, 18), new MeshStandardMaterial({ color: '#111318', roughness: 0.9 }));
      wheel.geometry.rotateX(Math.PI / 2);
      wheel.position.set(x, 0.55, z * 1.0);
      wheel.castShadow = true;
      return wheel;
    }),
  );
  group.add(frame, drive, body, cabin, ...wheels);
  return { group, frame, drive, body, cabin, wheels, paint };
}

export function lineScene3d(view: Line3dView): (into: HTMLElement) => Surface {
  const scene = new Scene();
  scene.background = new Color('#070a14');
  scene.fog = new Fog('#070a14', 60, 180);
  const camera = new PerspectiveCamera(40, 1, 0.5, 600);
  scene.add(new HemisphereLight('#cfe3ff', '#2a3146', 2.2));
  const sun = new DirectionalLight('#ffffff', 3.2);
  sun.position.set(-30, 50, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 30, bottom: -30, near: 1, far: 140 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  const floor = new Mesh(new PlaneGeometry(400, 200), new MeshStandardMaterial({ color: '#1a2030', roughness: 0.95 }));
  floor.geometry.rotateX(-Math.PI / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  const belt = box(1, 0.5, 3.2, '#2a3550');
  belt.position.y = 0.25;
  scene.add(belt);
  const gantries = new Group();
  scene.add(gantries);
  const cars: Car[] = [];
  const carGroup = new Group();
  scene.add(carGroup);
  let builtFor = '';

  /** The gantries again when the stations change, each with its posts, beam and lamp. */
  const build = (kinds: readonly StationKind[]) => {
    gantries.clear();
    const length = (kinds.length + 2) * SLOT;
    belt.scale.set(length, 1, 1);
    kinds.forEach((kind, j) => {
      const g = new Group();
      g.userData.pick = `station:${kind}`;
      g.userData.kind = kind;
      g.position.x = (j + 1.5) * SLOT - length / 2;
      for (const z of [-2.2, 2.2]) {
        const post = box(0.3, 5.4, 0.3, '#5d6a85', { metal: 0.6 });
        post.position.set(0, 2.7, z);
        g.add(post);
      }
      const beam = box(0.6, 0.4, 4.8, '#5d6a85', { metal: 0.6 });
      beam.position.y = 5.4;
      const lamp = box(0.5, 0.15, 3.6, '#46e3ff', { emissive: kind === 'paint' ? '#ff8a3d' : '#46e3ff', intensity: 2 });
      lamp.position.y = 5.15;
      lamp.name = 'lamp';
      g.add(beam, lamp);
      gantries.add(g);
    });
  };

  const update = () => {
    const kinds = view.stations();
    const key = kinds.join(',');
    if (key !== builtFor) {
      builtFor = key;
      build(kinds);
    }
    const neutral = view.neutral();
    scene.background = new Color(neutral ? '#1c1c1c' : '#070a14');
    const slots = kinds.length + 2;
    const length = slots * SLOT;
    const time = view.time() + START;
    const p = stepped(time);
    const phase = time - Math.floor(time);
    const dwell = phase >= MOVING ? (phase - MOVING) / (1 - MOVING) : -1;
    const selected = view.selection.current;
    for (const g of gantries.children) {
      const lamp = g.children.find((one) => one.name === 'lamp') as Mesh | undefined;
      const kind = g.userData.kind as StationKind;
      if (lamp) {
        const on = view.lamp(kind);
        (lamp.material as MeshStandardMaterial).emissiveIntensity = !on ? 0 : neutral ? 0.4 : dwell >= 0 ? 1 + 3 * Math.sin(Math.PI * dwell) : 1;
      }
      g.scale.set(1, 1, selected === `station:${kind}` ? 1.08 : 1);
    }
    const first = Math.ceil(p - slots - 1);
    const last = Math.floor(p + 1);
    while (cars.length < last - first + 1) {
      const car = makeCar();
      cars.push(car);
      carGroup.add(car.group);
    }
    cars.forEach((car, i) => {
      const k = first + i;
      const u = p - k;
      const showing = k <= last && u >= -1 && u <= slots;
      car.group.visible = showing;
      if (!showing) return;
      car.group.userData.pick = `car:${k}`;
      car.group.position.set(u * SLOT + SLOT / 2 - length / 2, 0.5, 0);
      const amount = (j: number) => (u > j + 1 + 1e-6 ? 1 : Math.abs(u - (j + 1)) < 1e-6 && dwell >= 0 ? dwell : u > j + 1 - 1e-6 ? 1 : 0);
      const has = (kind: StationKind) => {
        const j = kinds.indexOf(kind);
        return j < 0 ? 0 : amount(j);
      };
      const set = (part: Object3D, a: number) => {
        part.visible = a > 0.01;
        part.scale.setScalar(0.6 + 0.4 * a);
      };
      set(car.frame, has('frame'));
      set(car.drive, has('drivetrain'));
      set(car.body, has('body'));
      set(car.cabin, has('body'));
      for (const wheel of car.wheels) set(wheel, has('wheels'));
      car.paint.color.lerpColors(PRIMER, new Color(PAINT_HEX[paintOf(k)]!), has('paint'));
      car.paint.emissive.set(selected === `car:${k}` ? '#46e3ff' : '#000000');
      car.paint.emissiveIntensity = selected === `car:${k}` ? 0.35 : 0;
    });
  };

  const length = () => (view.stations().length + 2) * SLOT;
  return threeSurface({
    scene,
    camera,
    frames: view.frames,
    tier: view.tier,
    update,
    pickable: () => [...carGroup.children.filter((one) => one.visible), ...gantries.children],
    pick: (pick) => view.selection.select(pick, '3d'),
    labels: () =>
      gantries.children.map((g) => {
        const kind = g.userData.kind as StationKind;
        return { id: kind, text: STATION_NAMES[kind], at: new Vector3(g.position.x, 6.4, 0), selected: view.selection.is(`station:${kind}`) };
      }),
    pickLabel: (kind) => view.selection.select(`station:${kind}`, '3d'),
    bloom: { strength: 0.6, radius: 0.4, threshold: 0.8 },
    rig: { centre: new Vector3(0, 1.5, 0), span: length() * 0.85, near: 6, far: 200 },
    report: view.report,
    app: view.app,
    // F frames what is selected: a gantry, or a car where it is now.
    frameSelection: (rig) => {
      const pick = view.selection.current;
      const target = pick?.startsWith('station:') ? gantries.children.find((g) => g.userData.pick === pick) : pick?.startsWith('car:') ? carGroup.children.find((c) => c.visible && c.userData.pick === pick) : undefined;
      if (target) rig.frame(new Vector3(target.position.x, 2, 0), 18);
      else rig.home(new Vector3(0, 1.5, 0), length() * 0.85);
    },
  });
}
