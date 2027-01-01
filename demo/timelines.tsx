// Two timelines (moonglass-165): a day's jobs on the presses, which are dragged, trimmed and marked, each step undone; and
// what every worker of a pretend machine did at each step, two thousand spans that are only looked at.

import { useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { History } from '../src/core/history.ts';
import type { Moment, Span, Stretch, Timeline } from '../src/core/timeline.ts';
import { drawn } from '../src/core/simulation.ts';
import { TimelineView } from '../src/preact/index.ts';

const HOUR = 3600;
const job = (id: string, track: string, from: number, hours: number, name: string, tone: number): Span => ({ id, track, start: from * HOUR, duration: hours * HOUR, name, tone });
/** Quarters of an hour are the steps: four an hour. */
const DAY: Timeline<Span> = {
  fps: 4 / HOUR,
  next: 8,
  tracks: [
    { id: 'p1', name: 'Press 1', kind: 'press' },
    { id: 'p2', name: 'Press 2', kind: 'press' },
    { id: 'oven', name: 'Paint oven', kind: 'oven' },
    { id: 'night', name: 'Night shift', kind: 'press', locked: true },
  ],
  clips: [job('a', 'p1', 0.5, 2, 'Doors, left', 1), job('b', 'p1', 2.75, 1.5, 'Doors, right', 1), job('c', 'p2', 1, 3, 'Roof panels', 4), job('d', 'p2', 4.5, 1, 'Change the die', 2), job('e', 'oven', 3, 2.5, 'Base coat, blue', 7), job('f', 'night', 0, 6, 'Kept for the night', 8)],
};
const clock = (at: number) => `${String(6 + Math.floor(at / HOUR)).padStart(2, '0')}:${String(Math.round((at % HOUR) / 60)).padStart(2, '0')}`;

const moment = (id: string, track: string, hours: number, name: string, span?: string): Moment => ({ id, track, at: hours * HOUR, name, ...(span ? { span } : {}) });
/** With `?moments` (decision 0235): one on the locked lane, two of the roof panels' job, and one at the same time as one of them. */
const MOMENTS = [moment('m1', 'night', 5, 'Lights out'), moment('m2', 'p2', 2, 'Check the fold', 'c'), moment('m3', 'p2', 3, 'First panel out', 'c'), moment('m4', 'p2', 3, 'Inspector calls')];
/** `?moments`, or `?moments=many` for two thousand on the machine's line too. */
const asked = () => new URLSearchParams(location.search).get('moments');

function Day({ app }: { app: MoonGlass }) {
  const first = useMemo(() => (asked() === null ? DAY : { ...DAY, moments: MOMENTS }), []);
  const steps = useRef(new History<Timeline<Span>>(first));
  const [line, setLine] = useState(first);
  const [at, setAt] = useState(2 * HOUR);
  const [chosen, setChosen] = useState<string | null>('b');
  const [marked, setMarked] = useState<Stretch | null>({ from: 3 * HOUR, to: 4.5 * HOUR });
  const undo = (back: boolean) => setLine((back ? steps.current.undo() : steps.current.redo()) ?? steps.current.now);
  return (
    <section class="demo-timeline" data-timeline="day">
      <div class="demo-timeline-bar">
        <button type="button" class="mg-control mg-button" onClick={() => undo(true)}>
          Undo
        </button>
        <span data-said="done">{steps.current.list().findLast((one) => one.now)?.label}</span>
        <span data-said="marked">{marked ? `Marked ${clock(marked.from)} to ${clock(marked.to)}` : 'Nothing marked'}</span>
      </div>
      <div class="demo-timeline-box">
        <TimelineView app={app} label="The day on the presses" line={line} at={at} onAt={setAt} chosen={chosen} onChoose={setChosen} marked={marked} onMarked={setMarked} says={clock} onChange={(next, what) => (steps.current.push(next, what), setLine(next))} />
      </div>
    </section>
  );
}

const KINDS = ['Computes', 'Reads memory', 'Waits', 'Writes'];

/** What each worker did, the same each time: a seed and not a clock. */
function machine(): Timeline<Span> {
  const clips: Span[] = [];
  let seed = 7;
  const tracks = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, name: `Worker ${i + 1}` }));
  for (const track of tracks) {
    let at = 0;
    for (let n = 0; n < 180; n += 1) {
      const [kind, next] = drawn(seed);
      const [long, after] = drawn(next);
      seed = after;
      const duration = 1 + Math.floor(long * 9);
      const tone = Math.floor(kind * 4);
      clips.push({ id: `${track.id}-${n}`, track: track.id, start: at, duration, name: KINDS[tone]!, tone: [1, 2, 8, 4][tone]! });
      at += duration;
    }
  }
  const line = { fps: 1, next: 0, tracks, clips };
  if (asked() !== 'many') return line;
  // One for nearly every span, part of the way into it.
  return { ...line, moments: clips.slice(0, 2000).map((one, i): Moment => ({ id: `n${i}`, track: one.track, at: one.start + Math.floor(one.duration / 2), name: `Note ${i + 1}` })) };
}

function Machine({ app }: { app: MoonGlass }) {
  const line = useMemo(machine, []);
  const [at, setAt] = useState(120);
  const [over, setOver] = useState<Span | null>(null);
  return (
    <section class="demo-timeline" data-timeline="machine">
      <div class="demo-timeline-bar">
        <span data-said="over">{over ? `${over.name}, ${over.duration} steps from step ${over.start}` : `${line.clips.length} spans`}</span>
      </div>
      <div class="demo-timeline-box">
        <TimelineView app={app} label="What each worker did" line={line} at={at} onAt={setAt} says={(step) => `${Math.round(step)}`} tall={() => 18} onPoint={setOver} scale={6} />
      </div>
    </section>
  );
}

export function addTimelines(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.timelines', name: 'Open view: Timelines', paletteOnly: true, run: () => app.openView('timelines') });
  app.views.add({
    id: 'timelines',
    title: 'Timelines',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-timelines">
          <Day app={app} />
          <Machine app={app} />
        </div>
      ),
    },
  });
}
