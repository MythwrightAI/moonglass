// The demo's Small parts (from the palette): small looks of the kit's parts as Mythwright draws them, each in a part of
// its own that its check pictures alone. Tiles on the panel's ground (gap 157); a list of agents, one saying under its
// line that it needs a key, in the warn ink with no ground, and Set beside it (gaps 134 and 135); a two-way choice
// 32 px tall, its options 26 (gap 160); fields labelled in small capitals (gap 162); a table of grants whose rows are as
// tall as their Withdraw, and flags in a panel turned by on and off, rows as tall as their buttons (gaps 163 and 178);
// reactions whose picker is grouped as Mythwright's, the app's own under Custom with Add emoji (gap 156).

import type { MoonGlass } from '../src/core/app.ts';
import type { TableSource } from '../src/core/windowed.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Reaction } from '../src/core/emoji.ts';
import { Badge, Field, FigureTable, Glyph, ownEmoji, Panel, PickLines, Reactions, Segmented, StatTile, TableView } from '../src/preact/index.ts';

const AGENTS: { name: string; now: string; program: string; key?: string | string[]; team?: string }[] = [
  { name: 'builder', now: 'Working on SO-52041', program: 'stand-in', team: 'Builds for the line · its team' },
  { name: 'painter', now: 'Waiting', program: 'stand-in', key: 'PAINT_KEY' },
  { name: 'checker', now: 'Idle', program: 'stand-in' },
  { name: 'inspector', now: 'Waiting', program: 'stand-in', key: ['CAMERA_KEY', 'LEDGER_KEY'] },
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

const VIEWERS = [
  { who: 'Ana Moreno', views: 14, last: 'today' },
  { who: 'line-worker-1', views: 6, last: 'yesterday' },
  { who: 'Planner', views: 2, last: 'Dec 9' },
];

const viewers: TableSource = {
  fields: [
    { id: 'who', name: 'Who', width: 200 },
    { id: 'views', name: 'Views', width: 100, kind: 'number' },
    { id: 'last', name: 'Last', width: 140 },
  ],
  count: () => VIEWERS.length,
  read: (from, to) => VIEWERS.slice(from, to),
};

/** Rows and a label a half pixel off the kit's own, as another app has them (gap 158): rows 33.2 px, a label at 12.5. */
function HalfPixel() {
  const [name, setName] = useState('Body line');
  return (
    <>
      <div class="demo-smallparts-viewers">
        <TableView source={viewers} label="Who looked" look="grid" rowHeight={33.2} />
      </div>
      <div class="demo-smallparts-label">
        <Field label="Workspace name">
          <input spellcheck={false} class="mg-input" value={name} onInput={(event) => setName(event.currentTarget.value)} />
        </Field>
      </div>
    </>
  );
}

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
        <input spellcheck={false} class="mg-input" value={who} placeholder="A person or a group" onInput={(event) => setWho(event.currentTarget.value)} />
      </Field>
      <Field label="Until" look="caps">
        <input spellcheck={false} class="mg-input" value={until} onInput={(event) => setUntil(event.currentTarget.value)} />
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

const OWN = [
  ownEmoji('torque', `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" fill="#f2b84b"/><path d="M4 12l6-6M9 4h3v3" stroke="#05070e" stroke-width="2" fill="none"/></svg>')}`, ['wrench']),
  ownEmoji('shift', `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" fill="#6aaaf0"/><path d="M4 8h8" stroke="#05070e" stroke-width="2"/></svg>')}`, ['night']),
];

function Reacted({ app, id, own }: { app: MoonGlass; id: string; own: typeof OWN }) {
  const [reactions, setReactions] = useState<Reaction[]>([{ emoji: '👍', count: 1, who: ['Ana Moreno'], mine: false }]);
  return (
    <div class="demo-smallparts-reacted" data-reacted={id}>
      <Reactions
        label={`Reactions to the ${id} note`}
        reactions={reactions}
        me="me"
        own={own}
        pickerLook="grouped"
        onAddEmoji={() => app.toasts.add('An emoji of the line to add')}
        onToggle={(emoji, on) => {
          setReactions((was) => {
            const had = was.find((one) => one.emoji === emoji);
            if (!had) return [...was, { emoji, count: 1, who: ['me'], mine: true }];
            return was.map((one) => (one === had ? { ...had, count: had.count + (on ? 1 : -1), mine: on, who: on ? [...had.who, 'me'] : had.who.filter((who) => who !== 'me') } : one)).filter((one) => one.count > 0);
          });
        }}
      />
    </div>
  );
}

/** The app's own form for a new emoji, drawn in the picker's place (gap 230): a name, then back with it found. */
function NewEmoji({ back }: { back: (name?: string) => void }) {
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => void requestAnimationFrame(() => field.current?.focus({ preventScroll: true })), []);
  return (
    <form
      class="demo-new-emoji"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) back(name.trim());
      }}
    >
      <strong>Add an emoji</strong>
      <input spellcheck={false} class="mg-input" aria-label="Its name" placeholder="Its name" value={name} ref={field} onInput={(event) => setName(event.currentTarget.value.replace(/[^a-z0-9_-]/gi, ''))} />
      <span class="demo-new-emoji-acts">
        <button type="button" class="mg-button ghost" onClick={() => back()}>
          Cancel
        </button>
        <button type="submit" class="mg-button primary">
          Add
        </button>
      </span>
    </form>
  );
}

