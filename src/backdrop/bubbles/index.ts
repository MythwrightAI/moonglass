// Bubbles, the first backdrop scene (decision 0010): realistic soap bubbles that pop up, swirl in and out of the frame
// and now and then pop. The model is `src/core/bubbles.ts`; a painter for each rung draws it (WebGPU in full, WebGL2
// the same look with simpler maths, the 2D canvas soft and cheap).
//
//   mountBackdrop({ scene: bubbles({ density: 1, speed: 1, hue: 0 }) })
//   <Backdrop scene={bubbles({ density: 0.7 })} />

import type { Pace } from '../../core/backdrop.ts';
import { BubbleField, grownOf, settingsOf } from '../../core/bubbles.ts';
import type { BubblesOptions } from '../../core/bubbles.ts';
import { bubbleHittable, bubbleReadout, hitAt } from '../../core/inspect.ts';
import type { Device } from '../../gpu/types.ts';
import type { BackdropScene, SceneEngine, SceneSize } from '../scene.ts';
import { canvas2dPainter } from './canvas2d.ts';
import type { Painter, PaintAsk } from './paint.ts';
import { channelsOf } from './paint.ts';
import { webGl2Painter } from './webgl2.ts';
import { webGpuPainter } from './webgpu.ts';

export type { BubblesOptions, Rect } from '../../core/bubbles.ts';

/** The bubbles scene, with its options; the same options again keep the bubbles there as they are. */
export function bubbles(options: BubblesOptions = {}): BackdropScene<BubblesOptions> {
  return { name: 'bubbles', options, build: (device, page) => bubblesEngine(device, options, page.ground), remake: bubbles };
}

function painterFor(device: Device): Painter {
  if (device.rung === 'webgpu') return webGpuPainter(device);
  if (device.rung === 'webgl2') return webGl2Painter(device);
  return canvas2dPainter(device);
}

function bubblesEngine(device: Device, first: BubblesOptions, pageGround: string): SceneEngine {
  const field = new BubbleField(first);
  const painter = painterFor(device);
  let options = first;
  let ground = channelsOf(options.ground ?? pageGround);
  let size: SceneSize | null = null;
  let lastCount = 1;
  let rate = 1;
  let lively = true;
  const askOf = (pace: Pace): PaintAsk => ({ ground, hue: settingsOf(options).hue, quality: pace.detail >= 1 ? 1 : 0.5 });
  const stepPace = (pace: Pace) => ({ speed: pace.speed, breaks: pace.breaks, count: pace.count });

  return {
    resize(next, pace) {
      size = next;
      field.resize(next.width, next.height, stepPace(pace));
      painter.resize(next);
    },
    step(dt, pace) {
      lastCount = pace.count;
      rate = pace.speed * settingsOf(options).speed;
      lively = pace.breaks;
      field.step(dt, stepPace(pace));
    },
    draw(pace) {
      if (size) painter.paint(field, askOf(pace));
    },
    measure(pace) {
      return size && painter.measure ? painter.measure(field, askOf(pace)) : Promise.resolve(0);
    },
    configure(scene) {
      options = scene.options as BubblesOptions;
      field.configure(options);
      ground = channelsOf(options.ground ?? pageGround);
      return true;
    },
    clearChanged() {
      field.clearChanged();
    },
    clearInside: () => field.clearInside(),
    clearRects: () => field.clear,
    holdClear(ms) {
      field.holdClear(ms / 1000);
    },
    inspect(x, y) {
      const hit = hitAt(field.bubbles.filter((one) => one.state === 'live').map(bubbleHittable), x, y, field.clear);
      const one = hit && field.bubbles.find((bubble) => bubble.id === hit.id);
      return one ? bubbleReadout(one, rate, lively) : null;
    },
    track(id) {
      const one = field.bubbles.find((bubble) => bubble.id === id);
      if (!one) return { id, x: 0, y: 0, reach: 0, kind: 'BUBBLE', fields: [], ended: 'gone' };
      const said = bubbleReadout(one, rate, lively);
      if (one.state === 'popping') said.ended = 'rupture';
      else if (one.state === 'fading') said.ended = 'gone';
      return said;
    },
    stats() {
      return { target: field.target(lastCount), things: field.bubbles.length + field.droplets.length, bubbles: field.bubbles.length, droplets: field.droplets.length, popping: field.bubbles.filter((one) => one.state === 'popping').length, passers: field.passersSent };
    },
    probe() {
      // `pop` is for a check or a demo that shows a pop on purpose; a page in use leaves popping to the dice.
      return { pop: (id?: number) => field.pop(id), place: (x: number, y: number, radius: number) => field.place(x, y, radius), time: field.time, bubbles: field.bubbles.map((one) => ({ id: one.id, x: one.x, y: one.y, radius: one.radius, state: one.state, clear: one.clear, room: field.roomOf(one), passer: one.passer, grown: grownOf(one) >= 1, left: one.grow + one.life - one.age })), droplets: field.droplets.length, clear: field.clear };
    },
    dispose() {
      painter.dispose();
    },
  };
}
