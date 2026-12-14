// The demo's Sketches (from the palette): a table's gallery of pictures as Mythwright draws its mockups (gap 139), under
// the table's views: each card a page drawn at 1280 by 800 and shown at a quarter of that, 322 by 202, its edge dashed
// where it is a variant, over a line of its title, "variant" and how far it has got; 4 px under the tools and 20 from the
// sides, 14 apart. A press on a picture opens it, as do Enter and a double press.

import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { Badge, PageHead, TableViews } from '../src/preact/index.ts';

const SKETCHES = [
  { title: 'Order page', heading: 'Three trims', variant: false, stage: 'draft' },
  { title: 'Order page, bold', heading: 'Three trims, bold', variant: true, stage: 'draft' },
  { title: 'Dealer map', heading: 'Find a dealer', variant: false, stage: 'chosen' },
];

function sketches(): TableSource {
  const rows = SKETCHES.map((one) => ({ ...one }));
  return {
    fields: [
      { id: 'title', name: 'Title', width: 200 },
      { id: 'stage', name: 'Stage', width: 120 },
    ],
    count: () => rows.length,
    read: (from, to) => rows.slice(from, to),
    listen: () => () => {},
  };
}

const VIEWS: View[] = [{ id: 'sketches', name: 'Sketches', shared: true, layout: 'gallery', title: 'title' }];

/** A page as its own makers would draw it, at 1280 by 800 and shown at a quarter. */
function Picture({ row }: { row: Row }) {
  return (
    <div class="demo-sketch-page" aria-hidden="true">
      <h1>{String(row.heading)}</h1>
      <div class="demo-sketch-blocks">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function addSketches(app: MoonGlass): void {
  const source = sketches();
  app.commands.add({ id: 'view.open.sketches', name: 'Open view: Sketches', paletteOnly: true, run: () => app.openView('sketches') });
  app.views.add({
    id: 'sketches',
    title: 'Sketches',
    glyph: 'gallery',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-sketches">
          <PageHead look="compact" label="Sketches" title="Sketches" said={`${SKETCHES.length} sketches`}>
            <TableViews
              app={app}
              source={source}
              label="Sketches"
              views={VIEWS}
              bar="icons"
              layoutLook={{
                choices: false,
                card: {
                  width: 322,
                  fixed: true,
                  coverHeight: 202,
                  room: 20,
                  roomTop: 4,
                  gap: 14,
                  cover: (row) => ({ body: <Picture row={row} />, edge: row.variant ? 'dashed' : undefined }),
                  line: (row) => (
                    <>
                      <span class="demo-sketch-title">{String(row.title)}</span>
                      {Boolean(row.variant) && <span class="demo-sketch-faint">variant</span>}
                      <span class="demo-sketch-grow" />
                      <Badge tone={row.stage === 'chosen' ? 'good' : 'neutral'}>{String(row.stage)}</Badge>
                    </>
                  ),
                },
              }}
              onOpen={(row) => app.toasts.add(`${row.title}: opened`)}
            />
          </PageHead>
        </div>
      ),
    },
  });
}
