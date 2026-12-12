// The dock drawn in HTML: splits, tab groups and the views in them, each drawn by the renderer of its kind. A view
// whose tab is not showing stays drawn but hidden, as Mythwright keeps tabs, so a viewport is not built again on
// every switch; its surface is told it is hidden and draws nothing.

import type { ComponentType } from 'preact';
import { useEffect, useReducer, useRef } from 'preact/hooks';
import type { MoonGlass, Surface, View } from '../core/app.ts';
import type { DockNode, Group } from '../core/dock.ts';
import { activate, close } from '../core/dock.ts';
import { Edge, flexOf } from './edge.tsx';
import { ImmediateView } from './immediate.tsx';
import { PropertyView } from './props.tsx';
import { justDropped, pressTab } from './tabdrag.ts';
import { TableView } from './table.tsx';

/** Draws again whenever `listen` says something changed. */
export function useHeard(listen: (heard: () => void) => () => void): void {
  const [, again] = useReducer((n: number) => n + 1, 0);
  // Heard from the first drawing on: what is listened to does not change for a component.
  useEffect(() => listen(() => again(0)), []);
}

export function Workbench({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.listen(heard));
  useHeard((heard) => app.views.listen(heard));
  return (
    <div class="mg-workbench">
      <NodeView app={app} node={app.dock.root} />
    </div>
  );
}

function NodeView({ app, node }: { app: MoonGlass; node: DockNode }) {
  if (node.kind === 'group') return <GroupView app={app} group={node} />;
  const [first, second] = flexOf(node.sizing);
  return (
    <div class={`mg-split mg-split-${node.dir}`} data-split={node.id}>
      <div class="mg-part" style={{ flex: first }}>
        <NodeView app={app} node={node.first} />
      </div>
      <Edge app={app} split={node} />
      <div class="mg-part" style={{ flex: second }}>
        <NodeView app={app} node={node.second} />
      </div>
    </div>
  );
}

function GroupView({ app, group }: { app: MoonGlass; group: Group }) {
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = group.tabs.indexOf(group.active ?? '');
    const next = group.tabs[(at + step + group.tabs.length) % group.tabs.length];
    if (!next) return;
    app.setDock((was) => activate(was, next));
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-group="${group.id}"] [role="tab"][aria-selected="true"]`)?.focus());
  };
  return (
    <section class="mg-group" data-group={group.id}>
      <div class="mg-tabs" role="tablist" onKeyDown={onKeyDown}>
        {group.tabs.map((id) => {
          const view = app.views.get(id);
          const title = view?.title ?? id;
          const showing = id === group.active;
          return (
            <div
              key={id}
              class="mg-tab"
              role="tab"
              id={`tab-${id}`}
              aria-selected={showing}
              aria-controls={`view-${id}`}
              tabIndex={showing ? 0 : -1}
              onPointerDown={(event) => !(event.target as Element).closest('.mg-tab-close') && pressTab(app, id, title, event)}
              onClick={() => !justDropped() && app.setDock((was) => activate(was, id))}
              onAuxClick={(event) => event.button === 1 && app.setDock((was) => close(was, id))}
            >
              {view?.glyph && <span class={`mg-glyph mg-glyph-${view.glyph}`} aria-hidden="true" />}
              <span class="mg-tab-title">{title}</span>
              <button class="mg-tab-close" aria-label={`Close ${title}`} tabIndex={-1} onClick={() => app.setDock((was) => close(was, id))}>
                ×
              </button>
            </div>
          );
        })}
      </div>
      <div class="mg-body">
        {group.tabs.map((id) => {
          const view = app.views.get(id);
          const showing = id === group.active;
          return (
            <div key={id} class="mg-view" id={`view-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={!showing} data-view={id}>
              {view && <ViewBody view={view} shown={showing} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ViewBody({ view, shown }: { view: View; shown: boolean }) {
  const body = view.body;
  switch (body.kind) {
    case 'immediate':
      return <ImmediateView panel={body.panel} />;
    case 'table':
      return <TableView source={body.source} label={view.title} onChoose={body.onChoose} chosen={body.chosen?.()} follow={body.follow} />;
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
