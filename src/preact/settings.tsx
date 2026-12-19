// A settings page (decision 0060): a registered dialog's sections (`app.dialogs.addSection`) laid out as a whole page,
// beside the dialog that shows the same sections over the page. The sections are listed down its left (↑ ↓, Home and
// End move along them, the chosen one's mark gliding); the chosen one is drawn beside them, its own heading over it.
// Each section has an address under the page's (`/settings/keys`), a step of the tab's walk, so a section can be
// linked to and Back goes along them. The rules are the core's (`sectionChosen`, `sectionAddress`, `sectionStep`).
// Sections may be listed under headings with their glyphs, and say a main action drawn at the right of their title
// (gap 57; `sectionGroups`).
//
//   addSettingsPage(app, { dialog: 'help', path: '/settings' });   // a view and its routes; opened as any view is

import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import { sectionAddress, sectionChosen, sectionGroups, sectionsListed, sectionStep } from '../core/dialog.ts';
import { Glyph } from './glyphs.tsx';
import type { DialogSection } from '../core/dialog.ts';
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
  /**
   * `page` (decision 0127, gap 155): as Mythwright's System page, its title over the list and the chosen section, the
   * list 200 px wide with lines 28.8 px tall, each section boxed under a head of its title at 15 px. The usual is the
   * dialog's look laid out as a page.
   */
  look?: 'dialog' | 'page';
}

/** Registers a settings page: its view and the routes of the page and each section; the function handed back takes them away. */
export function addSettingsPage(app: MoonGlass, options: SettingsPageOptions): () => void {
  const { dialog, id = 'settings', path = '/settings', home = 'main', glyph = 'settings' } = options;
  const title = () => options.title ?? app.dialogs.get(dialog)?.title ?? 'Settings';
  const away = [
    app.views.add({ id, title: title(), glyph, home, body: { kind: 'custom', component: () => <SettingsPage app={app} dialog={dialog} path={path} view={id} look={options.look} title={options.title} /> } }),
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

/** The app's settings as a whole page: sections down the left, each with an address. */
export function SettingsPage({ app, dialog, path, view, look = 'dialog', title: titled }: { app: MoonGlass; dialog: string; path: string; view: string; look?: 'dialog' | 'page'; title?: string }) {
  const paged = look === 'page';
  useHeard((heard) => app.dialogs.listen(heard));
  const place = usePlace();
  const sections = sectionsListed(app.dialogs.sectionsOf(dialog));
  const chosen = sectionChosen(sections, place?.params.section);
  const title = titled ?? app.dialogs.get(dialog)?.title ?? 'Settings';
  const onListKey = (event: KeyboardEvent) => {
    const at = sections.findIndex((one) => one.id === chosen?.id);
    const to = sectionStep(sections.length, at, event.key);
    if (to === null || to === at) return;
    event.preventDefault();
    const next = sections[to]!;
    app.places.go(sectionAddress(path, sections, next.id), 'here', view);
    const list = event.currentTarget as HTMLElement;
    focusLater(() => list.querySelector<HTMLElement>(`[data-section="${CSS.escape(next.id)}"]`));
  };
  if (!chosen) return <p class="mg-settings-none">{title} has no sections yet.</p>;
  const acted = (one: DialogSection['action']) =>
    one && (
      <button type="button" class="mg-button mg-settings-action" onClick={one.run}>
        {one.glyph && <Glyph name={one.glyph} />}
        {one.label}
      </button>
    );
  const action = acted(chosen.action);
  const said = (words?: string) => words && <span class="mg-settings-said">{words}</span>;
  const list = (
      <nav class="mg-dialog-sections mg-settings-list" role="tablist" aria-orientation="vertical" aria-label={title} onKeyDown={onListKey}>
        <Glide chosen='[aria-selected="true"]' class="mg-section-mark" focus />
        {sectionGroups(sections).flatMap(({ group, sections: under }, at) => [
          // A group's heading stands among the sections, not round them: the mark glides among the list's own children.
          group ? (
            <span key={`group-${at}`} class="mg-settings-heading" data-first={at === 0 || undefined} aria-hidden="true">
              {group}
            </span>
          ) : null,
          ...under.map((one) => (
            <a
              key={one.id}
              role="tab"
              class="mg-dialog-section"
              data-section={one.id}
              data-group={group ?? undefined}
              id={`mg-settings-tab-${one.id}`}
              aria-selected={one.id === chosen.id}
              aria-controls="mg-settings-panel"
              tabIndex={one.id === chosen.id ? 0 : -1}
              {...placeLink(app, sectionAddress(path, sections, one.id))}
            >
              {(one.mark || one.glyph) && (
                <span class="mg-settings-glyph" aria-hidden="true">
                  {typeof one.mark === 'function' ? (one.mark() as ComponentChildren) : <Glyph name={one.glyph ?? ''} path={one.mark} />}
                </span>
              )}
              {one.title}
            </a>
          )),
        ])}
      </nav>
  );
  if (paged)
    // Mythwright's System: the page's title over a list and the chosen section, boxed under a head of its title.
    return (
      <div class="mg-settings-page" data-look="page">
        <header class="mg-settings-pagehead">
          <h1 class="mg-settings-pagetitle">{title}</h1>
        </header>
        <div class="mg-settings-split">
          {list}
          <section id="mg-settings-panel" class="mg-settings-body" role="tabpanel" aria-labelledby={`mg-settings-tab-${chosen.id}`}>
            {(chosen.panels ?? [{ id: chosen.id, title: chosen.title, said: chosen.said, action: chosen.action, body: chosen.body }]).map((one) => (
              <div key={one.id} class="mg-boxed mg-settings-box" data-panel={one.id} data-said={one.said ? '' : undefined}>
                <header class="mg-boxed-head mg-settings-head">
                  <h2 class="mg-boxed-title mg-settings-title">{one.title}</h2>
                  {said(one.said)}
                  {acted(one.action)}
                </header>
                <div class="mg-settings-boxed">{one.body() as ComponentChildren}</div>
              </div>
            ))}
          </section>
        </div>
      </div>
    );
  return (
    <div class="mg-settings-page">
      {list}
      <section id="mg-settings-panel" class="mg-settings-body" role="tabpanel" aria-labelledby={`mg-settings-tab-${chosen.id}`}>
        <div class="mg-settings-head">
          <h2 class="mg-settings-title">{chosen.title}</h2>
          {said(chosen.said)}
          {action}
        </div>
        {chosen.body() as ComponentChildren}
      </section>
    </div>
  );
}
