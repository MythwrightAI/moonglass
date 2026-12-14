// The demo's Line settings (from the palette): switch settings as a settings section's lines draw them (gap 177), in a
// column 388 px wide on the panel's ground: each a label in the words' ink at 12 px with its switch 30 by 18 px at the
// line's end, what it does said under it; one on, one off.

import type { MoonGlass } from '../src/core/app.ts';
import { propertyGrid } from '../src/core/props.ts';
import { PropertyView } from '../src/preact/index.ts';

const kept = { telemetry: true, night: false, code: true, links: false, wall: false, wide: true };
const heard = new Set<() => void>();
const listen = (one: () => void) => (heard.add(one), () => void heard.delete(one));
const set = (which: keyof typeof kept, on: boolean) => {
  kept[which] = on;
  heard.forEach((one) => one());
};

const TELEMETRY = propertyGrid('Telemetry', (grid) => grid.toggle('Telemetry', () => kept.telemetry, (on) => set('telemetry', on)), { listen });
const NIGHT = propertyGrid('Night shift', (grid) => grid.toggle('Night shift', () => kept.night, (on) => set('night', on)), { listen });

/** The switches of a System section (gap 215): each before its words, and one the reader may not turn saying why. */
const CODE = propertyGrid('Code', (grid) => grid.toggle('Run blocks of code on pages', () => kept.code, (on) => set('code', on)), { listen });
const LINKS = propertyGrid('Links', (grid) => grid.toggle('Show a mark before a link that leaves', () => kept.links, (on) => set('links', on)), { listen });
/** A checkbox before its words, as Mythwright's Views (gap 281). */
const VIEWS = propertyGrid('Views', (grid) => grid.toggle('Open tables wide', () => kept.wide, (on) => set('wide', on), undefined, undefined, 'check'), { listen });
const WALL = propertyGrid('Wall', (grid) => grid.toggle('Run code with no wall', () => kept.wall, (on) => set('wall', on), undefined, () => 'Only the owner may turn this.'), { listen });

export function addLineSettings(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.system-switches', name: 'Open view: Section switches', paletteOnly: true, run: () => app.openView('system-switches') });
  app.views.add({
    id: 'system-switches',
    title: 'Section switches',
    glyph: 'gear',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-linesettings demo-system-switches">
          <section class="demo-linesettings-part" data-part="code">
            <PropertyView grid={CODE} look="system" />
          </section>
          <section class="demo-linesettings-part" data-part="links">
            <PropertyView grid={LINKS} look="system" />
          </section>
          <section class="demo-linesettings-part" data-part="wall">
            <PropertyView grid={WALL} look="system" />
          </section>
          <section class="demo-linesettings-part" data-part="views">
            <PropertyView grid={VIEWS} look="system" />
          </section>
        </div>
      ),
    },
  });
  app.commands.add({ id: 'view.open.line-settings', name: 'Open view: Line settings', paletteOnly: true, run: () => app.openView('line-settings') });
  app.views.add({
    id: 'line-settings',
    title: 'Line settings',
    glyph: 'gear',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-linesettings">
          <section class="demo-linesettings-part">
            <PropertyView grid={TELEMETRY} look="setting" />
            <p class="demo-linesettings-said">Who may send the line's telemetry, and how much: its key, where to send, and what each signal may send.</p>
          </section>
          <section class="demo-linesettings-part">
            <PropertyView grid={NIGHT} look="setting" />
            <p class="demo-linesettings-said">The line runs a third shift, its stations kept lit and its parts ordered for it.</p>
          </section>
        </div>
      ),
    },
  });
}
