// The demo's Workshops (Alt+Shift+O): a grid wider than its room whose row tools (Run now, Pause and the gear) stay at
// its right edge under a head of their own as it scrolls sideways (gap 68); a row opened by Enter or a double press,
// its cells not to be edited (the grid's `onOpen`); and the station's settings beside it as settings lines (gap 60):
// groups under quiet headings, a value at the right, a chevron that opens a part in the list's place, a switch, a line
// that cannot be pressed saying why, and Remove in the error ink.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { SettingGroup } from '../src/core/lines.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { Glyph, IconButton, PageHead, SettingsLines, TableView } from '../src/preact/index.ts';

const STATIONS: Row[] = [
  { name: 'Paint', line: 'North', shift: 'Day', crew: 6, rate: 41, kept: 'Running', last: '08:12', next: '09:00', notes: 'Primer first' },
  { name: 'Weld', line: 'North', shift: 'Day', crew: 8, rate: 37, kept: 'Paused', last: '07:58', next: '—', notes: 'Torch two out' },
  { name: 'Press', line: 'South', shift: 'Night', crew: 4, rate: 52, kept: 'Running', last: '08:20', next: '08:45', notes: '' },
  { name: 'Trim', line: 'South', shift: 'Day', crew: 5, rate: 29, kept: 'Running', last: '08:03', next: '08:30', notes: 'New seats' },
  { name: 'Glass', line: 'East', shift: 'Day', crew: 3, rate: 18, kept: 'Running', last: '08:15', next: '09:15', notes: '' },
  { name: 'Check', line: 'East', shift: 'Night', crew: 2, rate: 60, kept: 'Paused', last: '06:40', next: '—', notes: 'Waiting on parts' },
];

function source(): TableSource {
  return {
    fields: [
      { id: 'name', name: 'Workshop', width: 160 },
      { id: 'line', name: 'Line', width: 120 },
      { id: 'shift', name: 'Shift', width: 120 },
      { id: 'crew', name: 'Crew', width: 100, kind: 'number' },
      { id: 'rate', name: 'Per hour', width: 110, kind: 'number' },
      { id: 'kept', name: 'State', width: 130 },
      { id: 'last', name: 'Last run', width: 120 },
      { id: 'next', name: 'Next run', width: 120 },
      { id: 'notes', name: 'Notes', width: 220 },
    ],
    count: () => STATIONS.length,
    read: (from, to) => STATIONS.slice(from, to),
  };
}

/** Who may write a workshop's runs: a line's own choices (gap 103). */
const WRITERS = [
  { value: 'everybody', label: 'Everybody' },
  { value: 'people', label: 'People' },
  { value: 'agents', label: 'Agents' },
  { value: 'nobody', label: 'Nobody but the app' },
];

/** The settings of a station, as lines; a line that opens shows its part in the list's place. */
function WorkshopSettings({ app, station, onClose }: { app: MoonGlass; station: Row; onClose: () => void }) {
  const [part, setPart] = useState<string | null>(null);
  const [kept, setKept] = useState(station.kept === 'Running');
  const [back, setBack] = useState<string | null>(null);
  const [writer, setWriter] = useState('everybody');
  const name = String(station.name);
  if (part === 'shift') {
    return (
      <aside class="demo-workshops-side" aria-label={`${name}: Shift`}>
        <header class="demo-workshops-side-head">
          <IconButton label="Back to the settings" icon={<span aria-hidden="true">‹</span>} onPress={() => (setBack('shift'), setPart(null))} />
          <strong>Shift</strong>
        </header>
        <SettingsLines
          label="Shift"
          groups={[{ id: 'shifts', lines: ['Day', 'Night', 'Both'].map((one) => ({ id: one, label: one, value: one === station.shift ? 'Now' : undefined, press: () => (app.toasts.add(`${name} works ${one}`), setBack('shift'), setPart(null)) })) }]}
        />
      </aside>
    );
  }
  const groups: SettingGroup[] = [
    {
      id: 'station',
      heading: 'Workshop',
      lines: [
        { id: 'line', label: 'Line', icon: 'list', value: String(station.line) },
        { id: 'shift', label: 'Shift', icon: 'calendar', value: String(station.shift), opens: true, press: () => setPart('shift') },
        { id: 'kept', label: 'Kept running', icon: 'play', on: kept, press: () => (setKept(!kept), app.toasts.add(`${name} ${kept ? 'paused' : 'running'}`)) },
      ],
    },
    {
      id: 'rows',
      heading: 'Its runs',
      lines: [
        { id: 'by', label: 'Rows written by', icon: 'gear', choices: WRITERS, chosen: writer, choose: (one) => (setWriter(one), app.toasts.add(`${name}'s rows written by ${WRITERS.find((each) => each.value === one)!.label.toLowerCase()}`)) },
        { id: 'csv', label: 'Export as CSV', icon: 'copy', disabled: 'There is no run to export yet.', press: () => undefined },
        { id: 'history', label: 'Every run', icon: 'page', value: '214', opens: true, press: () => app.toasts.add(`Every run of ${name}`), said: 'Kept for 30 days, then let go.' },
      ],
    },
    { id: 'end', lines: [{ id: 'remove', label: `Remove ${name}`, icon: 'minus', tone: 'error', press: () => app.toasts.add(`${name} removed`) }] },
  ];
  return (
    <aside class="demo-workshops-side" aria-label={`${name}: Settings`}>
      <header class="demo-workshops-side-head">
        <strong>{name}</strong>
        <IconButton label="Close the settings" icon="minus" onPress={onClose} />
      </header>
      <SettingsLines label={`${name}'s settings`} groups={groups} at={back} app={app} />
    </aside>
  );
}

function Workshops({ app }: { app: MoonGlass }) {
  const rows = useMemo(source, []);
  const [open, setOpen] = useState<Row | null>(null);
  return (
    <PageHead look="compact" label="Workshops" title="Workshops" icon={<Glyph name="table" />} said={`${STATIONS.length} workshops`}>
      <div class="demo-workshops">
        <div class="demo-workshops-grid">
          <TableView
            source={rows}
            label="Workshops"
            look="grid"
            toolsPinned="Actions"
            onOpen={(row) => setOpen(row)}
            rowTools={[
              { id: 'run', label: (row) => `Run ${row.name} now`, icon: 'play', run: (row) => app.toasts.add(`${row.name} runs now`) },
              { id: 'pause', label: (row) => `Pause ${row.name}`, icon: 'pause', run: (row) => app.toasts.add(`${row.name} paused`), hidden: (row) => row.kept === 'Paused' },
              { id: 'gear', label: (row) => `Settings of ${row.name}`, icon: 'gear', run: (row) => setOpen(row) },
            ]}
          />
        </div>
        {open && <WorkshopSettings key={String(open.name)} app={app} station={open} onClose={() => setOpen(null)} />}
      </div>
    </PageHead>
  );
}

/** Registers the Workshops. */
export function addWorkshops(app: MoonGlass): void {
  app.views.add({ id: 'workshops', title: 'Workshops', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <Workshops app={app} /> } });
}
