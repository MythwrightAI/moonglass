// The demo's Reading (from the palette): what a card's peek holds as Mythwright draws it. Who is on the work, each a line
// boxed on its own, a name over what they are at 11.5 px (gap 168); and an article opened beside the list, Open in
// browser on the peek's own head line (gap 143), its words read as Mythwright's drawer reads an article (gap 144).

import type { MoonGlass } from '../src/core/app.ts';
import { Avatar, PanelLine, peekLink, Prose } from '../src/preact/index.ts';

const MEMBERS = [
  { id: 'ana', name: 'Ana Moreno', said: 'human · follows it' },
  { id: 'line-worker-1', name: 'line-worker-1', said: 'agent · works it, 3 turns' },
  { id: 'line-reviewer', name: 'line-reviewer', said: 'agent · reviews it' },
];

const ARTICLE = `Rim widths change what an arch must clear, and the coupe's arch was drawn for the narrower rim.

## What the wider rim needs

The arch needs another 4 mm at its lip, which the press can give without a new die.

### On the line

Paint takes the arch as it is; only Body's check changes, by one gauge.

The first cars with the wider rim leave on Monday.`;

function Reading({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-reading">
      <section class="demo-reading-members" data-part="members" aria-label="Members">
        {MEMBERS.map((one) => (
          <PanelLine key={one.id} look="member" badge={<Avatar who={{ id: one.id, name: one.name }} size="small" round />} title={one.name} said={one.said} />
        ))}
      </section>
      <p>
        <a class="demo-reading-link" {...peekLink(app, '/reading/wider-rim')}>
          The wider rim, on the coupe
        </a>
      </p>
    </div>
  );
}

export function addReading(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.reading', name: 'Open view: Reading', paletteOnly: true, run: () => app.openView('reading') });
  app.views.add({ id: 'reading', title: 'Reading', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Reading app={app} /> } });
  app.places.routes.add({ id: 'reading', path: '/reading', title: () => 'Reading', view: 'reading' });
  app.places.routes.add({
    id: 'reading-article',
    path: '/reading/:article',
    title: () => 'The wider rim, on the coupe',
    glyph: 'page',
    make: () => ({ kind: 'custom', component: () => (
        <div class="demo-reading-article">
          <Prose source={ARTICLE} look="article" />
        </div>
      ) }),
    headActs: () => (
      <>
        <button type="button" class="mg-button ghost" onClick={() => app.toasts.add('Opened in a browser')}>
          Open in browser
        </button>
      </>
    ),
    up: () => '/reading',
  });
}
