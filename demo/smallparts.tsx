// The demo's Small parts (from the palette): small looks of the kit's parts as Mythwright draws them, each in a part of
// its own that its check pictures alone. Tiles on the panel's ground (gap 157); a list of agents, one saying under its
// line that it needs a key, in the warn ink with no ground, and Set beside it (gaps 134 and 135); a two-way choice
// 32 px tall, its options 26 (gap 160); fields labelled in small capitals (gap 162); a table of grants whose rows are as
// tall as their Withdraw, and flags in a panel turned by on and off, rows as tall as their buttons (gaps 163 and 178).

import type { MoonGlass } from '../src/core/app.ts';
import type { TableSource } from '../src/core/windowed.ts';
import { useState } from 'preact/hooks';
import { Badge, Field, FigureTable, Panel, Segmented, StatTile, TableView } from '../src/preact/index.ts';

const AGENTS: { name: string; now: string; program: string; key?: string }[] = [
  { name: 'builder', now: 'Working on SO-52041', program: 'stand-in' },
  { name: 'painter', now: 'Waiting', program: 'stand-in', key: 'PAINT_KEY' },
  { name: 'checker', now: 'Idle', program: 'stand-in' },
];

const agents: TableSource = {
  fields: [
    { id: 'name', name: 'Agent', width: 160 },
    { id: 'now', name: 'Now', width: 220 },
    { id: 'program', name: 'Program', width: 140 },
  ],
  count: () => AGENTS.length,
  read: (from, to) => AGENTS.slice(from, to).map(({ name, now, program }) => ({ name, now, program })),
};

function ForWhom() {
  const [whom, setWhom] = useState<'me' | 'everyone'>('me');
  return <Segmented label="For whom" options={['me', 'everyone'] as const} names={{ me: 'For me', everyone: 'For everyone' }} value={whom} onChange={setWhom} height={26} />;
}

function Grant() {
  const [who, setWho] = useState('');
  const [until, setUntil] = useState('2026-12-31');
  return (
    <>
      <Field label="Who" look="caps">
        <input class="mg-input" value={who} placeholder="A person or a group" onInput={(event) => setWho(event.currentTarget.value)} />
      </Field>
      <Field label="Until" look="caps">
        <input class="mg-input" value={until} onInput={(event) => setUntil(event.currentTarget.value)} />
      </Field>
    </>
  );
}

const GRANTS = [
  { who: 'Ana Moreno', may: 'Read the Orders', until: 'Dec 31' },
  { who: 'line-worker-1', may: 'Write to the Parts table and the Orders, and say in the line channel what it wrote there once each shift is done', until: 'Jan 15' },
];

function Grants({ app }: { app: MoonGlass }) {
  return (
    <FigureTable
      label="Grants"
      rowsAs="fit"
      rows={GRANTS}
      columns={[
        { key: 'who', name: 'Who', whole: true },
        { key: 'may', name: 'May' },
        { key: 'until', name: 'Until', whole: true },
        {
          key: 'withdraw',
          name: '',
          whole: true,
          said: (_, row) => (
            <button type="button" class="mg-control mg-button" onClick={() => app.toasts.add(`${String(row.who)}'s grant withdrawn`)}>
              Withdraw
            </button>
          ),
        },
      ]}
    />
  );
}

function Flags({ app }: { app: MoonGlass }) {
  const [flags, setFlags] = useState<Record<string, Record<string, boolean>>>({ 'wider-rim': { dev: true, line: false }, 'night-shift': { dev: false, line: false } });
  const turn = (flag: string, at: string) => {
    setFlags((now) => ({ ...now, [flag]: { ...now[flag]!, [at]: !now[flag]![at] } }));
    app.toasts.add(`${flag} turned ${flags[flag]![at] ? 'off' : 'on'} in ${at}`);
  };
  const value = (flag: string, at: string) => (
    <button type="button" class="mg-control mg-button toggle" aria-pressed={flags[flag]![at]} aria-label={`${flag} in ${at}`} onClick={() => turn(flag, at)}>
      {flags[flag]![at] ? 'on' : 'off'}
    </button>
  );
  return (
    <Panel title="Flags" look="inset">
      <FigureTable
        label="Flags"
        rowsAs="middle"
        rows={Object.keys(flags).map((flag) => ({ flag }))}
        columns={[
          { key: 'flag', name: 'Flag', said: (flag) => <>{String(flag)} <span class="demo-faint">switch</span></> },
          { key: 'dev', name: 'Dev', said: (_, row) => value(String(row.flag), 'dev') },
          { key: 'line', name: 'Line', said: (_, row) => value(String(row.flag), 'line') },
        ]}
      />
    </Panel>
  );
}

export function addSmallParts(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.small-parts', name: 'Open view: Small parts', paletteOnly: true, run: () => app.openView('small-parts') });
  app.views.add({
    id: 'small-parts',
    title: 'Small parts',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-smallparts">
          <section class="demo-smallparts-part demo-smallparts-tiles" data-part="tiles" aria-label="Tiles">
            <StatTile look="tile" ground="panel" label="Cars built" value="41" unit="today" sentence="Two held at Final check" />
            <StatTile look="tile" ground="panel" label="Paint" value="2.4" unit="min a car" sentence="Station 4 waits on base coat" />
            <StatTile look="tile" ground="panel" label="Parts short" value="0" />
          </section>
          <section class="demo-smallparts-part demo-smallparts-caps" data-part="caps" aria-label="A grant">
            <Grant />
          </section>
          <section class="demo-smallparts-part" data-part="choice" aria-label="A two-way choice">
            <ForWhom />
          </section>
          <section class="demo-smallparts-part demo-smallparts-under" data-part="under" aria-label="Agents">
            <TableView
              source={agents}
              label="Agents"
              look="list"
              under={(index) => {
                const key = AGENTS[index]?.key;
                return key ? (
                  <span class="demo-needs-key">
                    <Badge tone="warn" look="words">
                      Needs a key
                    </Badge>
                    <code>{key}</code>
                    <button type="button" class="mg-control mg-button" onClick={() => app.toasts.add(`${AGENTS[index]!.name}: its key is asked for`)}>
                      Set
                    </button>
                  </span>
                ) : null;
              }}
            />
          </section>
          <section class="demo-smallparts-part" data-part="grants" aria-label="Grants">
            <Grants app={app} />
          </section>
          <section class="demo-smallparts-part demo-smallparts-flags" data-part="flags" aria-label="Flags">
            <Flags app={app} />
          </section>
        </div>
      ),
    },
  });
}
