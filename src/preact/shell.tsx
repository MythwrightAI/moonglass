// The frame around the dock, as Mythwright lays out its own: a narrow rail of views on the left, and a bar across the
// top. The rail's buttons open their views (by `view.open.<id>` where the app registered it, or straight into the
// dock), pressed while their view shows; the bar holds a name and whatever the app puts in it.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { fitBar } from './fitbar.ts';
import type { Someone } from '../core/avatar.ts';
import { toneOf } from '../core/tone.ts';
import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import { capsOf, keysOf } from '../core/commands.ts';
import { type Group, groups } from '../core/dock.ts';
import { Avatar } from './avatar.tsx';
import { DesktopChrome } from './desktop.tsx';
import { Glide } from './glide.tsx';
import { Glyph } from './glyphs.tsx';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

export interface RailItem {
  /** The view it opens; or, with `command` instead, the command it runs, standing among the places (decision 0070). */
  view?: string;
  command?: string;
  /** Its icon's name, given to `icon`. */
  icon: string;
  name: string;
  /** A dot (true) or a count (a number above 0) on it, as an inbox has; none where false, 0 or not given. */
  badge?: boolean | number;
}

// A group put away for lack of room can still be open over the middle.
function shownIn(app: MoonGlass, group: Group | undefined, view: string): boolean {
  const away = app.away.get(view);
  return group?.active === view && !group.folded && (away === undefined || away === app.shownAway);
}

/** What a rail item's badge says: a count, a dot, or nothing. */
export function badgeOf(badge: boolean | number | undefined): { kind: 'count'; said: string } | { kind: 'dot' } | null {
  if (typeof badge === 'number') return badge > 0 ? { kind: 'count', said: badge > 99 ? '99+' : String(badge) } : null;
  return badge ? { kind: 'dot' } : null;
}

export interface RailButton {
  /** The command it runs. */
  command: string;
  icon: string;
  name: string;
  /** Somebody's face in place of the icon, round, 26 px on a raised ground: the reader's own, at the rail's foot (moonglass-200). */
  face?: Someone;
}

/**
 * The narrow strip of buttons down the window's side that opens the app's views and places.
 * @also navigation, sidebar, icon bar, menu of views
 */
export function Rail({ app, items, end = [], icon, mark = true }: { app: MoonGlass; items: readonly RailItem[]; end?: readonly RailButton[]; icon?: (name: string) => ComponentChildren; mark?: boolean }) {
  useHeard((heard) => app.listen(heard), () => app.away);
  // A dock can show several views at once. Each independent group has one choice to follow.
  const rows = groups(app.dock.root).filter((group) => items.some((item) => item.view && group.tabs.includes(item.view)));
  const bindings = app.bindings();
  const tip = (name: string, command: string) => tooltip(name, keysOf(bindings, command, mac)[0], 'right');
  const draw = (name: string) => (icon ? icon(name) : <Glyph name={name} />);
  const openView = (view: string) => (app.commands.has(`view.open.${view}`) ? app.run(`view.open.${view}`) : app.openView(view));
  return (
    <nav class="mg-rail" aria-label="Views" data-pane="rail">
      {mark && <div class="mg-rail-mark" aria-hidden="true" />}
      {rows.map((group, index) => (
        <Glide key={group.id} chosen={`[data-rail-group="${index}"][aria-pressed="true"]`} class="mg-rail-glide" axis="y" />
      ))}
      {items.map((item) => {
        const { view } = item;
        const index = view ? rows.findIndex((group) => group.tabs.includes(view)) : -1;
        const badge = badgeOf(item.badge);
        const said = badge ? `${item.name}, ${badge.kind === 'count' ? `${badge.said} new` : 'something new'}` : item.name;
        const command = item.command ?? `view.open.${item.view}`;
        return (
          <button
            key={item.view ?? item.command}
            type="button"
            class="mg-rail-button"
            data-rail-group={index < 0 ? undefined : index}
            aria-pressed={view ? shownIn(app, rows[index], view) : undefined}
            aria-label={said}
            {...tip(item.name, command)}
            onClick={() => (item.command ? app.run(item.command) : openView(item.view!))}
          >
            {draw(item.icon)}
            {badge && (
              <span class={`mg-rail-badge mg-rail-badge-${badge.kind}`} aria-hidden="true">
                {badge.kind === 'count' ? badge.said : ''}
              </span>
            )}
          </button>
        );
      })}
      <div class="mg-rail-gap" />
      {end.map((button) => (
        <button key={button.command} type="button" class="mg-rail-button" aria-label={button.name} {...tip(button.name, button.command)} onClick={() => app.run(button.command)}>
          {button.face ? (
            <span class="mg-rail-face" aria-hidden="true">
              <Avatar who={button.face} round />
            </span>
          ) : (
            draw(button.icon)
          )}
        </button>
      ))}
    </nav>
  );
}

