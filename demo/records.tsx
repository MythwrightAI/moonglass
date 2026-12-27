// The demo's Records (from the palette): a row's properties as Mythwright's details list (gap 118). The Parts in a grid,
// an Open button in each row's first cell as the row is pointed at; the row opened beside it, its fields a 96 px column
// of labels beside values said as words, a box only while one is written in, and its stamps lines of the same list.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { TableSource } from '../src/core/windowed.ts';
import type { InspectField, InspectPart } from '../src/preact/index.ts';
import { Inspector, TableView } from '../src/preact/index.ts';

interface Part {
  name: string;
  station: string;
  count: number;
  state: string;
  tags?: string[];
  inspected?: boolean;
  review?: string;
  notes: string;
  made: string;
  by: string;
  edited: string;
  editedBy: string;
}

const FIRST: Part[] = [
  { name: 'Door seal', station: 'Trim', count: 240, state: 'In stock', notes: 'Rubber, both doors', made: '2 December 2026', by: 'Rowan', edited: '12 December 2026', editedBy: 'Imani' },
  { name: 'Wiper arm', station: 'Glass', count: 18, state: 'Low', notes: '', made: '3 December 2026', by: 'Imani', edited: '13 December 2026', editedBy: 'Imani' },
  { name: 'Seat frame', station: 'Trim', count: 0, state: 'Ordered', notes: 'Six weeks out', made: '4 December 2026', by: 'Sol', edited: '14 December 2026', editedBy: 'Rowan' },
];
const STATES = ['In stock', 'Low', 'Ordered'];

function Records({ app }: { app: MoonGlass }) {
  const [parts, setParts] = useState(FIRST);
  const [open, setOpen] = useState<number | null>(null);
  const source: TableSource = useMemo(
    () => ({
      fields: [
        { id: 'name', name: 'Part', width: 180 },
        { id: 'station', name: 'Station', width: 120 },
        { id: 'count', name: 'Count', width: 100, kind: 'number' },
        { id: 'state', name: 'State', width: 120 },
      ],
      count: () => parts.length,
      read: (from, to) => parts.slice(from, to).map(({ name, station, count, state }) => ({ name, station, count, state })),
    }),
    [parts],
  );
  const shown = open === null ? null : parts[open];
  const write = (id: string, value: string | string[] | boolean): string | null => {
    if (open === null) return null;
    if (Array.isArray(value) && value.length > 3) return 'Choose up to three tags.';
    if (id === 'inspected' && value && shown?.state === 'Low' && !shown.tags?.length) return 'Tag low stock before inspecting it.';
    if (id === 'review' && typeof value === 'string' && value > '2026-12-31T23:59:59Z') return 'Choose a day in 2026 or earlier.';
    if (typeof value === 'string' && id === 'count' && !/^\d+$/.test(value.trim())) return 'A count is a whole number, as 12.';
    if (typeof value === 'string' && id === 'name' && !value.trim()) return 'A part needs a name.';
    setParts(parts.map((one, at) => (at === open ? { ...one, [id]: id === 'count' ? Number(value) : value, edited: '14 December 2026', editedBy: 'You' } : one)));
    app.toasts.add(`${parts[open]!.name}: ${id} written`);
    return null;
  };
  const fields: InspectPart['fields'] = shown
    ? [
        { id: 'name', label: 'Part', value: shown.name },
        { id: 'station', label: 'Station', value: shown.station },
        { id: 'count', label: 'Count', value: String(shown.count) },
        { id: 'state', label: 'State', value: shown.state, kind: 'choice', options: STATES.map((value) => ({ value })) },
        { id: 'notes', label: 'Notes', value: shown.notes },
        { id: 'tags', label: 'Tags', kind: 'tags', value: shown.tags ?? [], offers: ['Front', 'Rear'], onChange: tags => write('tags', tags) },
        { id: 'inspected', label: 'Inspected', kind: 'switch', value: shown.inspected ?? false, onChange: on => write('inspected', on) },
        { id: 'review', label: 'Review', kind: 'date', dayAs: 'words', value: shown.review ?? '2026-12-10T09:30:00Z', required: open === 1,
          unavailable: day => open === 1 && day === '2026-12-14' ? 'The workshop is closed that day.' : null },
      ]
    : [];
  const stamps: InspectField[] = shown
    ? [
        { id: 'made', label: 'Created', value: shown.made, fixed: true },
        { id: 'by', label: 'Created by', value: shown.by, fixed: true },
        { id: 'edited', label: 'Last edited', value: shown.edited, fixed: true },
        { id: 'editedBy', label: 'Last edited by', value: shown.editedBy, fixed: true },
      ]
    : [];
  return (
    <div class="demo-records">
      <div class="demo-records-table">
        <TableView source={source} label="Parts" look="grid" openButton="Open" onOpen={(_, index) => setOpen(index)} />
      </div>
      <aside class="demo-records-side" aria-label="The part opened">
        {shown ? (
          <>
            <h2 class="demo-records-title">{shown.name}</h2>
            <Inspector thing={`part-${open}`} today="2026-12-14" look="details" parts={[{ title: 'Fields', fields }, { title: 'Stamps', fields: stamps }]} onChange={write} />
          </>
        ) : (
          <p class="demo-records-none">Open a part to see its details.</p>
        )}
      </aside>
    </div>
  );
}

/** Registers the Records, opened from the palette. */
export function addRecords(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.records', name: 'Open view: Records', paletteOnly: true, run: () => app.openView('records') });
  app.views.add({ id: 'records', title: 'Records', glyph: 'table', home: 'main', body: { kind: 'custom', component: () => <Records app={app} /> } });
}
