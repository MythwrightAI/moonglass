// The dock drawn in HTML: splits, tab groups and the views in them, each drawn by the renderer of its kind. A view
// whose tab is not showing stays drawn but hidden, as Mythwright keeps tabs, so a viewport is not built again on
// every switch; its surface is told it is hidden and draws nothing.

import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
import type { MoonGlass, Surface, View } from '../core/app.ts';
import type { DockNode, Group } from '../core/dock.ts';
import { Edge, flexOf } from './edge.tsx';
import { ImmediateView } from './immediate.tsx';
import { PropertyView } from './props.tsx';
import { TableView } from './table.tsx';
import { TabStrip } from './tabstrip.tsx';
import { Tips } from './tooltip.tsx';
import { tooltip } from '../core/tooltip.ts';
import { AppDialogs } from './dialog.tsx';
import { AppMenus } from './menu.tsx';
import { AppToasts } from './toast.tsx';
import { AppLeaving, ViewFrame } from './places.tsx';

/**
 * Draws again whenever `listen` says something changed. It listens as the component is laid out (a layout effect,
 * in the same task as the drawing), not after the browser has painted: a change made in that gap (a saved layout
 * set, a server's first state) was missed, and the component showed what it drew first until the next change,
 * which after a reload could be an empty dock. With `read`, a change made before it began to listen is caught up
 * on: if what `read` gives is not what it gave when drawn, it draws again. (ArgoFab's panel found and fixed this.)
 */
export function useHeard(listen: (heard: () => void) => () => void, read?: () => unknown): void {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const drawn = read?.();
  // What is listened to does not change for a component.
  useLayoutEffect(() => {
    const unlisten = listen(() => again(0));
    if (read && read() !== drawn) again(0);
    return unlisten;
  }, []);
}

/**
 * The dock. `icon` draws a view's glyph in its tab (the app's own icons); `density` is `compact` for dense editors,
 * with shorter tabs and tighter panels.
 */
export function Workbench({ app, icon, density = 'comfortable' }: { app: MoonGlass; icon?: (glyph: string) => ComponentChildren; density?: 'comfortable' | 'compact' }) {
  useHeard((heard) => app.listen(heard), () => app.dock);
  useHeard((heard) => app.views.listen(heard), () => app.views.list().length);
  return (
    <div class="mg-workbench" data-density={density}>
      <NodeView app={app} node={app.dock.root} icon={icon} />
      {/* The page's one tooltip, for everything that says data-tip (a second Tips anywhere draws nothing). */}
      <Tips />
      {/* The dialog registered with the app that is open (app.dialogs), with its sections. */}
      <AppDialogs dialogs={app.dialogs} />
      {/* The menu open (app.menus, for whatever says data-menu), and the toasts in the corner (app.toasts). */}
      <AppMenus app={app} />
      <AppToasts toasts={app.toasts} />
      {/* The question before unsaved changes are let go of (app.places). */}
      <AppLeaving app={app} />
    </div>
  );
}

function NodeView({ app, node, icon }: { app: MoonGlass; node: DockNode; icon?: (glyph: string) => ComponentChildren }) {
  if (node.kind === 'group') return <GroupView app={app} group={node} icon={icon} />;
  const [sized1, sized2] = flexOf(node.sizing);
  // A folded group stands as a strip at its edge; the other part takes the room, and the sizes are kept for unfolding.
  const folded = (one: DockNode) => one.kind === 'group' && one.folded === true;
  const first = folded(node.first) ? `0 0 ${FOLDED}px` : folded(node.second) ? '1 1 0' : sized1;
  const second = folded(node.second) ? `0 0 ${FOLDED}px` : folded(node.first) ? '1 1 0' : sized2;
  return (
    <div class={`mg-split mg-split-${node.dir}`} data-split={node.id}>
      <div class={`mg-part${folded(node.first) ? ' mg-part-folded' : ''}`} style={{ flex: first }}>
        <NodeView app={app} node={node.first} icon={icon} />
      </div>
      <Edge app={app} split={node} />
      <div class={`mg-part${folded(node.second) ? ' mg-part-folded' : ''}`} style={{ flex: second }}>
        <NodeView app={app} node={node.second} icon={icon} />
      </div>
    </div>
  );
}

/** How wide a folded group's strip is. */
const FOLDED = 34;

function GroupView({ app, group, icon }: { app: MoonGlass; group: Group; icon?: (glyph: string) => ComponentChildren }) {
  if (group.folded) {
    return (
      <section class="mg-group mg-group-folded" data-group={group.id} aria-label="A folded panel">
        <div class="mg-fold-strip" role="toolbar" aria-orientation="vertical" aria-label="A folded panel: choose a view to unfold it">
          {group.tabs.map((id) => {
            const view = app.views.get(id);
            return (
              <button key={id} type="button" class="mg-fold-tab" aria-label={`Unfold to ${view?.title ?? id}`} {...tooltip(view?.title ?? id)} onClick={() => app.foldGroup(group.id, false, id)}>
                {icon && view?.glyph ? icon(view.glyph) : (view?.title ?? id).slice(0, 1)}
              </button>
            );
          })}
        </div>
      </section>
    );
  }
  return (
    <section class="mg-group" data-group={group.id}>
      <TabStrip app={app} group={group} icon={icon} />
      <div class="mg-body">
        {group.tabs.map((id) => {
          const view = app.views.get(id);
          const showing = id === group.active;
          return (
            <ViewFrame key={id} app={app} tab={id} shown={showing}>
              {view && <ViewBody app={app} view={view} shown={showing} />}
            </ViewFrame>
          );
        })}
      </div>
    </section>
  );
}

function ViewBody({ app, view, shown }: { app: MoonGlass; view: View; shown: boolean }) {
  const body = view.body;
  switch (body.kind) {
    case 'immediate':
      return <ImmediateView panel={body.panel} />;
    case 'table':
      return <TableView source={body.source} label={view.title} onChoose={body.onChoose} chosen={body.chosen?.()} follow={body.follow} app={app} />;
    case 'props':
      return <PropertyView grid={body.grid} />;
    case 'surface':
      return <SurfaceHost mount={body.mount} shown={shown} label={view.title} />;
    case 'custom': {
      const Component = body.component as ComponentType;
      return <Component />;
    }
  }
}

/** Hosts a surface: mounted once, told its size as it changes and whether it is showing. */
function SurfaceHost({ mount, shown, label }: { mount: (into: HTMLElement) => Surface; shown: boolean; label: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const surface = useRef<Surface | null>(null);
  useEffect(() => {
    const into = holder.current!;
    const made = mount(into);
    surface.current = made;
    const watch = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) made.resize(width, height, window.devicePixelRatio || 1);
    });
    watch.observe(into);
    return () => {
      watch.disconnect();
      made.dispose();
      surface.current = null;
    };
  }, [mount]);
  useEffect(() => surface.current?.shown(shown), [shown]);
  return <div class="mg-surface" ref={holder} tabIndex={0} aria-label={label} role="img" />;
}
