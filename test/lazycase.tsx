// The page `test/lazy.mjs` opens many lines at once on: projects that fetch what is in them as they are opened, answered
// one by one. The outline asks its source for the tree once for each time it is drawn, so those calls are counted.
import { render } from 'preact';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline } from '../src/preact/outline.tsx';

export interface LazyCase {
  count: number;
  /** The milliseconds from the first answer to the last, but for the slow one. */
  over: number;
  /** One answered this many milliseconds late; one refused the first time it is asked. */
  slow?: { id: string; ms: number };
  refused?: { id: string; why: string };
  /** The answers wait until `begin()` is called. */
  waits?: boolean;
  /** The outline is taken off the page once this many are answered. */
  leaves?: number;
}

/** What each project holds: with 135 of them, 945 lines. */
const WITHIN = 6;

const seen = { drawn: 0, asked: [] as string[], answered: [] as string[], still: 0, took: 0 };
let pressed = 0;

// The longest time between two frames since the last press of Expand all: how long the page stood still.
let last = 0;
const frame = () => {
  const now = performance.now();
  if (last) seen.still = Math.max(seen.still, now - last);
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

function show({ count, over, slow, refused, waits, leaves }: LazyCase) {
  const root = document.getElementById('root')!;
  render(null, root);
  const nodes: OutlineNode[] = Array.from({ length: count }, (_, at) => ({ id: `p${at + 1}`, name: `Project ${at + 1}`, lazy: true }));
  let begin = () => {};
  const begun = waits ? new Promise<void>((done) => (begin = done)) : Promise.resolve();
  Object.assign(seen, { drawn: 0, asked: [], answered: [], still: 0 });
  const source: OutlineSource = {
    nodes: () => {
      seen.drawn += 1;
      seen.took = performance.now() - pressed;
      return nodes;
    },
    load: async (id) => {
      const place = seen.asked.push(id);
      await begun;
      await new Promise((done) => setTimeout(done, slow?.id === id ? slow.ms : (place * over) / count));
      seen.answered.push(id);
      if (seen.answered.length === leaves) render(null, root);
      if (refused?.id === id && seen.asked.filter((one) => one === id).length === 1) throw new Error(refused.why);
      return Array.from({ length: WITHIN }, (_, at) => ({ id: `${id}-${at + 1}`, name: `Page ${at + 1}` }));
    },
  };
  render(
    <div style={{ position: 'fixed', left: '40px', top: '20px', width: '300px', height: '600px', overflow: 'auto' }}>
      <Outline source={source} label="Projects" show={{ pinned: false, recents: false }} />
    </div>,
    root,
  );
  Object.assign(window, { begin });
}

/** Presses Expand all, what is counted counted from here. */
function expand() {
  Object.assign(seen, { drawn: 0, still: 0, took: 0 });
  last = pressed = performance.now();
  [...document.querySelectorAll<HTMLButtonElement>('.mg-outline-tool')].find((one) => one.textContent === 'Expand all')!.click();
}

Object.assign(window, { show, expand, seen });
