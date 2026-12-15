// The demo's views beyond the line itself: the resources tree, the inspector (a property grid over the selection),
// the throughput charts and the log of cars built. Each reads the one line model and the one selection.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { isListed } from '../src/core/commands.ts';
import { propertyGrid } from '../src/core/props.ts';
import { idOf, kindOf } from '../src/core/selection.ts';
import type { TreeNode } from '../src/core/tree.ts';
import { Chart, Composer, Segmented, Sending, StatTile, TreeView, Typing, useHeard } from '../src/preact/index.ts';
import type { Offer } from '../src/core/compose.ts';
import { ZoomArea } from '../src/nav/index.ts';
import { carId, whereIs } from './model.ts';
import type { LineModel } from './model.ts';
import { PAINT_NAMES, paintOf, STATION_KINDS, STATION_NAMES } from './line/scene.ts';
import type { StationKind } from './line/scene.ts';

/** The factory as a tree: its line's stations (each selects its station), the parts and the orders. */
function treeOf(line: LineModel): TreeNode[] {
  return [
    {
      id: 'factory',
      name: 'Factory',
      kind: 'group',
      children: [
        {
          id: 'lines',
          name: 'Lines',
          kind: 'group',
          children: [
            {
              id: 'body-line',
              name: 'Body line',
              kind: 'line',
              pick: 'view:viewport',
              badge: `${line.kinds.length}`,
              children: line.kinds.map((kind) => ({ id: `st-${kind}`, name: STATION_NAMES[kind], kind: 'station', tone: line.setting(kind).lamp ? 'good' : 'dim', badge: `${line.setting(kind).crew}×`, pick: `station:${kind}` })),
            },
            { id: 'paint-line', name: 'Paint line', kind: 'line', pick: 'view:viewport3d' },
          ],
        },
        { id: 'parts', name: 'Parts', kind: 'group', pick: 'view:stations', children: ['Frames', 'Drivetrains', 'Body panels', 'Paint', 'Wheels'].map((name) => ({ id: `part-${name}`, name, kind: 'part', pick: 'view:stations' })) },
        { id: 'orders', name: 'Orders', kind: 'group', pick: 'view:orders' },
        { id: 'log', name: 'Cars built', kind: 'group', pick: 'view:log', badge: `${line.built()}` },
      ],
    },
  ];
}

export function Resources({ app, line }: { app: MoonGlass; line: LineModel }) {
  useHeard((heard) => line.listen(heard));
  const nodes = treeOf(line);
  return (
    <div class="resources">
      <TreeView nodes={nodes} selection={app.selection} label="Resources" open={['factory', 'lines', 'body-line']} filterable onActivate={(pick) => kindOf(pick) === 'station' && app.run('view.open.viewport')} />
    </div>
  );
}

/** The inspector: a property grid over what is selected, reading and writing the line model. */
export function inspectorOf(app: MoonGlass, line: LineModel) {
  return propertyGrid(
    'Inspector',
    (g) => {
      const pick = app.selection.current;
      const kind = pick ? kindOf(pick) : null;
      if (kind === 'station') {
        const station = idOf(pick!) as StationKind;
        if (!STATION_KINDS.includes(station)) return g.empty('That station is not on the line.');
        g.section(`Station · ${STATION_NAMES[station]}`);
        g.read('Position', () => (line.kinds.includes(station) ? `${line.kinds.indexOf(station) + 1} of ${line.kinds.length}` : 'not on the line'));
        g.number('Crew', () => line.setting(station).crew, (crew) => line.change(station, { crew }), { min: 0, max: 6, step: 1, unit: 'people', hint: 'Shown as dots on the gantry' });
        g.number('Cycle', () => line.setting(station).cycle, (cycle) => line.change(station, { cycle }), { min: 10, max: 300, step: 1, unit: 's' });
        g.toggle('Lamp', () => line.setting(station).lamp, (lamp) => line.change(station, { lamp }), 'The gantry lights while it works');
        g.read('Takt', () => `${(line.setting(station).cycle / Math.max(1, line.setting(station).crew)).toFixed(1)} s`, line.setting(station).crew === 0 ? 'bad' : 'good');
      } else if (kind === 'car') {
        const k = Number(idOf(pick!));
        const where = whereIs(line, k);
        g.section(`Car · ${carId(k)}`);
        g.read('Paint', () => PAINT_NAMES[paintOf(k)]!);
        g.read('Where', () => (where.slot > line.kinds.length + 2 ? 'built, off the line' : where.slot < 0 ? 'not yet on the line' : `slot ${Math.floor(where.slot) + 1}`));
        g.read('Parts on', () => `${where.parts} of ${line.kinds.length}`, where.parts === line.kinds.length ? 'good' : undefined);
      } else {
        g.empty('Select a station or a car: in the tree, either viewport, or a table.');
      }
    },
    {
      listen: (heard) => {
        const a = line.listen(heard);
        const b = app.selection.listen(heard);
        return () => {
          a();
          b();
        };
      },
    },
  );
}

