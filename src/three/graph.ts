// A graph in three dimensions (gap 65), as Mythwright's graph draws one beside its flat view: the things spheres of
// one mesh drawn many times, each in its kind's colour and sized by its links, the links lines of one geometry, the
// titles of a small graph (the most linked of a larger) laid over it in HTML, on the stage's ground. It is the three
// module's surface (`threeSurface`): drawn only in the app's frames and only when asked, turned by a drag, zoomed by
// the wheel and moved by the keys every surface has. `GraphCanvas` lays the graph out in three dimensions and keeps
// what is shown and chosen; this draws it and says where each thing is seen, for the arrows.
//
//   <GraphCanvas … dims={3} deep={() => import('moonglass/three').then((m) => m.graphIn3d)} />

import { AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, MeshStandardMaterial, PerspectiveCamera, Raycaster, Scene, SphereGeometry, Vector2, Vector3 } from 'three/webgpu';
import type { GraphDeep, GraphDeepHandle, GraphDeepView, Point } from '../core/graph.ts';
import type { Tier } from '../core/tiers.ts';
import { threeSurface } from './surface.ts';
import type { ThreeHandle, ThreeLabel } from './surface.ts';

/** How large a sphere is beside the flat dot of the same thing: seen nearer, it looks larger. */
const SPHERE = 0.6;
/** How much of its colour a thing not lit keeps while another is chosen, the rest the ground's. */
const UNLIT = 0.25;

/** The page's colour of a custom property, as three takes it (`rgb(…)` read by the browser from whatever the look wrote). */
function cssColour(element: HTMLElement, name: string, fallback: string): Color {
  const probe = document.createElement('span');
  probe.style.color = `var(${name}, ${fallback})`;
  probe.hidden = true;
  element.append(probe);
  const said = getComputedStyle(probe).color;
  probe.remove();
  const parts = said.match(/[\d.]+/g);
  return parts && parts.length >= 3 ? new Color(`rgb(${Math.round(Number(parts[0]))}, ${Math.round(Number(parts[1]))}, ${Math.round(Number(parts[2]))})`) : new Color(fallback);
}

