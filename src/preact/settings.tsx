// A settings page (decision 0060): a registered dialog's sections (`app.dialogs.addSection`) laid out as a whole page,
// beside the dialog that shows the same sections over the page. The sections are listed down its left (↑ ↓, Home and
// End move along them, the chosen one's mark gliding); the chosen one is drawn beside them, its own heading over it.
// Each section has an address under the page's (`/settings/keys`), a step of the tab's walk, so a section can be
// linked to and Back goes along them. The rules are the core's (`sectionChosen`, `sectionAddress`, `sectionStep`).
//
//   addSettingsPage(app, { dialog: 'help', path: '/settings' });   // a view and its routes; opened as any view is

import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import { sectionAddress, sectionChosen, sectionStep } from '../core/dialog.ts';
import { Glide } from './glide.tsx';
import { placeLink, usePlace } from './places.tsx';
import { useHeard } from './workbench.tsx';

export interface SettingsPageOptions {
  /** The dialog whose sections it shows. */
  dialog: string;
  /** The view's id (`settings` unless given), its address (`/settings`), its name (the dialog's), group and glyph. */
  id?: string;
  path?: string;
  title?: string;
  home?: string;
  glyph?: string;
}

/** Registers a settings page: its view and the routes of the page and each section; the function handed back takes them away. */
export function addSettingsPage(app: MoonGlass, options: SettingsPageOptions): () => void {
  const { dialog, id = 'settings', path = '/settings', home = 'main', glyph = 'settings' } = options;
  const title = () => options.title ?? app.dialogs.get(dialog)?.title ?? 'Settings';
  const away = [
    app.views.add({ id, title: title(), glyph, home, body: { kind: 'custom', component: () => <SettingsPage app={app} dialog={dialog} path={path} view={id} /> } }),
    app.places.routes.add({ id, path, title, view: id }),
    app.places.routes.add({
      id: `${id}.section`,
      path: `${path.replace(/\/$/, '')}/:section`,
      title: (place) => app.dialogs.sectionsOf(dialog).find((one) => one.id === place.params.section)?.title ?? title(),
      view: id,
    }),
  ];
  return () => away.forEach((one) => one());
}

export function SettingsPage({ app, dialog, path, view }: { app: MoonGlass; dialog: string; path: string; view: string }) {
  useHeard((heard) => app.dialogs.listen(heard));
  const place = usePlace();
  const sections = app.dialogs.sectionsOf(dialog);
  const chosen = sectionChosen(sections, place?.params.section);
  const title = app.dialogs.get(dialog)?.title ?? 'Settings';
  const onListKey = (event: KeyboardEvent) => {
    const at = sections.findIndex((one) => one.id === chosen?.id);
    const to = sectionStep(sections.length, at, event.key);
    if (to === null || to === at) return;
    event.preventDefault();
    const next = sections[to]!;
    app.places.go(sectionAddress(path, sections, next.id), 'here', view);
    const list = event.currentTarget as HTMLElement;
    requestAnimationFrame(() => list.querySelector<HTMLElement>(`[data-section="${CSS.escape(next.id)}"]`)?.focus());
  };
  if (!chosen) return <p class="mg-settings-none">{title} has no sections yet.</p>;
  return (
    <div class="mg-settings-page">
      <nav class="mg-dialog-sections mg-settings-list" role="tablist" aria-orientation="vertical" aria-label={title} onKeyDown={onListKey}>
        <Glide chosen='[aria-selected="true"]' class="mg-section-mark" />
        {sections.map((one) => (
          <a
            key={one.id}
            role="tab"
            class="mg-dialog-section"
            data-section={one.id}
            id={`mg-settings-tab-${one.id}`}
            aria-selected={one.id === chosen.id}
            aria-controls="mg-settings-panel"
            tabIndex={one.id === chosen.id ? 0 : -1}
            {...placeLink(app, sectionAddress(path, sections, one.id))}
          >
            {one.title}
          </a>
        ))}
      </nav>
      <section id="mg-settings-panel" class="mg-settings-body" role="tabpanel" aria-labelledby={`mg-settings-tab-${chosen.id}`}>
        <h2 class="mg-settings-title">{chosen.title}</h2>
        {chosen.body() as ComponentChildren}
      </section>
    </div>
  );
}
