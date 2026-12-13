// The frame around the dock, as Mythwright lays out its own: a narrow rail of views on the left, and a bar across the
// top. The rail's buttons open their views (by `view.open.<id>` where the app registered it, or straight into the
// dock), pressed while their view shows; the bar holds a name and whatever the app puts in it.

import type { ComponentChildren } from 'preact';
import type { MoonGlass } from '../core/app.ts';
import { keysOf } from '../core/commands.ts';
import { groupOf, open } from '../core/dock.ts';
import { DesktopChrome } from './desktop.tsx';
import { Glyph } from './glyphs.tsx';
import { mac } from './palette.tsx';
import { useHeard } from './workbench.tsx';
import { tooltip } from '../core/tooltip.ts';

export interface RailItem {
  /** The view it opens. */
  view: string;
  /** Its icon's name, given to `icon`. */
  icon: string;
  name: string;
}

export interface RailButton {
  /** The command it runs. */
  command: string;
  icon: string;
  name: string;
}

export function Rail({ app, items, end = [], icon, mark = true }: { app: MoonGlass; items: readonly RailItem[]; end?: readonly RailButton[]; icon?: (name: string) => ComponentChildren; mark?: boolean }) {
  useHeard((heard) => app.listen(heard));
  const bindings = app.bindings();
  const tip = (name: string, command: string) => tooltip(name, keysOf(bindings, command, mac)[0], 'right');
  const draw = (name: string) => (icon ? icon(name) : <Glyph name={name} />);
  const openView = (view: string) => (app.commands.has(`view.open.${view}`) ? app.run(`view.open.${view}`) : app.setDock((was) => open(was, view)));
  return (
    <nav class="mg-rail" aria-label="Views" data-pane="rail">
      {mark && <div class="mg-rail-mark" aria-hidden="true" />}
      {items.map((item) => (
        <button key={item.view} type="button" class="mg-rail-button" aria-pressed={groupOf(app.dock.root, item.view)?.active === item.view} aria-label={item.name} {...tip(item.name, `view.open.${item.view}`)} onClick={() => openView(item.view)}>
          {draw(item.icon)}
        </button>
      ))}
      <div class="mg-rail-gap" />
      {end.map((button) => (
        <button key={button.command} type="button" class="mg-rail-button" aria-label={button.name} {...tip(button.name, button.command)} onClick={() => app.run(button.command)}>
          {draw(button.icon)}
        </button>
      ))}
    </nav>
  );
}

/**
 * The bar across the top. In the desktop window (decision 0049) it is the window's title bar: its empty parts move
 * the window (`data-drag-region`), and it ends with the window's buttons (`DesktopChrome`), unless `window` is false.
 * In a browser it is the same bar and nothing more.
 */
export function TopBar({ name, sub, children, end, window: chrome = true }: { name: string; sub?: string; children?: ComponentChildren; end?: ComponentChildren; window?: boolean }) {
  return (
    <header class="mg-topbar" data-pane="top" data-drag-region>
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

/** A small figure in a rounded box, for the bar's end. */
export function Pill({ children, title, tone }: { children: ComponentChildren; title?: string; tone?: 'accent' }) {
  return (
    <span class={`mg-pill${tone ? ` mg-pill-${tone}` : ''}`} {...(title ? tooltip(title) : {})}>
      {children}
    </span>
  );
}

/** The palette's button, with its keys. */
export function SearchButton({ app, label = 'Search commands' }: { app: MoonGlass; label?: string }) {
  return (
    <button type="button" class="mg-search" onClick={() => app.run('palette.open')}>
      <Glyph name="palette" />
      <span>{label}</span>
      <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
  );
}
