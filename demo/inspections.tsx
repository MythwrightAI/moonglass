// The demo's Inspections (Alt+Shift+I), a table laid out as Mythwright's client lays out a table's page (decision 0075):
// a compact head (where it is above it, its count beside its title, when it was edited, Follow, its link, its pin and
// a gear), its views as icons with the New row as the primary button, and its grid as the client's (decision 0076). And
// the Crew (Alt+Shift+C): a list in columns as the client lists its agents, in bands of their station, each a name over
// a faint line, and a station's own shifts under its band's heading (gap 54), as the client puts a project's team there;
// its mark before its title and each line's icon buttons before its menu (gap 59); as cards where it is narrow (gap 56).

import { TableViews } from './pageviews.tsx';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { propertiesShown, shownSaid, ViewEditing } from '../src/core/viewparts.ts';
import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { Field, Glyph, IconButton, PageHead, Select, TableView, TextBox, TitleField, viewedSource } from '../src/preact/index.ts';

const STATIONS = ['Frame jig', 'Body weld', 'Paint booth', 'Final check'];
const FIRST: Row[] = [
  { title: 'Frame jig squared', station: 'Frame jig', result: 'Passed', due: '2026-12-14' },
  { title: 'Weld seams on the sills', station: 'Body weld', result: 'Held', due: '2026-12-15' },
  { title: 'Paint depth on the bonnet', station: 'Paint booth', result: 'Passed', due: '2026-12-15' },
  { title: 'Doors close flush', station: 'Final check', result: 'Open', due: '2026-12-16' },
  { title: 'Torque on the wheel nuts', station: 'Final check', result: 'Open', due: '2026-12-17' },
];

/** The inspections, kept in memory: a cell changed or a row added is taken, a row with no title refused. */
export function inspections(): TableSource & { reset(): void } {
  let rows = FIRST.map((one) => ({ ...one }));
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  return {
    fields: [
      { id: 'title', name: 'Title', width: 260, editable: true },
      { id: 'station', name: 'Station', width: 140, kind: 'choice', options: STATIONS, editable: true },
      { id: 'result', name: 'Result', width: 120, kind: 'choice', options: ['Open', 'Passed', 'Held'], editable: true },
      { id: 'due', name: 'Due', width: 120, kind: 'date', editable: true },
    ],
    count: () => rows.length,
    read: (from, to) => rows.slice(from, to),
    change(index, field, value) {
      if (field === 'title' && !String(value ?? '').trim()) return 'An inspection needs a title: write what is checked.';
      rows = rows.map((one, at) => (at === index ? { ...one, [field]: value } : one));
      tell();
    },
    add(row) {
      if (!String(row.title ?? '').trim()) return 'An inspection needs a title: write what is checked.';
      rows = [...rows, { title: null, station: null, result: 'Open', due: null, ...row }];
      tell();
    },
    adding: 'New inspection',
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    reset() {
      rows = FIRST.map((one) => ({ ...one }));
      tell();
    },
  };
}

const VIEWS: View[] = [
  { id: 'all', name: 'All', shared: true },
  { id: 'cards', name: 'Cards', shared: true, layout: 'gallery', title: 'title' },
  { id: 'due', name: 'Due', shared: false, layout: 'calendar', date: 'due', title: 'title' },
  // A view whose body the app draws (decision 0077): the form an inspection is asked for by.
  { id: 'ask', name: 'Ask', shared: true, body: 'form' },
];

/** The Ask view's body: a form as the client draws one, its title edited in place, each question a field. */
function AskForm({ source, app }: { source: TableSource; app: MoonGlass }) {
  const [title, setTitle] = useState('Ask for an inspection');
  const [what, setWhat] = useState('');
  const [station, setStation] = useState(STATIONS[0]!);
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form
      class="demo-ask"
      onSubmit={async (event) => {
        event.preventDefault();
        const said = await source.add!({ title: what.trim(), station, result: 'Open' });
        if (typeof said === 'string') return setProblem(said);
        setProblem(null);
        setWhat('');
        setNotes('');
        app.toasts.add('Sent');
      }}
    >
      <TitleField thing="ask-form" label="The form's title" value={title} onDone={(words) => (words.length > 60 ? 'A title is at most 60 letters: say it shorter.' : void setTitle(words))} />
      <Field look="form" label="What is checked" required help="One thing, as it is written on the line's sheet." problem={problem}>
        <input spellcheck={false} class="mg-input" value={what} onInput={(event) => (setWhat(event.currentTarget.value), setProblem(null))} />
      </Field>
      <Field look="form" label="Station">
        <Select label="Station" value={station} options={STATIONS} onChange={setStation} />
      </Field>
      <Field look="form" label="Notes" help="What the checker should know first.">
        <TextBox value={notes} onInput={setNotes} />
      </Field>
      <button type="submit" class="mg-button primary">
        Send
      </button>
    </form>
  );
}

