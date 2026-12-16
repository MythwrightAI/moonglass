// A map of frames that hold things (moonglass-151, decision 0191): the plant's build plan, its big blocks first, each
// opened where it stood into what it is made of, and so on down; one opened alone with the others small beside it, a
// path back over it. Three hundred cards besides, to be measured.

import { useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { FrameBox, FrameLink, FrameThing } from '../src/preact/index.ts';
import { FrameMap, layAlone, layLevel, levelsOf, Segmented, treeOf } from '../src/preact/index.ts';

interface Item {
  id: string;
  title: string;
  of?: string;
  done?: boolean;
  after?: string[];
}

const BUILD: Item[] = [
  { id: 'body', title: 'Body shop' },
  { id: 'paint', title: 'Paint' },
  { id: 'engine', title: 'Engine line' },
  { id: 'final', title: 'Final assembly' },
  { id: 'test', title: 'Test track' },
  { id: 'parts', title: 'Parts supply' },
  { id: 'press', title: 'Press the panels', of: 'body', done: true, after: ['steel'] },
  { id: 'weld', title: 'Weld the frame', of: 'body', done: true, after: ['press'] },
  { id: 'doors', title: 'Hang the doors', of: 'body', after: ['weld'] },
  { id: 'prime', title: 'Prime', of: 'paint', after: ['doors'] },
  { id: 'coat', title: 'Base coat', of: 'paint', after: ['prime'] },
  { id: 'clear', title: 'Clear coat', of: 'paint', after: ['coat'] },
  { id: 'block', title: 'Cast the block', of: 'engine', done: true, after: ['castings'] },
  { id: 'heads', title: 'Fit the heads', of: 'engine', after: ['block'] },
  { id: 'run-in', title: 'Run it in', of: 'engine', after: ['heads'] },
  { id: 'marry', title: 'Marry body and engine', of: 'final', after: ['clear', 'run-in'] },
  { id: 'wire', title: 'Wire the cabin', of: 'final', after: ['marry', 'looms'] },
  { id: 'seats', title: 'Seats and trim', of: 'final', after: ['marry'] },
  { id: 'glass', title: 'Glass', of: 'final', after: ['marry'] },
  { id: 'brakes', title: 'Brake test', of: 'test', after: ['wire'] },
  { id: 'rain', title: 'Rain booth', of: 'test', after: ['glass'] },
  { id: 'road', title: 'Road test', of: 'test', after: ['brakes', 'rain'] },
  { id: 'steel', title: 'Steel coils', of: 'parts', done: true },
  { id: 'castings', title: 'Castings', of: 'parts', done: true },
  { id: 'looms', title: 'Wiring looms', of: 'parts' },
  { id: 'loom-cut', title: 'Cut the wires', of: 'looms', done: true },
  { id: 'loom-crimp', title: 'Crimp the ends', of: 'looms', after: ['loom-cut'] },
  { id: 'loom-tape', title: 'Tape the loom', of: 'looms', after: ['loom-crimp'] },
  { id: 'heads-bore', title: 'Bore the valves', of: 'heads' },
  { id: 'heads-seat', title: 'Seat the valves', of: 'heads', after: ['heads-bore'] },
];

/** Three hundred cards in twelve blocks, joined as a long plan is: each mostly to those just before it. */
const MANY: Item[] = [
  ...Array.from({ length: 12 }, (_, at): Item => ({ id: `b${at}`, title: `Block ${at + 1}` })),
  ...Array.from({ length: 288 }, (_, at): Item => ({
    id: `c${at}`,
    title: `Card ${at + 1}`,
    of: `b${Math.floor(at / 24)}`,
    done: at % 5 === 0,
    after: at % 24 ? [`c${at - 1}`, ...(at % 7 === 3 && at > 30 ? [`c${at - 27}`] : [])] : at ? [`c${at - 13}`] : [],
  })),
];

const PLANS = { build: BUILD, many: MANY };
const SIZES = { big: () => ({ width: 220, height: 112 }), card: () => ({ width: 150, height: 44 }), small: { width: 168, height: 64 }, head: 48 };
const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

function BuildPlan({ app }: { app: MoonGlass }) {
  const [which, setWhich] = useState<keyof typeof PLANS>('build');
  const items = PLANS[which];
  const things = useMemo<FrameThing[]>(() => items.map((one) => ({ id: one.id, of: one.of ?? '' })), [items]);
  const links = useMemo<FrameLink[]>(() => items.flatMap((one) => (one.after ?? []).map((from) => ({ from, to: one.id, kind: 'waits' }))), [items]);
  const byId = useMemo(() => new Map(items.map((one) => [one.id, one])), [items]);
  const tree = useMemo(() => treeOf(things), [things]);
  const counts = useMemo(() => levelsOf(things), [things]);
  const [level, setLevel] = useState(1);
  const [alone, setAlone] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = Math.min(level, counts.length);
  const laid = useMemo(() => (alone ? layAlone(things, links, alone, SIZES) : layLevel(things, links, shown, SIZES)), [things, links, alone, shown]);
  const view = useRef({ whole: () => {}, scale: 1 });
  const title = (id: string) => byId.get(id)?.title ?? id;
  const kids = (id: string) => tree.kids(id);
  const doneOf = (id: string) => kids(id).filter((one) => byId.get(one)?.done).length;
  const names = Object.fromEntries(counts.map((count, at) => [String(at + 1), `Level ${at + 1} · ${at === 0 ? many(count, 'block', 'blocks') : at === 1 ? many(count, 'part', 'parts') : many(count, 'step', 'steps')}`]));
  const out = () => {
    if (alone) setAlone(tree.within(alone) || null);
    else if (shown > 1) setLevel(shown - 1);
  };
  const face = (box: FrameBox) => {
    const has = kids(box.id).length;
    if (box.as === 'card') return <div class={`demo-plan-card ${byId.get(box.id)?.done ? 'is-done' : ''}`}>{title(box.id)}</div>;
    return (
      <div class={`demo-plan-big is-${box.as}`}>
        <strong>{title(box.id)}</strong>
        <span>{has ? `${doneOf(box.id)} of ${many(has, 'part', 'parts')} done` : byId.get(box.id)?.done ? 'Done' : 'To do'}</span>
      </div>
    );
  };
  const path = alone ? tree.path(alone) : [];
  return (
    <div class="demo-changes demo-plan">
      <h2 class="demo-run-head">The build</h2>
      <div class="demo-plan-bar">
        <Segmented label="Which plan" options={['build', 'many'] as const} value={which} onChange={(next) => (setWhich(next), setAlone(null), setLevel(1), setChosen(null))} names={{ build: 'The build', many: 'Three hundred cards' }} />
        {counts.length > 1 && (
          <Segmented label="How far down it is opened" options={counts.map((_, at) => String(at + 1))} value={alone ? '' : String(shown)} onChange={(next) => (setAlone(null), setLevel(Number(next)))} names={names} />
        )}
      </div>
      <nav class="demo-plan-path" aria-label="Where in the plan">
        <button class="mg-button mg-control ghost" aria-current={alone ? undefined : 'page'} onClick={() => setAlone(null)}>
          The build
        </button>
        {path.map((id) => (
          <span key={id}>
            <span aria-hidden="true"> › </span>
            <button class="mg-button mg-control ghost" aria-current={id === alone ? 'page' : undefined} onClick={() => setAlone(id)}>
              {title(id)}
            </button>
          </span>
        ))}
      </nav>
      <div class="demo-plan-map">
        <FrameMap
          app={app}
          laid={laid}
          stand={alone ? `alone ${alone}` : `${which} level ${shown}`}
          label={alone ? `${title(alone)}, opened: its ${kids(alone).length} parts` : `The build, ${names[String(shown)] ?? 'its cards'}`}
          card={face}
          frame={(box) => (
            <div class="demo-plan-head">
              <strong>{title(box.id)}</strong>
              <span>
                {doneOf(box.id)} of {kids(box.id).length} done
              </span>
            </div>
          )}
          says={(box) => `${title(box.id)}${kids(box.id).length ? `, ${kids(box.id).length} parts, ${doneOf(box.id)} done: Enter opens it` : byId.get(box.id)?.done ? ', done' : ''}`}
          counts={(link) => (link.pairs.length === 1 ? '' : `${link.pairs.length} wait`)}
          chosen={chosen}
          opens={(id) => kids(id).length > 0 && id !== alone}
          onOpen={setAlone}
          onChoose={setChosen}
          onOut={out}
          onView={(now) => (view.current = now)}
        />
      </div>
      <p class="demo-run-chosen demo-plan-chosen">{chosen ? `${title(chosen)} chosen` : 'Enter or a press opens a block in place; Esc goes back out.'}</p>
    </div>
  );
}

export function addBuildPlan(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.build-plan', name: 'Open view: Build plan', paletteOnly: true, run: () => app.openView('build-plan') });
  app.views.add({ id: 'build-plan', title: 'Build plan', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <BuildPlan app={app} /> } });
}
