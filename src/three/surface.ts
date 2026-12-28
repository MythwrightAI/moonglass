// A three.js scene as a moon glass surface (an optional module: the app supplies three, as a peer; nothing in the
// core imports it). A `WebGPURenderer` takes WebGPU where the browser offers it and WebGL2 where not, and the badge
// in its corner says which, with the tier. The tier sets what the scene costs (`THREE_LOOKS`): antialiasing, shadows,
// the pixel ratio and a bloom pass; a change of tier makes the renderer again, since antialiasing is fixed when it is
// made, and a dozen frames are drawn after it while three compiles behind them.
//
// It draws only in the app's frame scheduler and only when a frame was asked for (the scene moving, the camera
// moving, something changed): three's own frame loop is stopped (`loop.ts`), so a still scene asks for no frames.
// A click that did not drag picks the nearest object whose `userData.pick` is set; labels given in world space are
// laid in HTML over the canvas; an orbit, pan and fly camera (`camera.ts`) is made unless the app drives its own.

import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { pass } from 'three/tsl';
import type { Object3D, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { ACESFilmicToneMapping, PCFShadowMap, Raycaster, RenderPipeline, SRGBColorSpace, Vector2, WebGPURenderer } from 'three/webgpu';
import { askedPath, PATH_NAMES } from '../canvas/ladder.ts';
import type { MoonGlass, Surface } from '../core/app.ts';
import { navigate } from '../nav/controller.ts';
import { keptOf, underBody } from '../nav/room.ts';
import type { FrameScheduler } from '../core/frames.ts';
import { keepWhole } from '../gpu/wholecanvas.ts';
import type { Path, Tier } from '../core/tiers.ts';
import { CameraRig } from './camera.ts';
import { backendOf, frameBookkeeping, stopOwnLoop, THREE_LOOKS, WARM_UP_FRAMES } from './loop.ts';

export interface ThreeLabel {
  id: string;
  text: string;
  at: Vector3;
  selected?: boolean;
  /** A state for the label's colour: `good`, `warn`, `bad`, `dim`. */
  tone?: string;
  /** Hung under its point rather than standing over it (a graph's titles under its dots, gap 97). */
  under?: boolean;
}

export interface ThreeStats {
  path: Path | 'opening' | 'none';
  /** Why the path is what it is, or why nothing could draw. */
  detail: string;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  frames: number;
}

export interface ThreeView {
  scene: Scene;
  camera: PerspectiveCamera;
  /** The app's frame loop (`app.frames`): the surface draws in it, and asks it for frames. */
  frames: FrameScheduler;
  /**
   * Whether the rung and tier are said in the corner (`WebGL2 · reduced`), as a scene of the kit's says them; false keeps
   * the badge for a check to read but never shows it (a graph's stage, as Mythwright's says nothing of it, gap 97).
   */
  badge?: boolean;
  /** Drawn on nothing, the element's own ground showing through it, where the scene has no background of its own (gap 97). */
  seeThrough?: boolean;
  tier(): Tier;
  /** Moves the scene on by `dt` seconds, before a frame is drawn. */
  update?(dt: number): void;
  /** What a click may pick; each object names its pick in `userData.pick`. */
  pickable?(): readonly Object3D[];
  /** A click picked this (`null` for nothing). */
  pick?(pick: string | null): void;
  /** Labels laid over the scene, in world space. */
  labels?(): readonly ThreeLabel[];
  /** A label was clicked. */
  pickLabel?(id: string): void;
  /** The bloom pass at full (strength, radius, threshold); none where false. */
  bloom?: { strength: number; radius: number; threshold: number } | false;
  /** The orbit, pan and fly camera, and where its home view is; none where false (the app moves the camera). */
  rig?: { centre: Vector3; span: number; near?: number; far?: number } | false;
  /** Told the path once known, and the figures as they change. */
  report?(stats: ThreeStats): void;
  /** The app, to give the scene the navigation keys and gestures every surface has (zoom, pan, fit, frame). */
  app?: MoonGlass;
  /** Frames what is selected, for F; the camera's home view where none is given. */
  frameSelection?(rig: CameraRig): void;
  /**
   * The rung to draw on, where the app holds it already (a `src/gpu` device's rung, so the two report the same one);
   * the address's `?gpu=` where not. three has no 2D canvas renderer: `canvas2d` draws on WebGL2 and says so.
   */
  rung?: Path;
}

export interface ThreeHandle {
  rig: CameraRig | null;
  renderer(): WebGPURenderer | null;
  /** Back to the camera's home view. */
  home(): void;
}

export function threeSurface(view: ThreeView, handle?: (made: ThreeHandle | null) => void): (into: HTMLElement) => Surface {
  return (into) => {
    const stage = document.createElement('div');
    stage.className = 'mg-three-stage';
    const labels = document.createElement('div');
    labels.className = 'mg-three-labels';
    const badge = document.createElement('div');
    badge.className = 'mg-three-badge';
    badge.textContent = 'opening graphics…';
    badge.hidden = view.badge === false;
    into.append(stage, labels, badge);

    const { scene, camera, frames } = view;
    const rigAt = view.rig === false ? null : view.rig;
    const rig = rigAt ? new CameraRig(camera, into, frames.invalidate, { near: rigAt.near, far: rigAt.far }) : null;
    const home = () => rigAt && rig?.home(rigAt.centre, rigAt.span);
    const asked = view.rung ?? askedPath(location.search);
    const askedBy = view.rung ? 'by the app' : 'in the address';
    const forceWebGL = asked === 'webgl2' || asked === 'canvas2d';
    const stats: ThreeStats = { path: 'opening', detail: '', frameMs: 0, drawCalls: 0, triangles: 0, frames: 0 };

    let renderer: WebGPURenderer | null = null;
    let post: RenderPipeline | null = null;
    let madeFor: Tier | null = null;
    let making = false;
    let shown = true;
    let gone = false;
    let size = { width: 1, height: 1, ratio: 1 };

    const make = async (tier: Tier) => {
      if (making) return;
      making = true;
      const look = THREE_LOOKS[tier];
      const next = new WebGPURenderer({ antialias: look.antialias, forceWebGL, powerPreference: 'high-performance', alpha: Boolean(view.seeThrough) });
      try {
        await next.init();
      } catch (error) {
        making = false;
        next.dispose();
        stats.path = 'none';
        stats.detail = String((error as Error).message ?? error);
        badge.textContent = 'No WebGPU or WebGL2 here: the scene cannot draw';
        badge.dataset.path = 'none';
        view.report?.(stats);
        return;
      }
      making = false;
      if (gone) return next.dispose();
      stopOwnLoop(next);
      post?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
      renderer = next;
      madeFor = tier;
      next.toneMapping = ACESFilmicToneMapping;
      if (view.seeThrough) next.setClearColor(0x000000, 0);
      next.outputColorSpace = SRGBColorSpace;
      next.shadowMap.enabled = look.shadows;
      next.shadowMap.type = PCFShadowMap;
      next.info.autoReset = false;
      next.domElement.className = 'mg-three-canvas';
      stage.append(next.domElement);
      post = null;
      if (look.bloom && view.bloom) {
        const colour = pass(scene, camera).getTextureNode('output');
        post = new RenderPipeline(next);
        post.outputNode = colour.add(bloom(colour, view.bloom.strength, view.bloom.radius, view.bloom.threshold));
      }
      const path = backendOf(next);
      keepWhole(next.domElement, path === 'webgl2');
      stats.path = path;
      stats.detail = forceWebGL ? `WebGL2 asked for ${askedBy}${asked === 'canvas2d' ? ' (three has no 2D canvas renderer)' : ''}` : path === 'webgl2' ? 'WebGPU not offered; three fell back to WebGL2' : 'WebGPU';
      badge.textContent = `${PATH_NAMES[path]} · ${tier}`;
      badge.dataset.path = path;
      fit();
      view.report?.(stats);
      frames.burst(WARM_UP_FRAMES);
    };

    // The camera's view: the whole surface where nothing lies over it; where the dock's panels lie over it (decision
    // 0164), the view it would have in the room it was first fitted into, centred there and seen through the whole
    // surface, so the panels moving change nothing in it.
    const aim = () => {
      const kept = underBody(into) ? keptOf(into) : null;
      if (kept && kept.width > 1 && kept.height > 1 && (kept.width < size.width || kept.height < size.height)) {
        camera.aspect = kept.width / kept.height;
        camera.setViewOffset(kept.width, kept.height, -kept.x, -kept.y, size.width, size.height);
      } else {
        camera.aspect = size.width / Math.max(1, size.height);
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    };
    const fit = () => {
      if (!renderer || !madeFor) return;
      renderer.setPixelRatio(THREE_LOOKS[madeFor].ratio(size.ratio));
      renderer.setSize(size.width, size.height, true);
      aim();
    };

    const projected = new Vector2();
    const placeLabels = () => {
      const anchors = view.labels?.() ?? [];
      if (labels.childElementCount !== anchors.length) {
        labels.replaceChildren(
          ...anchors.map((one) => {
            const el = document.createElement('div');
            el.className = 'mg-three-label';
            el.dataset.label = one.id;
            return el;
          }),
        );
      }
      anchors.forEach((one, i) => {
        const el = labels.children[i] as HTMLElement;
        if (el.textContent !== one.text) el.textContent = one.text;
        el.dataset.label = one.id;
        const v = one.at.clone().project(camera);
        el.hidden = v.z > 1 || v.z < -1;
        projected.set(((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height);
        el.style.transform = `translate(${projected.x.toFixed(1)}px, ${projected.y.toFixed(1)}px) translate(-50%, ${one.under ? '0' : '-100%'})`;
        el.dataset.selected = String(Boolean(one.selected));
        if (one.tone) el.dataset.tone = one.tone;
        else delete el.dataset.tone;
      });
    };

    const draw = (dt: number) => {
      if (!shown || !renderer || gone) return;
      if (madeFor !== view.tier()) {
        void make(view.tier());
        return;
      }
      const began = performance.now();
      rig?.tick(dt);
      view.update?.(dt);
      frameBookkeeping(renderer);
      renderer.info.reset();
      if (post) post.render();
      else renderer.render(scene, camera);
      placeLabels();
      stats.frameMs = performance.now() - began;
      stats.drawCalls = renderer.info.render.drawCalls;
      stats.triangles = renderer.info.render.triangles;
      stats.frames += 1;
      view.report?.(stats);
    };
    const unhear = frames.onFrame(draw);
    const unkeep = frames.keepGoing(() => shown && Boolean(rig?.moving()));

    // A click that did not drag picks what is under it, or nothing.
    const caster = new Raycaster();
    const visibleUp = (o: Object3D | null): boolean => {
      for (let at = o; at; at = at.parent) if (!at.visible) return false;
      return true;
    };
    const onClick = (event: MouseEvent) => {
      if (!view.pick || rig?.dragged || event.button !== 0 || (event.target as HTMLElement).closest('.mg-three-label, .mg-three-badge')) return;
      const box = stage.getBoundingClientRect();
      caster.setFromCamera(new Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1), camera);
      const hit = caster.intersectObjects([...(view.pickable?.() ?? [])], true).find((one) => visibleUp(one.object) && pickOf(one.object) !== null);
      view.pick(hit ? pickOf(hit.object) : null);
    };
    const onLabel = (event: MouseEvent) => {
      const id = (event.target as HTMLElement).closest<HTMLElement>('.mg-three-label')?.dataset.label;
      if (id) view.pickLabel?.(id);
    };
    into.addEventListener('click', onClick);
    labels.addEventListener('click', onLabel);
    // The keys and gestures every surface has: the camera's own drag and wheel stay its own.
    const unnavigate =
      view.app && rig
        ? navigate(
            view.app,
            into,
            {
              zoomBy: (factor) => rig.zoomBy(factor),
              panBy: (dx, dy) => rig.panBy(dx, dy),
              fit: home,
              frameSelection: () => (view.frameSelection ? view.frameSelection(rig) : home()),
            },
            { wheel: 'none', leftPans: false },
          )
        : () => {};
    // The home view is fitted once the surface has a size: before, its aspect is not known.
    handle?.({ rig, renderer: () => renderer, home });
    void make(view.tier());

    return {
      resize(width, height, ratio) {
        const first = size.width <= 1;
        size = { width, height, ratio };
        aim();
        if (first) home();
        fit();
        frames.invalidate();
      },
      shown(now) {
        shown = now;
        if (now) frames.invalidate();
      },
      dispose() {
        gone = true;
        unhear();
        unkeep();
        unnavigate();
        handle?.(null);
        rig?.dispose();
        into.removeEventListener('click', onClick);
        post?.dispose();
        renderer?.dispose();
        into.replaceChildren();
      },
    };
  };
}

/** The pick an object names, or its nearest ancestor's. */
function pickOf(object: Object3D): string | null {
  for (let at: Object3D | null = object; at; at = at.parent) if (typeof at.userData.pick === 'string') return at.userData.pick;
  return null;
}
