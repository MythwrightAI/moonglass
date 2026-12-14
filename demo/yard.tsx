// The demo's Yard settings (from the palette): a settings page as Mythwright's System draws its sections, with the
// app's own marks before their names (gap 196), words beside a section's title (gap 197) and a panel's (gap 272), and a
// section of several panels (gap 198).

import type { MoonGlass } from '../src/core/app.ts';
import { addSettingsPage, Panel } from '../src/preact/index.ts';

/** A gate's mark, drawn by the app on the kit's 24-unit square: an arch over a road. */
const GATE = 'M4 20V9a8 8 0 0 1 16 0v11M4 20h16M9 20v-6h6v6';

/** A bay's mark, the app's own drawing. */
const bay = () => (
  <svg class="mg-icon demo-bay-mark" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
    <rect x="3" y="6" width="18" height="12" />
    <path d="M9 6v12M15 6v12" />
  </svg>
);

export function addYard(app: MoonGlass): void {
  app.dialogs.add({ id: 'yard', title: 'Yard settings', key: 'ctrl+alt+y', size: 'large' });
  app.dialogs.addSection('yard', {
    id: 'gates',
    title: 'Gates',
    group: 'The yard',
    mark: GATE,
    said: 'what lorries come in by, and when each is opened',
    action: { label: 'Add a gate', run: () => app.toasts.add('A gate to add') },
    body: () => (
      <>
        <p>North gate, open from six; south gate, for deliveries only.</p>
        <Panel title="Signs" said="kept with the yard, and shown at each gate">
          <p class="demo-yard-words">Mind the forklifts.</p>
        </Panel>
      </>
    ),
  });
  app.dialogs.addSection('yard', { id: 'bays', title: 'Bays', group: 'The yard', mark: bay, body: () => <p>Six bays, two kept for the paint shop.</p> });
  app.dialogs.addSection('yard', {
    id: 'yard',
    title: 'Yard',
    group: 'Keeping',
    glyph: 'gear',
    body: () => null,
    panels: [
      { id: 'yard', title: 'Yard', body: () => <p>The yard behind the body line, 120 by 80 metres.</p> },
      { id: 'hours', title: 'Hours', said: 'when the gates open and close', body: () => <p>Six to ten, every day but Sunday.</p> },
      { id: 'close', title: 'Close this yard', body: () => <p>Only the yard goes; what is kept in it is moved to another.</p> },
    ],
  });
  addSettingsPage(app, { dialog: 'yard', id: 'yard-settings', path: '/yard', title: 'Yard settings', glyph: 'gear', look: 'page' });
  app.commands.add({ id: 'view.open.yard-settings', name: 'Open view: Yard settings', paletteOnly: true, run: () => app.openView('yard-settings') });
}