function Inspections({ app, source }: { app: MoonGlass; source: TableSource }) {
  const [count, setCount] = useState(source.count());
  const [folded, onFold] = useState<string[]>([]);
  const [following, setFollowing] = useState(false);
  const [pinned, setPinned] = useState(false);
  useEffect(() => source.listen?.(() => setCount(source.count())), [source]);
  // The view's parts opened from the gear's menu, outside the views' bar (gap 102), as Mythwright's Settings opens them.
  const editing = useMemo(() => new ViewEditing(), []);
  const gear = useRef<HTMLButtonElement>(null);
  const shownView = useRef<View | null>(null);
  const part = (which: 'properties' | 'filter' | 'sort' | 'group') => () => editing.open(which, gear.current);
  useEffect(
    () =>
      app.menus.add({
        id: 'demo.inspections',
        title: 'More for this page',
        items: () => [
          { id: 'properties', label: 'Property visibility', hint: shownView.current ? shownSaid(propertiesShown(source.fields, shownView.current)) : undefined, run: part('properties') },
          { id: 'filter', label: 'Filter', run: part('filter') },
          { id: 'sort', label: 'Sort', run: part('sort') },
          { id: 'group', label: 'Group', run: part('group') },
          { kind: 'separator' },
          { id: 'export', label: 'Export as CSV', run: () => app.toasts.add('Exported 5 inspections') },
          { id: 'history', label: 'History', run: () => app.toasts.add('Edited by Ana Lima at 3:01 PM') },
        ],
      }),
    [],
  );
  const where = useMemo(() => [{ title: 'Line', link: { href: '#line', onClick: (event: MouseEvent) => (event.preventDefault(), app.toasts.add('The line')) } }, { title: 'Inspections' }], []);
  return (
    <PageHead
      look="compact"
      label="Inspections"
      wrap
      where={where}
      title="Inspections"
      said={count === 1 ? '1 inspection' : `${count} inspections`}
      quiet="Edited 3:01 PM"
      actions={
        <>
          <IconButton label={following ? 'Stop following' : 'Follow'} icon="bell" words={following ? 'Following' : 'Follow'} on={following} onPress={() => setFollowing(!following)} />
          <IconButton label="Copy link" icon="link" onPress={() => app.toasts.add('Link copied')} />
          <IconButton label={pinned ? 'Unpin' : 'Pin'} icon="pin" pressed={pinned} onPress={() => setPinned(!pinned)} />
          <IconButton label="More for this page" icon="gear" menu="demo.inspections" buttonRef={gear} />
        </>
      }
    >
      <TableViews
        app={app}
        source={source}
        label="Inspections"
        folds={{folded, onFold}} bandsAs="tag"
        views={VIEWS}
        bar="icons"
        today="2026-12-13"
        newLabel="New"
        newItems={() => [
          { id: 'inspection', label: 'New inspection', run: () => app.toasts.add('A new inspection') },
          { id: 'template', label: 'From a template…', run: () => app.toasts.add('An inspection from a template') },
        ]}
        editing={editing}
        viewMenu={{ copyLink: (view) => app.toasts.add(`Link to ${view.name} copied`), settings: (view) => app.toasts.add(`Settings of ${view.name}`) }}
        onShown={(view) => ((shownView.current = view), ((window as unknown as { moonglassInspectionsShown: string }).moonglassInspectionsShown = `${view.name}:${view.filter?.rules.length ?? 0}`))}
        onOpen={(row) => app.toasts.add(`${row.title}`)}
        bodies={{ form: { name: 'Form', says: 'Questions others answer to add a row.', icon: <Glyph name="form" />, draw: () => <AskForm source={source} app={app} /> } }}
        table={{ look: 'grid', cards: 560, onAddField: () => app.toasts.add('A new field') }}
        footOf={(_, held) => ({ adding: 'New inspection', count: held === 1 ? '1 inspection' : `${held} inspections` })}
      />
    </PageHead>
  );
}

const CREW: Row[] = [
  { name: 'ana-lima', role: 'Lead', doing: 'on shift', station: 'Body weld', since: 'since 06:00' },
  { name: 'ben-okafor', role: 'Welder', doing: 'on shift', station: 'Body weld', since: 'since 06:00' },
  { name: 'cleo-varga', role: 'Painter', doing: 'on a break', station: 'Paint booth', since: 'back at 10:15' },
  { name: 'dev-rao', role: 'Painter', doing: 'off', station: 'Paint booth', since: 'next on tomorrow' },
  { name: 'eli-brandt', role: 'Checker', doing: 'on shift', station: 'Final check', since: 'since 07:30' },
];

