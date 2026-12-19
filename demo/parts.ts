// The demo's table that edits: the parts each station keeps on its shelf. The table only asks; this little store owns
// the rows and answers each change and each new row, yes or no with a sentence, as an app's data would.

import type { Answer, Cell, Row, TableSource } from '../src/core/windowed.ts';

const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'];

export interface Part {
  name: string;
  station: string;
  qty: number;
  due: string | null;
  checked: boolean;
  supplier: string;
}

const FIRST: Part[] = [
  { name: 'Ladder rail', station: 'Frame', qty: 40, due: '2027-01-12', checked: true, supplier: 'Northgate Metals' },
  { name: 'Gearbox', station: 'Drivetrain', qty: 12, due: '2027-01-20', checked: false, supplier: 'Kestrel Drives' },
  { name: 'Door, left', station: 'Body', qty: 24, due: null, checked: false, supplier: 'Arc & Panel' },
  { name: 'Clear coat', station: 'Paint', qty: 8, due: '2027-02-02', checked: true, supplier: 'Lumen Coatings' },
  { name: 'Rim 18"', station: 'Wheels', qty: 64, due: '2027-01-30', checked: false, supplier: 'Roundhouse Wheels' },
];

/** The parts, and a table over them that edits. */
export function partsTable(): { source: TableSource; parts: () => readonly Part[] } {
  let parts = FIRST.map((one) => ({ ...one }));
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const named = (name: string, except = -1) => parts.some((one, index) => index !== except && one.name.toLowerCase() === name.trim().toLowerCase());

  /** Why a part may not be so, or nothing. */
  const refused = (part: Part, at: number): string | null => {
    if (!part.name.trim()) return 'A part needs a name.';
    if (named(part.name, at)) return `There is a part called ${part.name.trim()} already; give this one another name.`;
    if (!Number.isInteger(part.qty) || part.qty < 0) return 'A quantity is a whole number, none or more.';
    return null;
  };

  const source: TableSource = {
    fields: [
      { id: 'name', name: 'Part', width: 160, editable: true },
      { id: 'station', name: 'Station', width: 110, kind: 'choice', options: STATIONS, editable: true },
      { id: 'qty', name: 'Qty', width: 70, kind: 'number', editable: true },
      { id: 'due', name: 'Due', width: 130, kind: 'date', editable: true },
      { id: 'checked', name: 'Checked', width: 92, kind: 'checkbox', editable: true },
      { id: 'supplier', name: 'Supplier', width: 160 },
    ],
    adding: 'New part',
    count: () => parts.length,
    read: (from, to) => parts.slice(from, to).map((one) => ({ ...one }) as Row),
    listen(hear) {
      heard.add(hear);
      return () => heard.delete(hear);
    },
    change(index, field, value: Cell): Answer {
      const was = parts[index];
      if (!was) return 'That part is gone.';
      const next = { ...was, [field]: field === 'qty' ? (value ?? 0) : value } as Part;
      const why = refused(next, index);
      if (why) return why;
      parts = parts.map((one, at) => (at === index ? next : one));
      tell();
    },
    // Answered a moment later, as data kept elsewhere would be.
    add(row): Promise<Answer> {
      const part: Part = { name: String(row.name ?? ''), station: String(row.station ?? 'Frame'), qty: Number(row.qty ?? 0), due: (row.due as string | null) ?? null, checked: row.checked === true, supplier: 'To be chosen' };
      return Promise.resolve().then(() => {
        const why = refused(part, -1);
        if (why) return why;
        parts = [...parts, part];
        tell();
      });
    },
  };
  return { source, parts: () => parts };
}