/**
 * The bar across the top. In the desktop window (decision 0049) it is the window's title bar: its empty parts move
 * the window (`data-drag-region`), and it ends with the window's buttons (`DesktopChrome`), unless `window` is
 * false. In a browser it is the same bar and nothing more.
 * @also header, toolbar, title bar
 */
export function TopBar({ name, sub, children, end, foldPlayback, window: chrome = true }: {
  name: string; sub?: string; children?: ComponentChildren; end?: ComponentChildren; window?: boolean;
  /** With SearchButton, put away the end pills and brand before folding TransportBar. */
  foldPlayback?: boolean;
}) {
  return (
    <header class="mg-topbar" data-fold-playback={foldPlayback || undefined} data-pane="top" data-drag-region>
      <div class="mg-brand">
        <span class="mg-brand-name">{name}</span>
        {sub && <span class="mg-brand-sub">{sub}</span>}
      </div>
      {children}
      <div class="mg-topbar-end">{end}</div>
      {chrome && <DesktopChrome />}
    </header>
  );
}

/**
 * A small figure or a tag in a box, in one of nine tones. A small figure in a box, for the bar's end; or a tag (gap
 * 51) in one of nine tones, the one the app gives (`tag` a number, 0 to 8) or the one its name comes to (`tag` a
 * name), as a kind's or a label's tag is drawn; or a mark (gap 86): short words in the code's type, in a state's
 * ink on the quiet ground, 15 px tall (a request's method).
 * @also status label, chip, tag, count, coloured label
 */
export function Pill({ children, title, tone, tag, mark }: { children: ComponentChildren; title?: string; tone?: 'accent'; tag?: number | string; mark?: 'good' | 'info' | 'warn' | 'error' | 'neutral' }) {
  return (
    <span class={`mg-pill${tone ? ` mg-pill-${tone}` : ''}${mark ? ' mg-pill-mark' : ''}`} data-tone={tag === undefined || mark ? undefined : toneOf(tag)} data-ink={mark} {...(title ? tooltip(title) : {})}>
      {children}
    </span>
  );
}

/**
 * The palette's button, with its keys.
 * @helper
 */
export function SearchButton({ app, label = 'Search commands' }: { app: MoonGlass; label?: string }) {
  useHeard(heard => app.keymaps.listen(heard));
  const key = keysOf(app.bindings(), 'palette.open', mac)[0];
  const hint = key && capsOf(key)[0]!.join(' ');
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const bar = button.current?.closest<HTMLElement>('.mg-topbar');
    // The template's menubar fits the whole row, including its own names.
    if (bar && !bar.querySelector('[data-fit-menus]')) return fitBar(bar);
  }, [label]);
  return (
    <button ref={button} type="button" class="mg-search" aria-label={label} {...tooltip(label)} onClick={() => app.run('palette.open')}>
      <Glyph name="palette" />
      <span>{label}</span>
      {hint && <kbd>{mac ? hint.replace('Cmd ', '⌘') : hint}</kbd>}
    </button>
  );
}
