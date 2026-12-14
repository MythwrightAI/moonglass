// A graph laid out where it costs the page least (decision 0035): in a worker made from the kit's own text, sending
// its places back as it goes, so the page only draws; or, where a worker cannot be had (none in this browser, a policy
// that refuses one, an error in it), on the page a slice of each frame. Both run the same kit (`graphkit.ts`), so a graph
// lays out to the same places either way, and a worker that fails part way is taken up on the page from where it got.

import type { GraphLink, Point } from './graph.ts';
import { arranged, placedBack } from './graph.ts';
import { graphLayoutKit, layoutWorkerText } from './graphkit.ts';
import type { LayoutAsk, LayoutForces, LayoutTold } from './graphkit.ts';

let rounds = 0;

export interface LayoutRun {
  /** Where it is laid out: in a `worker`, or on the `page`. */
  readonly where: 'worker' | 'page';
  /** Why it is on the page, where it is. */
  readonly why: string;
  /** Steps done of `steps`. */
  readonly step: number;
  readonly steps: number;
  done(): boolean;
  /** On the page, a slice of this frame's time spent on steps (none in a worker); whether the places moved. */
  frame(sliceMs: number): boolean;
  stop(): void;
}

export interface LayoutAskOf {
  /** The places, moved in place as the layout goes. */
  places: Map<string, Point>;
  links: readonly GraphLink[];
  /** Whether a worker may be used: where it may not, the page does the work. */
  worker?: boolean;
  /** Told each time the places moved from a worker (so the page draws them). */
  moved: () => void;
  /** The forces, where the app tunes them (gap 65); the kit's usual where not. */
  forces?: Partial<LayoutForces>;
  /** Laid out in two dimensions, or three (each place's `z`). */
  dims?: 2 | 3;
}

export function runLayout(ask: LayoutAskOf): LayoutRun {
  const dims = ask.dims ?? 2;
  const kit = graphLayoutKit(ask.forces);
  const made = arranged(ask.places, ask.links, dims);
  const round = (rounds += 1);
  let step = 0;
  let where: 'worker' | 'page' = 'page';
  let why = 'asked to lay out on the page';
  let worker: Worker | null = null;
  let address: string | null = null;
  const toPage = (reason: string) => {
    where = 'page';
    why = reason;
    worker?.terminate();
    worker = null;
    if (address) URL.revokeObjectURL(address);
    address = null;
    ask.moved();
  };
  if (ask.worker !== false) {
    if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function') why = 'this browser offers no worker';
    else {
      try {
        address = URL.createObjectURL(new Blob([layoutWorkerText()], { type: 'text/javascript' }));
        worker = new Worker(address);
        where = 'worker';
        why = '';
        worker.onmessage = (event: MessageEvent<LayoutTold>) => {
          const told = event.data;
          if (told.round !== round || where !== 'worker') return;
          made.xy = told.xy;
          step = told.step;
          placedBack(ask.places, made.ids, made.xy, dims);
          ask.moved();
          if (step >= kit.steps) toPageQuietly();
        };
        worker.onerror = (event) => {
          event.preventDefault?.();
          toPage(`the worker failed (${event.message || 'it could not start'}); laid out on the page`);
        };
        const lay: LayoutAsk = { kind: 'lay', round, xy: made.xy.slice(), links: made.links, jitter: made.jitter, from: 0, steps: kit.steps, forces: ask.forces, dims };
        worker.postMessage(lay);
      } catch (error) {
        toPage(`a worker could not be made (${(error as Error).message}); laid out on the page`);
      }
    }
  }
  // Done in the worker: it is let go, and nothing is left to do on the page.
  function toPageQuietly() {
    worker?.terminate();
    worker = null;
    if (address) URL.revokeObjectURL(address);
    address = null;
  }
  return {
    get where() {
      return where;
    },
    get why() {
      return why;
    },
    get step() {
      return step;
    },
    steps: kit.steps,
    done: () => step >= kit.steps,
    frame(sliceMs) {
      if (where !== 'page' || step >= kit.steps) return false;
      const began = performance.now();
      while (step < kit.steps && performance.now() - began < sliceMs) {
        kit.step(made.xy, made.links, made.jitter, kit.strengthAt(step, kit.steps), dims);
        step += 1;
      }
      placedBack(ask.places, made.ids, made.xy, dims);
      return true;
    },
    stop() {
      step = kit.steps;
      worker?.postMessage({ kind: 'stop', round } satisfies LayoutAsk);
      toPageQuietly();
    },
  };
}
