// The demo's Help and settings (decision 0023): a dialog registered with the app (F1, the rail's ? button), its sections
// added by name: Settings (the look as a gliding Segmented, light or dark and the look's words), Keyboard shortcuts, a Tour on a slide stage, and About.
// What any editor made on moon glass would have, in a few lines each.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Theme } from '../src/core/tiers.ts';
import { THEMES } from '../src/core/tiers.ts';
import { addSettingsPage, HotkeysPage, LookSettings, Segmented, SlideStage, tooltip, useHeard, VIM_SETTING } from '../src/preact/index.ts';

/** Each look's name as a person reads it. */
export const THEME_NAMES: Record<Theme, string> = { system: 'System', moon: 'Moon', neutral: 'Neutral', calm: 'Calm', 'grid-iron': 'Grid iron', 'rose-pine': 'Rosé pine', 'tokyo-midnight': 'Tokyo midnight' };

const TOUR = [
  { id: 'dock', title: 'The dock', text: 'Every panel is a tab in a group: drag a tab to move it, drag an edge to resize, Alt and a number to open a view.' },
  { id: 'keys', title: 'Keys for everything', text: 'Every command has a key or is in the palette (Ctrl+K). Press ? for the sheet of them all.' },
  { id: 'tiers', title: 'Tiers', text: 'Full draws the glass, reduced draws less, flat draws none. T moves through them, and calm motion makes every change instant.' },
  { id: 'parts', title: 'Made of parts', text: 'Drawers, dialogs, tooltips, a gliding Segmented, a slide stage: registered by name, each with its key.' },
  {
    id: 'long',
    title: 'A long one',
    text: 'A slide taller than its stage scrolls inside it, and the stage says so (data-overflowing), for fades at its edges. '.repeat(14),
  },
];

let inserted = 0;

/** A Tour on a slide stage: each slide kept by its id, with a note of its own; a slide can be put before the first. */
function Tour() {
  const [slides, setSlides] = useState(TOUR);
  const [at, setAt] = useState(0);
  const before = () => {
    inserted += 1;
    setSlides((was) => [{ id: `inserted-${inserted}`, title: `Inserted ${inserted}`, text: 'Put before the others: the slide you were on keeps its note, and stays in view.' }, ...was]);
    setAt((was) => was + 1);
  };
  return (
    <div class="demo-tour">
      <div class="demo-tour-stage">
        <SlideStage at={at} onGo={setAt} label="Tour">
          {slides.map((one, i) => (
            <article key={one.id} class="demo-tour-slide" data-slide-id={one.id}>
              <p class="demo-tour-count">
                {i + 1} of {slides.length}
              </p>
              <h4>{one.title}</h4>
              <p>{one.text}</p>
              <textarea spellcheck={false} class="demo-tour-note" rows={1} aria-label={`A note on ${one.title}`} placeholder="A note of your own" />
            </article>
          ))}
        </SlideStage>
      </div>
      <div class="demo-tour-steps">
        <button type="button" class="mg-button" disabled={at === 0} onClick={() => setAt(at - 1)} {...tooltip(at > 0 ? slides[at - 1]!.title : 'The first', '←')}>
          ‹ Before
        </button>
        <button type="button" class="mg-button quiet demo-tour-insert" onClick={before}>
          A slide before the first
        </button>
        <button type="button" class="mg-button" disabled={at === slides.length - 1} onClick={() => setAt(at + 1)} {...tooltip(at < slides.length - 1 ? slides[at + 1]!.title : 'The last', '→')}>
          After ›
        </button>
      </div>
    </div>
  );
}

interface Look {
  theme: () => string;
  setTheme: (one: Theme) => void;
  /** Hears the look change. */
  listen: (heard: () => void) => () => void;
}

function Settings({ theme, setTheme, listen, app }: Look & { app: MoonGlass }) {
  useHeard(listen, theme);
  useHeard((heard) => app.settingValues.listen(heard));
  return (
    <div class="demo-help-settings">
      <p class="demo-help-label">Look</p>
      <Segmented label="Look" options={THEMES} value={theme() as Theme} onChange={setTheme} names={THEME_NAMES} />
      <LookSettings app={app} />
      <p class="demo-help-label">Writing</p>
      <label class="demo-help-check">
        <input type="checkbox" checked={app.settingValues.get<boolean>(VIM_SETTING) === true} onChange={(event) => app.settingValues.set(VIM_SETTING, event.currentTarget.checked)} /> Vim mode in text fields
      </label>
    </div>
  );
}

/** Registers Help and settings and its sections with the app. */
export function addHelp(app: MoonGlass, look: Look): void {
  app.dialogs.add({ id: 'help', title: 'Help and settings', key: 'f1', size: 'large' });
  app.dialogs.addSection('help', { id: 'settings', title: 'Settings', group: 'You', glyph: 'gear', body: () => <Settings {...look} app={app} /> });
  app.dialogs.addSection('help', { id: 'keys', title: 'Keyboard shortcuts', group: 'You', glyph: 'kind-text', body: () => <HotkeysPage app={app} /> });
  app.dialogs.addSection('help', { id: 'tour', title: 'Tour', group: 'This demo', glyph: 'play', action: { label: 'Start the tour', glyph: 'play', run: () => app.toasts.add('The tour begins') }, body: () => <Tour /> });
  app.dialogs.addSection('help', {
    id: 'about',
    title: 'About',
    group: 'This demo',
    glyph: 'page',
    body: () => (
      <>
        <p>moon glass, the editor kit: this demo is a vehicle factory laid out as an editor is.</p>
        <p>
          A native title is shown by the kit's own tooltip, never the browser's:{' '}
          <button type="button" class="mg-button quiet demo-titled" title="Said by a title attribute, drawn by moon glass">
            point here
          </button>
        </p>
      </>
    ),
  });
  // The same sections as a whole page (decision 0059), opened by Alt+Shift+S, each section at /settings/<id>.
  addSettingsPage(app, { dialog: 'help', path: '/settings', glyph: 'help' });
  // And as Mythwright's System draws its sections (gap 155): the page's title over them, each boxed under its title.
  addSettingsPage(app, { dialog: 'help', id: 'system', path: '/system', title: 'System', glyph: 'gear', look: 'page' });
  app.commands.add({ id: 'view.open.system', name: 'Open view: System', paletteOnly: true, run: () => app.openView('system') });
}
