// Flowers, the second backdrop scene (decisions 0015, 0166, 0176): curved petals and, rarely, a whole blossom fluttering
// down at a few depths, a few together and then a gap, most passing behind the page's content veiled and the near ones
// drifting round it, a blossom opening as it falls; none with reduced motion. The model is `src/core/flowers.ts`, which
// lays each out as lit triangles (`petalmesh.ts`); a painter for each rung draws the same ones.
//
//   mountBackdrop({ scene: flowers({ palette: 'cherry', density: 1, wind: 0.04 }) })

import type { Pace } from '../../core/backdrop.ts';
import { CALM_SPEED } from '../../core/backdrop.ts';
import { isNear, PetalField } from '../../core/flowers.ts';
import type { FlowersOptions } from '../../core/flowers.ts';
import { hitAt, petalReadout } from '../../core/inspect.ts';
import type { Device } from '../../gpu/types.ts';
import { channelsOf } from '../bubbles/paint.ts';
import type { BackdropScene, SceneEngine, SceneSize } from '../scene.ts';
import { canvas2dFlowers } from './canvas2d.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';
import { webGl2Flowers } from './webgl2.ts';
import { webGpuFlowers } from './webgpu.ts';

export type { FlowersOptions, Palette } from '../../core/flowers.ts';

/** The flowers scene, with its options; the same options again keep the petals there as they are. */
export function flowers(options: FlowersOptions = {}): BackdropScene<FlowersOptions> {
  return { name: 'flowers', options, build: (device, page) => flowersEngine(device, options, page.ground), remake: flowers };
}

function painterFor(device: Device): FlowerPainter {
  if (device.rung === 'webgpu') return webGpuFlowers(device);
  if (device.rung === 'webgl2') return webGl2Flowers(device);
  return canvas2dFlowers(device);
}

function flowersEngine(device: Device, first: FlowersOptions, pageGround: string): SceneEngine {
  const field = new PetalField(first);
  const painter = painterFor(device);
  let ground = channelsOf(first.ground ?? pageGround);
  let size: SceneSize | null = null;
  let count = 1;
  const askOf = (pace: Pace): FlowerPaintAsk => ({ ground, quality: pace.detail >= 1 ? 1 : 0.5 });
  // Reduced motion takes them away (decision 0166): the ground is drawn, and no petal.
  const calm = (pace: Pace) => pace.speed <= CALM_SPEED;
  const stepPace = (pace: Pace) => ({ speed: pace.speed, count: calm(pace) ? 0 : pace.count, lively: pace.breaks });
  return {
    resize(next, pace) {
      size = next;
      field.resize(next.width, next.height, calm(pace) ? 0 : pace.count);
      painter.resize(next);
    },
    step(dt, pace) {
      count = calm(pace) ? 0 : pace.count;
      field.step(dt, stepPace(pace));
    },
    draw(pace) {
      if (size) painter.paint(field, askOf(pace));
    },
    measure(pace) {
      return size && painter.measure ? painter.measure(field, askOf(pace)) : Promise.resolve(0);
    },
    configure(scene) {
      const options = scene.options as FlowersOptions;
      field.configure(options);
      ground = channelsOf(options.ground ?? pageGround);
      return true;
    },
    clearChanged() {
      field.clearChanged();
    },
    clearInside: () => field.clearInside(),
    still: (pace) => calm(pace) && field.petals.length === 0,
    clearRects: () => field.clear,
    holdClear(ms) {
      field.holdClear(ms / 1000);
    },
    inspect(x, y) {
      const things = field.petals.filter((one) => one.fading < 0).map((one) => ({ id: one.id, x: one.x, y: one.y, reach: Math.max(12, one.size * 1.15), depth: one.depth }));
      const hit = hitAt(things, x, y, field.clear);
      const one = hit && field.petals.find((petal) => petal.id === hit.id);
      return one ? petalReadout(one, field.height) : null;
    },
    track(id) {
      const one = field.petals.find((petal) => petal.id === id);
      if (!one || one.fading >= 0) return { id, x: one?.x ?? 0, y: one?.y ?? 0, reach: 0, kind: 'PETAL', fields: [], ended: 'gone' };
      return petalReadout(one, field.height);
    },
    stats() {
      return {
        target: field.target(count),
        things: field.petals.length,
        petals: field.petals.filter((one) => one.kind === 'petal').length,
        blossoms: field.petals.filter((one) => one.kind === 'blossom').length,
      };
    },
    probe() {
      return {
        time: field.time,
        // For a check or a demo that shows one petal in a known place.
        place: (x: number, y: number, size: number) => field.place(x, y, size),
        things: field.petals.map((one) => ({ id: one.id, kind: one.kind, x: one.x, y: one.y, size: one.size, room: field.roomOf(one), live: one.fading < 0, open: one.open, depth: one.depth, near: isNear(one), veil: one.veil })),
        clear: field.clear,
      };
    },
    dispose() {
      painter.dispose();
    },
  };
}
