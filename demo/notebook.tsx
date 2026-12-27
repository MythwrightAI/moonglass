// The demo's Notebook (from the palette): a table's gallery and month as Mythwright draws them (gaps 175 and 176), its
// cards 96 px tall at least and 220 wide, 20 px from the page's edges and 12 apart, with no Titled by over them; its
// month placed by the moment each note was made (a time field), with no Placed by and no Month, Week and Day.

import { TableViews } from './pageviews.tsx';
import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { TableSource } from '../src/core/windowed.ts';
import { PageHead } from '../src/preact/index.ts';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 15).getTime();

const NOTES = [
  { title: 'Paint check', words: 'The base coat on station 4 reads thin at the edges of the roof panel.', made: at(1, 9) },
  { title: 'Wheel nuts', words: 'Torque held on every car of the night shift.', made: at(3, 14) },
  { title: 'Door gaps', words: 'Flush on the coupe; the van needs the hinge shimmed by half a millimetre.', made: at(3, 16) },
  { title: 'Seat rails', words: 'A new jig for the rails arrives on Monday.', made: at(9, 10) },
  { title: 'Night shift', words: '41 cars built, two held at Final check.', made: at(12, 6) },
];

function notebook(): TableSource {
  const rows = NOTES.map((one) => ({ ...one }));
  return {
    fields: [
      { id: 'title', name: 'Title', width: 200 },
      { id: 'words', name: 'Words', width: 360 },
      { id: 'made', name: 'Made', width: 140, kind: 'time' },
    ],
    count: () => rows.length,
    read: (from, to) => rows.slice(from, to),
    listen: () => () => {},
  };
}

const VIEWS: View[] = [
  { id: 'gallery', name: 'Gallery', shared: true, layout: 'gallery', title: 'title' },
  { id: 'month', name: 'By day made', shared: true, layout: 'calendar', date: 'made', title: 'title' },
];

export function addNotebook(app: MoonGlass): void {
  const source = notebook();
  app.commands.add({ id: 'view.open.notebook', name: 'Open view: Notebook', paletteOnly: true, run: () => app.openView('notebook') });
  app.views.add({
    id: 'notebook',
    title: 'Notebook',
    glyph: 'gallery',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-notebook">
          <PageHead look="compact" label="Notebook" title="Notebook" said={`${NOTES.length} notes`}>
            <TableViews
              app={app}
              source={source}
              label="Notebook"
              views={VIEWS}
              bar="icons"
              today="2026-12-14"
              layoutLook={{ choices: false, spans: false, weeks: 'touched', monthHead: 'end', monthSaid: 'by the day each was made', card: { least: 96, width: 220, room: 20, gap: 12 } }}
              onOpen={(row) => app.toasts.add(`${row.title}: opened`)}
            />
          </PageHead>
        </div>
      ),
    },
  });
}
