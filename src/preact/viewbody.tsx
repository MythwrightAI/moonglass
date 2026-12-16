// A view's body drawn by the renderer of its kind (a table, an immediate panel, a property grid, a surface, the app's
// own component), in its tab or in a tab's side peek (decision 0058).

import type { ComponentType } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { MoonGlass, Surface, View, ViewBody as Body } from '../core/app.ts';
import { ImmediateView } from './immediate.tsx';
import { PropertyView } from './props.tsx';
import { TableView } from './table.tsx';

/**
 * A view's body, by its kind.
 * @helper
 */
export function ViewBody({ app, view, shown, body = view.body }: { app: MoonGlass; view: Pick<View, 'title' | 'body'>; shown: boolean; body?: Body }) {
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