/** Live figures: as charts, or as stat tiles with sparklines (a segmented control switches: two views of one thing). */
export function Throughput({ line }: { line: LineModel }) {
  useHeard((heard) => line.listen(heard));
  const [as, setAs] = useState<'charts' | 'tiles'>('charts');
  const budget = useMemo(() => line.frameSamples.map(() => 1000 / 60), [line.frameSamples.length]);
  const frameMs = line.frameSamples.at(-1) ?? 0;
  const crew = line.kinds.reduce((sum, kind) => sum + line.setting(kind).crew, 0);
  const idle = line.kinds.filter((kind) => line.setting(kind).crew === 0);
  return (
    <div class="throughput-box">
      <div class="throughput-head">
        <Segmented label="Show as" options={['charts', 'tiles'] as const} value={as} onChange={setAs} names={{ charts: 'Charts', tiles: 'Tiles' }} />
      </div>
      {as === 'charts' ? (
        <div class="throughput">
          <Chart title="Cars built" values={line.builtSamples} unit="cars" empty="Play the line to sample it" />
          <Chart title="Frame cost (CPU)" values={line.frameSamples} unit="ms" digits={2} reference={{ values: budget, name: '60 Hz' }} empty="Play the line to sample it" />
          <Chart title="Crew by station" kind="bars" values={line.kinds.map((kind) => line.setting(kind).crew)} labels={line.kinds.map((kind) => STATION_NAMES[kind])} unit="people" colour="var(--mg-ember)" />
        </div>
      ) : (
        <div class="throughput tiles">
          <StatTile label="Cars built" value={line.built()} unit="cars" values={line.builtSamples} sentence="Cars that have left the line since it started." />
          <StatTile label="Frame cost" value={frameMs.toFixed(2)} unit="ms" values={line.frameSamples} tone={frameMs > 16.7 ? 'bad' : frameMs > 8 ? 'warn' : 'good'} sentence="The line's own work a frame, against 16.7 ms at 60 Hz." />
          <StatTile label="Crew" value={crew} unit="people" tone={idle.length ? 'warn' : 'good'} sentence={idle.length ? `No crew at ${idle.map((kind) => STATION_NAMES[kind]).join(', ')}.` : 'Every station has a crew.'} />
        </div>
      )}
    </div>
  );
}

const CARD = { width: 180, height: 120 };

/**
 * The floor plan: each station a card on a board that zooms and pans with the keys and gestures every surface has.
 * Drag a card to move it (Esc while dragging puts it back), or select it and nudge it with the arrow keys (Shift
 * for ten).
 */
export function FloorPlan({ app, line }: { app: MoonGlass; line: LineModel }) {
  useHeard((heard) => line.listen(heard));
  useHeard((heard) => app.selection.listen(heard));
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const area = new ZoomArea(app, frame.current!, content.current!, {
      bounds: () => {
        const all = line.kinds.map((kind) => line.floor.get(kind)!);
        const left = Math.min(...all.map((one) => one.x));
        const top = Math.min(...all.map((one) => one.y));
        return { x: left, y: top, width: Math.max(...all.map((one) => one.x)) + CARD.width - left, height: Math.max(...all.map((one) => one.y)) + CARD.height - top };
      },
      selected: () => {
        const pick = app.selection.current;
        return pick && kindOf(pick) === 'station' ? idOf(pick) : null;
      },
      itemAt: (id) => {
        const at = line.floor.get(id as StationKind);
        return at ? { ...at, ...CARD } : null;
      },
      moveItem: (id, x, y) => line.place(id as StationKind, x, y),
      pick: (id) => id && app.selection.select(`station:${id}`, 'floor'),
      viewed: (view) => setZoom(view.scale),
      limits: { min: 0.2, max: 4 },
    });
    return () => area.dispose();
  }, []);
  const picked = app.selection.current;
  return (
    <div class="floor" ref={frame} aria-label="Floor plan: drag to pan, Ctrl and the wheel to zoom, drag a station to move it">
      <div class="floor-content" ref={content}>
        {line.kinds.map((kind) => {
          const at = line.floor.get(kind)!;
          const settings = line.setting(kind);
          return (
            <div key={kind} class="floor-card" data-drag={kind} aria-selected={picked === `station:${kind}`} style={{ transform: `translate(${at.x}px, ${at.y}px)`, width: `${CARD.width}px`, height: `${CARD.height}px` }}>
              <b>{STATION_NAMES[kind]}</b>
              <span>
                {settings.crew} crew · {settings.cycle} s
              </span>
              <span class={settings.lamp ? 'floor-lamp on' : 'floor-lamp'}>{settings.lamp ? 'lamp on' : 'lamp off'}</span>
            </div>
          );
        })}
      </div>
      <div class="floor-zoom">{Math.round(zoom * 100)}%</div>
    </div>
  );
}

