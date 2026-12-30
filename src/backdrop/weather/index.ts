// Snow and rain, two more backdrop scenes (decision 0167): flakes drifting on a slow wind that changes now and then,
// turning as they fall, and thin streaks of rain at the wind's slant with small splashes at the window's foot. The
// models are `src/core/snow.ts` and `src/core/rain.ts`; one painter for each rung draws either (`paint.ts`), in an ink
// from the look: light over a dark ground, darker over a light one. Both pass behind what is read, veiled; reduced
// motion takes them away; the tiers, rests and frame rates are the layer's, as the bubbles' and the flowers' are.
//
//   mountBackdrop({ scene: snow({ density: 1, wind: 0.02 }) })
//   mountBackdrop({ scene: rain({ density: 1, wind: 0.12 }) })

import type { Pace } from '../../core/backdrop.ts';
import { CALM_SPEED } from '../../core/backdrop.ts';
import { hitAt } from '../../core/inspect.ts';
import type { RainOptions } from '../../core/rain.ts';
import { RainField, rainSprites } from '../../core/rain.ts';
import type { SnowOptions } from '../../core/snow.ts';
import { flakeReadout, SnowField, snowSprites } from '../../core/snow.ts';
import type { Sprite } from '../../core/weather.ts';
import { inkOver } from '../../core/weather.ts';
import type { Device } from '../../gpu/types.ts';
import { channelsOf } from '../bubbles/paint.ts';
import type { BackdropScene, SceneEngine, SceneSize } from '../scene.ts';
import { canvas2dSprites } from './canvas2d.ts';
import type { SpriteAsk, SpritePainter } from './paint.ts';
import { webGl2Sprites } from './webgl2.ts';
import { webGpuSprites } from './webgpu.ts';

export type { RainOptions } from '../../core/rain.ts';
export type { SnowOptions } from '../../core/snow.ts';

/** The snow scene, with its options; the same options again keep the flakes there as they are. */
export function snow(options: SnowOptions = {}): BackdropScene<SnowOptions> {
  return { name: 'snow', options, build: (device, page) => snowEngine(device, options, page.ground), remake: snow };
}

/** The rain scene, with its options. */
export function rain(options: RainOptions = {}): BackdropScene<RainOptions> {
  return { name: 'rain', options, build: (device, page) => rainEngine(device, options, page.ground), remake: rain };
}

export function painterFor(device: Device, label: string): SpritePainter {
  if (device.rung === 'webgpu') return webGpuSprites(device, label);
  if (device.rung === 'webgl2') return webGl2Sprites(device);
  return canvas2dSprites(device);
}

// Reduced motion takes them away: the ground is drawn, and nothing falls.
const calm = (pace: Pace) => pace.speed <= CALM_SPEED;
const shareOf = (pace: Pace) => (calm(pace) ? 0 : pace.count);

// The ground's channels read once a colour (reading them asks a canvas), and the ink from them.
const grounds = new Map<string, [number, number, number]>();
function askOf(groundColour: string, pace: Pace): SpriteAsk {
  const ground = grounds.get(groundColour) ?? (grounds.set(groundColour, channelsOf(groundColour)), grounds.get(groundColour)!);
  return { ground, ink: inkOver(ground), quality: pace.detail >= 1 ? 1 : 0.5 };
}

function snowEngine(device: Device, first: SnowOptions, pageGround: string): SceneEngine {
  const field = new SnowField(first);
  const sprites: Sprite[] = [];
  const painter = painterFor(device, 'snow');
  let groundColour = first.ground ?? pageGround;
  let size: SceneSize | null = null;
  let count = 1;
  return {
    resize(next, pace) {
      size = next;
      field.resize(next.width, next.height, shareOf(pace));
      painter.resize(next);
    },
    step(dt, pace) {
      count = shareOf(pace);
      field.step(dt, { speed: pace.speed, count });
    },
    draw(pace) {
      if (size) painter.paint(snowSprites(field, pace.detail >= 1 ? 1 : 0.5, sprites), askOf(groundColour, pace));
    },
    measure(pace) {
      return size && painter.measure ? painter.measure(snowSprites(field, pace.detail >= 1 ? 1 : 0.5, sprites), askOf(groundColour, pace)) : Promise.resolve(0);
    },
    configure(scene) {
      const options = scene.options as SnowOptions;
      field.configure(options);
      groundColour = options.ground ?? pageGround;
      return true;
    },
    clearChanged: () => field.clearChanged(),
    // Nothing is kept off the content, so a resting layer is never woken to clear it.
    clearInside: () => false,
    still: (pace) => calm(pace) && field.flakes.length === 0,
    clearRects: () => field.clear,
    inspect(x, y) {
      const hit = hitAt(field.flakes.map((one) => ({ id: one.id, x: one.x, y: one.y, reach: Math.max(10, one.size * 2.5), depth: one.depth })), x, y, field.clear);
      const one = hit && field.flakes.find((flake) => flake.id === hit.id);
      return one ? flakeReadout(one, field.height) : null;
    },
    track(id) {
      const one = field.flakes.find((flake) => flake.id === id);
      if (!one) return { id, x: 0, y: 0, reach: 0, kind: 'FLAKE', fields: [], ended: 'gone' };
      return flakeReadout(one, field.height);
    },
    stats: () => ({ target: field.target(count), things: field.flakes.length, wind: Number(field.gusts.now.toFixed(4)) }),
    probe: () => ({
      time: field.time,
      place: (x: number, y: number, size: number) => field.place(x, y, size),
      things: field.flakes.map((one) => ({ id: one.id, x: one.x, y: one.y, size: one.size, depth: one.depth, veil: one.veil, live: true })),
      wind: field.gusts.now,
      clear: field.clear,
    }),
    dispose: () => painter.dispose(),
  };
}

function rainEngine(device: Device, first: RainOptions, pageGround: string): SceneEngine {
  const field = new RainField(first);
  const sprites: Sprite[] = [];
  const painter = painterFor(device, 'rain');
  let groundColour = first.ground ?? pageGround;
  let size: SceneSize | null = null;
  let count = 1;
  return {
    resize(next, pace) {
      size = next;
      field.resize(next.width, next.height, shareOf(pace));
      painter.resize(next);
    },
    step(dt, pace) {
      count = shareOf(pace);
      field.step(dt, { speed: pace.speed, count });
    },
    draw(pace) {
      if (size) painter.paint(rainSprites(field, pace.detail >= 1 ? 1 : 0.5, sprites), askOf(groundColour, pace));
    },
    measure(pace) {
      return size && painter.measure ? painter.measure(rainSprites(field, pace.detail >= 1 ? 1 : 0.5, sprites), askOf(groundColour, pace)) : Promise.resolve(0);
    },
    configure(scene) {
      const options = scene.options as RainOptions;
      field.configure(options);
      groundColour = options.ground ?? pageGround;
      return true;
    },
    clearChanged: () => field.clearChanged(),
    clearInside: () => false,
    still: (pace) => calm(pace) && field.drops.length === 0 && field.splashes.length === 0,
    clearRects: () => field.clear,
    stats: () => ({ target: field.target(count), things: field.drops.length, splashes: field.splashes.length, slant: Number(field.slant.toFixed(4)) }),
    probe: () => ({
      time: field.time,
      things: field.drops.map((one) => ({ id: one.id, x: one.x, y: one.y, depth: one.depth, veil: one.veil, live: true })),
      splashes: field.splashes.map((one) => ({ x: one.x, y: one.y, age: one.age })),
      slant: field.slant,
      clear: field.clear,
    }),
    dispose: () => painter.dispose(),
  };
}
