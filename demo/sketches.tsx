// The demo's Sketches (from the palette): a table's gallery of pictures as Mythwright draws its mockups (gap 139), under
// the table's views: each card a page drawn at 1280 by 800 and shown at a quarter of that, 322 by 202, its edge dashed
// where it is a variant, over a line of its title, "variant" and how far it has got; 4 px under the tools and 20 from the
// sides, 14 apart. A press on a picture opens it, as do Enter and a double press. Its Mockups (from the palette): the same
// grouped by the page each is of, a rule between one group and the next as Mythwright's mockups have (gap 235); the groups
// are the app's (`card.bandOf`, moonglass-105), so no "Grouped by" stands among the view's chips.

import { TableViews } from './pageviews.tsx';
import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Row, TableSource } from '../src/core/windowed.ts';
import { Badge, PageHead } from '../src/preact/index.ts';

const SKETCHES = [
  { title: 'Order page', heading: 'Three trims', variant: false, stage: 'draft', of: 'Order page' },
  { title: 'Order page, bold', heading: 'Three trims, bold', variant: true, stage: 'draft', of: 'Order page' },
  { title: 'Dealer map', heading: 'Find a dealer', variant: false, stage: 'chosen', of: 'Dealer map' },
];

function sketches(): TableSource {
  const rows = SKETCHES.map((one) => ({ ...one }));
  return {
    fields: [
      { id: 'title', name: 'Title', width: 200 },
      { id: 'stage', name: 'Stage', width: 120 },
      { id: 'of', name: 'Of', width: 120 },
    ],
    count: () => rows.length,
    read: (from, to) => rows.slice(from, to),
    listen: () => () => {},
  };
}

const VIEWS: View[] = [{ id: 'sketches', name: 'Sketches', shared: true, layout: 'gallery', title: 'title' }];
const GROUPED: View[] = [{ id: 'mockups', name: 'Mockups', shared: true, layout: 'gallery', title: 'title' }];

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

function Gallery({ app, source, title, views, ruled }: { app: MoonGlass; source: TableSource; title: string; views: View[]; ruled?: boolean }) {
  return (
    <div class="demo-sketches">
      <PageHead look="compact" label={title} title={title} said={`${SKETCHES.length} sketches`}>
        <TableViews
          app={app}
          source={source}
          label={title}
          views={views}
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
              ...(ruled ? { bands: 'rules' as const, bandOf: (row: Row) => String(row.of) } : {}),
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
  );
}

export function addSketches(app: MoonGlass): void {
  const source = sketches();
  const grouped = sketches();
  app.commands.add({ id: 'view.open.sketches', name: 'Open view: Sketches', paletteOnly: true, run: () => app.openView('sketches') });
  app.views.add({ id: 'sketches', title: 'Sketches', glyph: 'gallery', home: 'main', body: { kind: 'custom', component: () => <Gallery app={app} source={source} title="Sketches" views={VIEWS} /> } });
  app.commands.add({ id: 'view.open.mockups', name: 'Open view: Mockups', paletteOnly: true, run: () => app.openView('mockups') });
  app.views.add({ id: 'mockups', title: 'Mockups', glyph: 'gallery', home: 'main', body: { kind: 'custom', component: () => <Gallery app={app} source={grouped} title="Mockups" views={GROUPED} ruled /> } });
}
