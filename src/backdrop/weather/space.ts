// Empty space, a backdrop scene (decision 0233): few stars at every depth, seen from something that drifts slowly
// forward, drawn by the snow's and the rain's painters over a plain ground. The model is `src/core/space.ts`. They are
// veiled where they come near what is read; reduced motion leaves them standing; `rush()` on the layer's handle takes
// the view forward for a moment; the tiers, rests and frame rates are the layer's, as every scene's are.
//
//   mountBackdrop({ scene: space({ quiet: 0.8, keepClear }) })

import type { Pace } from '../../core/backdrop.ts';
import { CALM_SPEED } from '../../core/backdrop.ts';
import type { SpaceOptions } from '../../core/space.ts';
import { SpaceField, spaceSprites } from '../../core/space.ts';
import type { Sprite } from '../../core/weather.ts';
import { inkOver, lightnessOf } from '../../core/weather.ts';
import type { Device } from '../../gpu/types.ts';
import { channelsOf } from '../bubbles/paint.ts';
import type { BackdropScene, SceneEngine, SceneSize } from '../scene.ts';
import { painterFor } from './index.ts';
import type { SpriteAsk } from './paint.ts';

export type { OnLight, SpaceOptions } from '../../core/space.ts';

/** Empty space, with its options; the same options again, or others, keep the stars there as they are. */
export function space(options: SpaceOptions = {}): BackdropScene<SpaceOptions> {
  return { name: 'space', options, build: (device, page) => spaceEngine(device, options, page.ground), remake: space };
}

/** The GPU rungs draw nothing thinner than this, in canvas pixels, either way from a middle: so no rung does here. */
const LEAST_PIXELS = 1.5;
/** A layer that gave this long without a step came to rest meanwhile: a rush under way then is not taken up again. */
const RESTED_MS = 1000;

// Reduced motion stands them still. The layer's pace is then near nought, not nought.
const calm = (pace: Pace) => pace.speed <= CALM_SPEED;

function spaceEngine(device: Device, first: SpaceOptions, pageGround: string): SceneEngine {
  const field = new SpaceField(first);
  const sprites: Sprite[] = [];
  const painter = painterFor(device, 'space');
  let ground = channelsOf(first.ground ?? pageGround);
  let size: SceneSize | null = null;
  let count = 1;
  let stepped = 0;
  /** What is drawn over this ground: everything over a dark one, over a light one what the app says. */
  const over = () => (lightnessOf(ground) < 0.5 ? 'dark' : field.settings.onLight);
  const drawnSprites = () => spaceSprites(field, over(), sprites, LEAST_PIXELS / (size?.ratio || 1));
  const ask = (pace: Pace): SpriteAsk => ({ ground, ink: inkOver(ground), quality: pace.detail >= 1 ? 1 : 0.5, plain: true });
  // A light ground with none drawn has nothing that moves, as reduced motion has.
  const still = (pace: Pace) => calm(pace) || over() === 'none';
  return {
    resize(next, pace) {
      size = next;
      field.resize(next.width, next.height, pace.count);
      painter.resize(next);
    },
    step(dt, pace) {
      const now = performance.now();
      if (stepped && now - stepped > RESTED_MS) field.halt();
      stepped = now;
      count = pace.count;
      field.step(dt, { speed: calm(pace) ? 0 : pace.speed, count });
    },
    draw(pace) {
      if (size) painter.paint(drawnSprites(), ask(pace));
    },
    measure(pace) {
      return size && painter.measure ? painter.measure(drawnSprites(), ask(pace)) : Promise.resolve(0);
    },
    configure(scene) {
      const options = scene.options as SpaceOptions;
      field.configure(options);
      ground = channelsOf(options.ground ?? pageGround);
      return true;
    },
    rush() {
      if (over() !== 'none') field.rush();
    },
    point: (x, y) => field.point(x, y),
    clearChanged: () => field.clearChanged(),
    // Standing still, a star under what has just come is veiled only by another frame; with none drawn there is no need.
    get redrawsCleared() {
      return over() !== 'none';
    },
    // Resting with the window left, it is woken only where a star is not yet veiled for what has come over it.
    clearInside: () => over() !== 'none' && field.uncleared(),
    still,
    clearRects: () => field.clear,
    stats: () => ({ target: field.target(count), things: field.stars.length, shown: sprites.length, quiet: Number(field.quiet.toFixed(3)), rushing: field.rushing ? 1 : 0 }),
    probe: () => ({
      time: field.time,
      place: (x: number, y: number, z: number) => field.place(x, y, z),
      things: field.stars.map((one) => ({ id: one.id, x: one.sx, y: one.sy, radius: one.radius, alpha: one.alpha, depth: one.z, veil: one.veil, live: true })),
      clear: field.clear,
    }),
    dispose: () => painter.dispose(),
  };
}
