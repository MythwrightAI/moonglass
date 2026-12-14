// The demo's Icons (from the palette): a page's icon over its title and the picker it opens (gap 112), as Mythwright's
// client draws them. The Handbook has a calendar in blue, a press on it opening the picker with Emoji and Icons, the
// tints on Icons and Remove; the Notes page has none, and Add icon shows as its head is pointed at; a table's column
// takes its icon from the picker alone, Remove in its foot. The icons are the kit's glyphs, found by a few words each.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { GLYPH_NAMES, IconFace, IconPicker, ownEmoji, PageIconHead } from '../src/preact/index.ts';

const WORDS: Record<string, string> = {
  calendar: 'date,day,schedule',
  board: 'kanban,columns,cards',
  table: 'grid,rows,sheet',
  page: 'document,file,note',
  bell: 'notice,alarm',
  gear: 'settings,cog',
  pin: 'keep,fixed',
  link: 'chain,address',
  search: 'find,look',
  gallery: 'pictures,images',
};
const ICONS = GLYPH_NAMES.map((name) => ({ name, words: WORDS[name] }));
const WRENCH = ownEmoji('torque', `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" fill="#f2b84b"/><path d="M4 12l6-6M9 4h3v3" stroke="#05070e" stroke-width="2" fill="none"/></svg>')}`, ['wrench', 'bolt']);
const OWN = [WRENCH];

function Icons({ app }: { app: MoonGlass }) {
  const [handbook, setHandbook] = useState<string | null>('calendar:blue');
  const [notes, setNotes] = useState<string | null>(null);
  const [column, setColumn] = useState<string | null>('table');
  const [picking, setPicking] = useState(false);
  const [opener, setOpener] = useState<HTMLButtonElement | null>(null);
  const said = (what: string, icon: string | null) => app.toasts.add(icon ? `${what}: ${icon}` : `${what}: removed`);
  return (
    <div class="demo-icons">
      <article class="demo-icons-page" data-page="handbook">
        <PageIconHead icon={handbook} called="Handbook" icons={ICONS} own={OWN} onChoose={(icon) => (setHandbook(icon), said('Handbook', icon))} />
        <h1 class="demo-icons-title">Handbook</h1>
        <p>How the line is run, shift by shift: who checks the paint, who signs the torque log, and what happens when a part runs short.</p>
      </article>
      <article class="demo-icons-page" data-page="notes">
        <PageIconHead icon={notes} called="Notes" icons={ICONS} own={OWN} onChoose={(icon) => (setNotes(icon), said('Notes', icon))} />
        <h1 class="demo-icons-title">Notes</h1>
        <p>A page with no icon of its own: Add icon shows over its title as the head is pointed at.</p>
      </article>
      <div class="demo-icons-column">
        <span>Orders’ Station column</span>
        <button ref={setOpener} type="button" class="mg-control mg-button demo-icons-colbutton" aria-expanded={picking} onClick={() => setPicking(!picking)}>
          <IconFace icon={column} size={16} /> Column icon
        </button>
        <IconPicker
          open={picking}
          anchor={() => opener}
          called="Station"
          icons={ICONS}
          chosen={column}
          removeSays="Remove the choice: the column is drawn as its table says"
          onChoose={(icon) => (setPicking(false), setColumn(icon), opener?.focus(), said('Station', icon))}
          onClose={() => (setPicking(false), opener?.focus())}
        />
      </div>
    </div>
  );
}

/** Registers the Icons, opened from the palette. */
export function addIcons(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.icons', name: 'Open view: Icons', paletteOnly: true, run: () => app.openView('icons') });
  app.views.add({ id: 'icons', title: 'Icons', glyph: 'gallery', home: 'main', body: { kind: 'custom', component: () => <Icons app={app} /> } });
}