export const graphIn3d: GraphDeep = (into: HTMLElement, view: GraphDeepView): GraphDeepHandle => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 1, 100000);
  // The stage's own ground shows through (gap 97): a background drawn by the scene came out darker, tone-mapped.
  const ground = cssColour(into, '--mg-bg', '#101014');
  scene.add(new AmbientLight('#ffffff', 1.6));
  const sun = new DirectionalLight('#ffffff', 1.8);
  sun.position.set(1, 2, 3);
  scene.add(sun);
  const ink = cssColour(into, '--mg-text', '#e4e4e4');

  let nodes = view.nodes();
  let mesh: InstancedMesh | null = null;
  let lines: LineSegments | null = null;
  let dirty = true;
  let size = { width: 1, height: 1 };
  const rigAt = { centre: new Vector3(), span: 200, near: 1, far: 100000 };
  let rigged: ThreeHandle | null = null;

  /** Made again for a graph of another size: one sphere a thing, one line a link. */
  const make = () => {
    nodes = view.nodes();
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    if (lines) {
      scene.remove(lines);
      lines.geometry.dispose();
      lines.material.dispose();
    }
    mesh = new InstancedMesh(new SphereGeometry(1, nodes.length > 2000 ? 10 : 18, nodes.length > 2000 ? 8 : 14), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0 }), Math.max(1, nodes.length));
    mesh.count = nodes.length;
    mesh.frustumCulled = false;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(Math.max(1, view.links().length) * 6), 3));
    lines = new LineSegments(geometry, new LineBasicMaterial({ color: ink, transparent: true, opacity: 0.3, depthWrite: false }));
    lines.frustumCulled = false;
    scene.add(lines, mesh);
  };

  const matrix = new Matrix4();
  const colour = new Color();
  /** Where each stands, its size, its colour and whether it is shown, and each link's ends, written once a change. */
  const place = () => {
    if (!mesh || !lines || view.nodes() !== nodes || mesh.count !== view.nodes().length) make();
    const places = view.places();
    const shown = view.shown();
    const chosen = view.chosen();
    const links = view.links();
    const beside = new Set<string>();
    if (chosen) {
      for (const link of links) {
        if (link.from === chosen) beside.add(link.to);
        else if (link.to === chosen) beside.add(link.from);
      }
    }
    nodes.forEach((node, i) => {
      const at = places.get(node.id);
      // One not shown is drawn too small to be seen: a scale of nothing would leave three no inverse to pick by.
      const r = shown.has(node.id) && at ? view.radius(node.id) * SPHERE * (node.id === chosen ? 1.35 : 1) : 1e-4;
      const e = matrix.elements;
      e.fill(0);
      e[0] = e[5] = e[10] = r;
      e[12] = at?.x ?? 0;
      e[13] = -(at?.y ?? 0);
      e[14] = at?.z ?? 0;
      e[15] = 1;
      mesh!.setMatrixAt(i, matrix);
      colour.set(view.colour(node.kind ?? ''));
      if (chosen && node.id !== chosen && !beside.has(node.id) && view.rest?.() !== 'lit') colour.lerp(ground, 1 - UNLIT);
      mesh!.setColorAt(i, colour);
    });
    mesh!.instanceMatrix.needsUpdate = true;
    if (mesh!.instanceColor) mesh!.instanceColor.needsUpdate = true;
    mesh!.computeBoundingSphere();
    const ends = lines!.geometry.getAttribute('position');
    let drawn = 0;
    for (const link of links) {
      const a = places.get(link.from);
      const b = places.get(link.to);
      if (!a || !b || !shown.has(link.from) || !shown.has(link.to) || drawn * 6 + 6 > ends.array.length) continue;
      ends.array.set([a.x, -a.y, a.z ?? 0, b.x, -b.y, b.z ?? 0], drawn * 6);
      drawn += 1;
    }
    ends.needsUpdate = true;
    lines!.geometry.setDrawRange(0, drawn * 2);
    dirty = false;
  };

  /** The middle of what is laid out and how far its furthest thing is: where the camera's home looks from. */
  const spanNow = () => {
    const all = [...view.places().values()];
    if (!all.length) return;
    const middle = new Vector3();
    for (const one of all) middle.add(new Vector3(one.x, -one.y, one.z ?? 0));
    middle.multiplyScalar(1 / all.length);
    let reach = 40;
    for (const one of all) reach = Math.max(reach, middle.distanceTo(new Vector3(one.x, -one.y, one.z ?? 0)));
    rigAt.centre.copy(middle);
    // The rig stands back about 0.29 of the span for each unit it shows above and below the middle: room for the furthest
    // thing and a little more, seen near enough to the middle of the view that it is not stretched.
    rigAt.span = reach * 3.8;
  };

  const tier = () => (document.documentElement.dataset.tier as Tier | undefined) ?? 'reduced';
  const labels = (): ThreeLabel[] => {
    const places = view.places();
    const shown = view.shown();
    const chosen = view.chosen();
    const out: ThreeLabel[] = [];
    for (const node of nodes) {
      const at = places.get(node.id);
      if (!at || !shown.has(node.id) || !view.named(node.id)) continue;
      const under = view.titles === 'under';
      const lift = (view.radius(node.id) * SPHERE + 2) * (under ? -1 : 1);
      out.push({ id: node.id, text: node.label, at: new Vector3(at.x, -at.y + lift, at.z ?? 0), selected: node.id === chosen, under });
    }
    return out;
  };
  const surface = threeSurface(
    {
      scene,
      camera,
      frames: view.app.frames,
      tier,
      app: view.app,
      badge: false,
      seeThrough: true,
      bloom: false,
      rig: rigAt,
      update: () => dirty && place(),
      labels,
      pickLabel: (id) => view.choose(id),
      frameSelection: (rig) => {
        const at = view.chosen() ? view.places().get(view.chosen()!) : undefined;
        if (at) rig.home(new Vector3(at.x, -at.y, at.z ?? 0), 120);
        else rig.home(rigAt.centre, rigAt.span);
      },
    },
    (made) => (rigged = made),
  )(into);

  // A press that did not drag chooses the sphere under it, or nothing; a double press opens it.
  const caster = new Raycaster();
  const hit = (event: MouseEvent): string | null => {
    if (!mesh) return null;
    const box = into.getBoundingClientRect();
    caster.setFromCamera(new Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1), camera);
    const found = caster.intersectObject(mesh).find((one) => one.instanceId !== undefined && view.shown().has(nodes[one.instanceId]?.id ?? ''));
    return found?.instanceId !== undefined ? (nodes[found.instanceId]?.id ?? null) : null;
  };
  const onClick = (event: MouseEvent) => {
    if (rigged?.rig?.dragged || event.button !== 0 || (event.target as HTMLElement).closest('.mg-three-label, .mg-three-badge')) return;
    view.choose(hit(event));
  };
  const onDouble = (event: MouseEvent) => {
    const id = hit(event);
    if (id) view.open(id);
  };
  into.addEventListener('click', onClick);
  into.addEventListener('dblclick', onDouble);
  const seen = new Vector3();

  return {
    moved() {
      dirty = true;
      view.app.frames.invalidate();
    },
    seen(id: string): Point | null {
      const at = view.places().get(id);
      if (!at) return null;
      seen.set(at.x, -at.y, at.z ?? 0).project(camera);
      if (seen.z > 1 || seen.z < -1) return null;
      return { x: ((seen.x + 1) / 2) * size.width, y: ((1 - seen.y) / 2) * size.height };
    },
    home() {
      spanNow();
      rigged?.home();
      view.app.frames.invalidate();
    },
    resize(width: number, height: number, ratio: number) {
      size = { width, height };
      if (rigAt.span === 200) spanNow();
      surface.resize(width, height, ratio);
    },
    dispose() {
      into.removeEventListener('click', onClick);
      into.removeEventListener('dblclick', onDouble);
      surface.dispose();
      mesh?.geometry.dispose();
      mesh?.material.dispose();
      lines?.geometry.dispose();
      lines?.material.dispose();
    },
  };
};
