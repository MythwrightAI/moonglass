// The demo's Small parts (from the palette): small looks of the kit's parts as Mythwright draws them, each in a part of
// its own that its check pictures alone. Tiles on the panel's ground (gap 157).

import type { MoonGlass } from '../src/core/app.ts';
import { StatTile } from '../src/preact/index.ts';

export function addSmallParts(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.small-parts', name: 'Open view: Small parts', paletteOnly: true, run: () => app.openView('small-parts') });
  app.views.add({
    id: 'small-parts',
    title: 'Small parts',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-smallparts">
          <section class="demo-smallparts-part demo-smallparts-tiles" data-part="tiles" aria-label="Tiles">
            <StatTile look="tile" ground="panel" label="Cars built" value="41" unit="today" sentence="Two held at Final check" />
            <StatTile look="tile" ground="panel" label="Paint" value="2.4" unit="min a car" sentence="Station 4 waits on base coat" />
            <StatTile look="tile" ground="panel" label="Parts short" value="0" />
          </section>
        </div>
      ),
    },
  });
}
