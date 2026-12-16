// Grids of cells in colours (moonglass-165): the cars built in each hour of a week, each day of a year, and what each block of
// the line's memory holds, with a legend for what the colours of the last stand for.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { CellPlace } from '../src/core/cellgrid.ts';
import { CellGrid, Legend } from '../src/preact/index.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, hour) => `${hour}:00`);
/** The same figures on every visit: a number from 0 to 1 for a place. */
const some = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const CARS = DAYS.map((_, day) => HOURS.map((__, hour) => (day > 4 || hour < 6 || hour > 21 ? 0 : Math.round((hour === 13 ? 8 : 30) + 18 * some(day * 24 + hour)))));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A year of weeks from the Monday its first day is in, each column headed by the month that begins in it. */
const FIRST = Date.UTC(2025, 11, 29);
const WEEKS = Array.from({ length: 53 }, (_, week) => {
  const begins = Array.from({ length: 7 }, (__, day) => new Date(FIRST + (week * 7 + day) * 86_400_000)).find((one) => one.getUTCDate() === 1 && one.getUTCFullYear() === 2026);
  return begins ? MONTHS[begins.getUTCMonth()]! : '';
});

const HELD = [
  { name: 'Frames', tone: 1 },
  { name: 'Paint', tone: 4 },
  { name: 'Kept for later', tone: 3 },
];
const blockOf = (n: number) => (some(Math.floor(n / 7)) < 0.3 ? null : HELD[Math.floor(some(Math.floor(n / 19) + 900) * 3)]!);

function Busy() {
  const [chosen, setChosen] = useState<CellPlace | null>(null);
  return (
    <div class="demo-changes demo-busy">
      <h2 class="demo-run-head">Cars built, by day and hour</h2>
      <CellGrid label="Cars built by day and hour" rows={DAYS} columns={HOURS} cell={(row, column) => ({ value: CARS[row]![column]!, says: CARS[row]![column] ? `${CARS[row]![column]} cars` : 'closed' })} scale={(value) => `${value} cars`} chosen={chosen} onChoose={setChosen} />
      <p class="demo-run-chosen">{chosen ? `${DAYS[chosen.row]} at ${HOURS[chosen.column]}: ${CARS[chosen.row]![chosen.column]} cars` : 'Press an hour to see it here.'}</p>
      <h2 class="demo-run-head">A year of days</h2>
      <CellGrid
        label="Cars built each day of 2026"
        rows={['Mon', '', 'Wed', '', 'Fri', '', '']}
        columns={WEEKS}
        tone={4}
        size={[8, 14]}
        cell={(day, week) => {
          const on = new Date(FIRST + (week * 7 + day) * 86_400_000);
          if (on.getUTCFullYear() !== 2026) return null;
          const built = day > 4 ? 0 : Math.round(400 * some(week * 7 + day));
          return { value: built, says: `${on.getUTCDate()} ${MONTHS[on.getUTCMonth()]}: ${built} cars` };
        }}
      />
      <h2 class="demo-run-head">What the line's memory holds</h2>
      <CellGrid label="The line's memory, a cell a block" rows={24} columns={96} size={[5, 9]} cell={(row, column) => { const one = blockOf(row * 96 + column); return { tone: one?.tone, says: `Block ${row * 96 + column}: ${one?.name ?? 'free'}` }; }} />
      <Legend label="What a block holds" items={HELD} />
    </div>
  );
}

export function addBusy(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.busy', name: 'Open view: Busy hours', paletteOnly: true, run: () => app.openView('busy') });
  app.views.add({ id: 'busy', title: 'Busy hours', glyph: 'grid', home: 'main', body: { kind: 'custom', component: Busy } });
}