/** Reactions whose picker turns into the app's form and back, saying who added each of its own with Remove (gap 230). */
function ReactedAdding({ app }: { app: MoonGlass }) {
  const [own, setOwn] = useState(() => OWN.map((one) => ({ ...one, by: 'Ana Moreno' })));
  const [reactions, setReactions] = useState<Reaction[]>([]);
  return (
    <div class="demo-smallparts-reacted" data-reacted="adding">
      <Reactions
        label="Reactions to the third note"
        reactions={reactions}
        me="me"
        own={own}
        pickerLook="grouped"
        pickerAdding={(back) => (
          <NewEmoji
            back={(name) => {
              if (name) setOwn((was) => [...was, { ...ownEmoji(name, OWN[0]!.picture!), by: 'you', mayRemove: true }]);
              back(name);
            }}
          />
        )}
        onRemoveEmoji={(item) => {
          setOwn((was) => was.filter((one) => one.emoji !== item.emoji));
          app.toasts.add(`${item.emoji} removed`);
        }}
        onToggle={(emoji, on) => setReactions((was) => (on ? [...was, { emoji, count: 1, who: ['me'], mine: true }] : was.filter((one) => one.emoji !== emoji)))}
      />
    </div>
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
              underLead={30}
              under={(index) => {
                const { key, team } = AGENTS[index] ?? {};
                // A line of words shorter than a key's, each as tall as it is (gap 315), as Mythwright's agent's team row.
                if (team) return <span class="demo-team-line">{team}</span>;
                // One line a key (gap 210): an agent needing two has two.
                return key
                  ? [key].flat().map((one) => (
                      <span class="demo-needs-key">
                        <Badge tone="warn" look="words">
                          Needs a key
                        </Badge>
                        <code>{one}</code>
                        <button type="button" class="mg-control mg-button" onClick={() => app.toasts.add(`${AGENTS[index]!.name}: ${one} is asked for`)}>
                          Set
                        </button>
                      </span>
                    ))
                  : null;
              }}
            />
          </section>
          <section class="demo-smallparts-part" data-part="grants" aria-label="Grants">
            <Grants app={app} />
          </section>
          <section class="demo-smallparts-part demo-smallparts-flags" data-part="flags" aria-label="Flags">
            <Flags app={app} />
          </section>
          <section class="demo-smallparts-part" data-part="emoji" aria-label="Reactions">
            <Reacted app={app} id="first" own={[]} />
            <Reacted app={app} id="second" own={OWN} />
            <ReactedAdding app={app} />
          </section>
          <section class="demo-smallparts-part" data-part="stands" aria-label="How each stands">
            <Badge look="stands" tone="good">
              working · 2 m
            </Badge>
          </section>
          <section class="demo-smallparts-part" data-part="ways" aria-label="Ways to add an agent">
            <PickLines
              label="How to add an agent"
              onPick={(id) => app.toasts.add(id === 'here' ? 'Its model is asked for next' : 'Its invitation is written next')}
              lines={[
                { id: 'here', title: 'An agent run here', says: 'One this factory runs, on a model of your choosing.', icon: <Glyph name="robot" /> },
                { id: 'outside', title: 'An agent from outside', says: 'Somebody runs it themselves, and it joins with an invitation.', icon: <Glyph name="globe" /> },
                { id: 'copy', title: 'A copy of one', says: 'With the same model and rules.', icon: <Glyph name="copy" />, refused: 'There is none to copy yet.' },
              ]}
            />
          </section>
        </div>
      ),
    },
  });
}

/** The Viewers (from the palette): rows and a label a half pixel off the kit's own (gap 158), alone on their page. */
export function addViewers(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.viewers', name: 'Open view: Viewers', paletteOnly: true, run: () => app.openView('viewers') });
  app.views.add({
    id: 'viewers',
    title: 'Viewers',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-smallparts">
          <section class="demo-smallparts-part demo-smallparts-half" data-part="half" aria-label="Who looked">
            <HalfPixel />
          </section>
        </div>
      ),
    },
  });
}