interface Note {
  id: number;
  text: string;
  files: { name: string; url: string | null; size: number }[];
  at: string;
  state: 'sending' | 'sent';
}

/** Who may be named in a note, after @. */
const PEOPLE = [
  { id: 'ada', label: '@Ada', hint: 'Line lead' },
  { id: 'lin', label: '@Lin', hint: 'Paint shop' },
  { id: 'sam', label: '@Sam', hint: 'Quality' },
  { id: 'builder', label: '@builder', hint: 'An agent: builds what is asked' },
];

/**
 * Notes on the line, written in the kit's composer: + attaches files (or, from its menu, a snapshot of the line or
 * the count built), and a file can be dropped or pasted in. The demo keeps what is sent in memory; an app decides
 * where files go.
 */
export function Notes({ line, app }: { line: LineModel; app?: MoonGlass }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [typing, setTyping] = useState<string[]>([]);
  // @ names a person or an agent; / at the start runs one of the app's commands (decision 0029).
  const offers = ({ trigger, query }: { trigger: string; query: string }): Offer[] => {
    const q = query.toLowerCase();
    if (trigger === '@') return PEOPLE.filter((one) => one.label.slice(1).toLowerCase().startsWith(q)).map((one) => ({ ...one, insert: one.label }));
    return (app?.commands.list() ?? [])
      .filter((one) => isListed(one) && (one.id.startsWith(q) || one.name.toLowerCase().includes(q)))
      .slice(0, 8)
      .map((one) => ({ id: one.id, label: `/${one.id}`, insert: `/${one.id}`, hint: one.name }));
  };
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }), [notes.length]);
  return (
    <div class="notes">
      <ol class="notes-list" ref={list} aria-label="Notes">
        {notes.length === 0 && <li class="notes-none">No notes yet. Write one below; attach a file with +, or drop or paste one.</li>}
        {notes.map((note) => (
          <li key={note.id} class="notes-note">
            <Sending state={note.state}>
            <span class="notes-at">{note.at}</span>
            {note.text && <p>{note.text}</p>}
            {note.files.length > 0 && (
              <ul class="notes-files">
                {note.files.map((one) => (
                  <li key={one.name}>{one.url ? <img src={one.url} alt={one.name} /> : one.name}</li>
                ))}
              </ul>
            )}
            </Sending>
          </li>
        ))}
      </ol>
      <Typing names={typing} />
      <Composer
        placeholder="Note something about the line: @ names someone, / at the start a command"
        label="Note"
        offers={offers}
        recall={notes.filter((one) => one.state === 'sent' && one.text).map((one) => one.text)}
        clearAtOnce
        actions={[
          {
            id: 'snapshot',
            label: 'Attach a snapshot of the line',
            run: async ({ attach }) => {
              const canvas = document.querySelector<HTMLCanvasElement>('[data-view="viewport"] canvas');
              const blob = canvas ? await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png')) : null;
              if (blob) attach([new File([blob], `line-${line.built()}-built.png`, { type: 'image/png' })]);
            },
          },
          { id: 'built', label: 'Insert the number built', run: ({ insert }) => insert(`${line.built()} built`) },
        ]}
        onSend={async ({ text, files }) => {
          // A command at the start is run, not noted.
          const command = /^\/(\S+)\s*$/.exec(text)?.[1];
          if (command && app?.commands.has(command)) return void app.run(command);
          // Drawn at once, faint, while it is on its way; a note that says "refuse" is refused, as a server might.
          const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const id = Date.now();
          setNotes((was) => [...was, { id, text, at, state: 'sending', files: files.map((one) => ({ name: one.name, size: one.size, url: one.type.startsWith('image/') ? URL.createObjectURL(one) : null })) }]);
          await new Promise((done) => setTimeout(done, 700));
          if (/\brefuse\b/i.test(text)) {
            setNotes((was) => was.filter((one) => one.id !== id));
            return 'The line refused this note: it says "refuse". Change it and send it again.';
          }
          setNotes((was) => was.map((one) => (one.id === id ? { ...one, state: 'sent' } : one)));
          // Someone named answers: they are shown typing for a moment.
          const named = PEOPLE.find((one) => text.includes(one.label));
          if (named) {
            setTyping([named.label.slice(1)]);
            setTimeout(() => setTyping([]), 1800);
          }
        }}
      />
    </div>
  );
}
