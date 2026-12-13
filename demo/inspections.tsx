// The demo's Inspections (Alt+Shift+I), a table laid out as Mythwright's client lays out a table's page (decision 0075):
// a compact head (where it is above it, its count beside its title, when it was edited, Follow, its link, its pin and
// a gear), and its views as icons with the New row as the primary button.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { IconButton, PageHead, TableViews } from '../src/preact/index.ts';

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
];

function Inspections({ app, source }: { app: MoonGlass; source: TableSource }) {
  const [count, setCount] = useState(source.count());
  const [following, setFollowing] = useState(false);
  const [pinned, setPinned] = useState(false);
  useEffect(() => source.listen?.(() => setCount(source.count())), [source]);
  useEffect(() => app.menus.add({ id: 'demo.inspections', title: 'More for this page', items: () => [{ id: 'export', label: 'Export as CSV', run: () => app.toasts.add('Exported 5 inspections') }, { id: 'history', label: 'History', run: () => app.toasts.add('Edited by Ana Lima at 3:01 PM') }] }), []);
  const where = useMemo(() => [{ title: 'Line', link: { href: '#line', onClick: (event: MouseEvent) => (event.preventDefault(), app.toasts.add('The line')) } }, { title: 'Inspections' }], []);
  return (
    <PageHead
      look="compact"
      label="Inspections"
      where={where}
      title="Inspections"
      said={count === 1 ? '1 inspection' : `${count} inspections`}
      quiet="Edited 3:01 PM"
      actions={
        <>
          <IconButton label={following ? 'Stop following' : 'Follow'} icon="bell" words={following ? 'Following' : 'Follow'} pressed={following} onPress={() => setFollowing(!following)} />
          <IconButton label="Copy link" icon="link" onPress={() => app.toasts.add('Link copied')} />
          <IconButton label={pinned ? 'Unpin' : 'Pin'} icon="pin" pressed={pinned} onPress={() => setPinned(!pinned)} />
          <IconButton label="More for this page" icon="gear" menu="demo.inspections" />
        </>
      }
    >
      <TableViews app={app} source={source} label="Inspections" views={VIEWS} bar="icons" today="2026-12-13" newLabel="New" onNew={() => app.toasts.add('A new inspection')} onOpen={(row) => app.toasts.add(`${row.title}`)} />
    </PageHead>
  );
}

/** Registers the Inspections page. */
export function addInspections(app: MoonGlass): void {
  const source = inspections();
  app.views.add({ id: 'inspections', title: 'Inspections', glyph: 'orders', home: 'main', body: { kind: 'custom', component: () => <Inspections app={app} source={source} /> } });
}