/** The shifts each station keeps, drawn under its band's heading: what each is called and how many it takes. */
const SHIFTS: Record<string, { name: string; count: number }[]> = {
  'Body weld': [{ name: 'Weld cell', count: 2 }],
  'Paint booth': [
    { name: 'Booth crew', count: 2 },
    { name: 'Night cover', count: 1 },
  ],
};

/** A shift under a band: its name opened by a press, × and how many it takes, changed in place and kept on leaving. */
function Shift({ app, station, shift, onCount }: { app: MoonGlass; station: string; shift: { name: string; count: number }; onCount: (count: number) => void }) {
  const [count, setCount] = useState(String(shift.count));
  useEffect(() => setCount(String(shift.count)), [shift.count]);
  const keep = () => {
    const wanted = Number(count);
    if (count.trim() === '' || !Number.isInteger(wanted) || wanted < 0) return setCount(String(shift.count));
    if (wanted !== shift.count) onCount(wanted);
  };
  return (
    <span class="demo-shift" data-shift={`${station}/${shift.name}`}>
      <button type="button" class="demo-shift-open" onClick={() => app.toasts.add(`The ${shift.name} shift`)}>
        {shift.name}
      </button>
      <span class="demo-shift-times" aria-hidden="true">
        ×
      </span>
      <input
        class="demo-shift-count"
        type="number"
        min={0}
        step={1}
        aria-label={`How many on ${shift.name}`}
        value={count}
        onInput={(event) => setCount((event.target as HTMLInputElement).value)}
        onBlur={keep}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
          if (event.key === 'Escape') setCount(String(shift.count));
        }}
      />
    </span>
  );
}

/** The crew, grouped by station, drawn as a list in columns: a band each, the name in the link's ink, a dot for each. */
function Crew({ app }: { app: MoonGlass }) {
  const source = useMemo(() => {
    const own: TableSource = {
      fields: [
        { id: 'name', name: 'Name', width: 200 },
        { id: 'role', name: 'Role', width: 140 },
        { id: 'doing', name: 'Now', width: 160 },
        { id: 'station', name: 'Station', width: 140 },
      ],
      count: () => CREW.length,
      read: (from, to) => CREW.slice(from, to),
    };
    return viewedSource(own, { id: 'crew', name: 'Crew', shared: true, group: 'station' });
  }, []);
  const [shifts, setShifts] = useState(SHIFTS);
  const counted = (station: string, name: string, count: number) => {
    setShifts({ ...shifts, [station]: (shifts[station] ?? []).map((one) => (one.name === name ? { ...one, count } : one)) });
    app.toasts.add(`${name} takes ${count}`);
  };
  useEffect(() => app.menus.add({ id: 'demo.crew', title: 'Crew', items: (who) => [{ id: 'message', label: `Message ${who}`, run: () => app.toasts.add(`A message to ${who}`) }, { id: 'stand-down', label: `Stand ${who} down`, run: () => app.toasts.add(`${who} stood down`) }] }), []);
  return (
    <PageHead look="compact" label="Crew" title="Crew" icon={<Glyph name="list" />} said={`${CREW.length} people`}>
      <div class="demo-crew">
        <TableView
          source={source}
          label="Crew"
          look="list"
          cards={560}
          bandCount={(n) => (n === 1 ? '1 person' : `${n} people`)}
          sub={(row) => (row.since ? String(row.since) : null)}
          bandRows={(_, { band }) => shifts[band]?.map((shift) => <Shift app={app} station={band} shift={shift} onCount={(count) => counted(band, shift.name, count)} />) ?? null}
          subTone={(row) => (row.doing === 'on shift' ? 'good' : row.doing === 'off' ? null : 'warn')}
          rowMenu="demo.crew"
          rowTools={[
            { id: 'follow', label: (row) => `Follow ${row.name}`, icon: 'bell', run: (row) => app.toasts.add(`Following ${row.name}`) },
            { id: 'link', label: (row) => `Copy a link to ${row.name}`, icon: 'link', run: (row) => app.toasts.add(`A link to ${row.name} copied`), hidden: (row) => row.doing === 'off' },
          ]}
          rowMenuContext={(row) => String(row.name)}
          cell={(field, value) =>
            field.id === 'doing' ? (
              <span class="demo-doing" data-doing={value === 'on shift' ? 'on' : value === 'off' ? 'off' : 'away'}>
                <span class="demo-dot" aria-hidden="true" />
                {String(value)}
              </span>
            ) : undefined
          }
        />
      </div>
    </PageHead>
  );
}

/** Registers the Inspections and Crew pages. */
export function addInspections(app: MoonGlass): void {
  const source = inspections();
  app.views.add({ id: 'inspections', title: 'Inspections', glyph: 'orders', home: 'main', body: { kind: 'custom', component: () => <Inspections app={app} source={source} /> } });
  app.views.add({ id: 'crew', title: 'Crew', glyph: 'tree', home: 'main', body: { kind: 'custom', component: () => <Crew app={app} /> } });
}
