// The demo's menu: a drawer registered with the app (`app.drawers`), opened by Alt+G, by the rail's Menu button or
// from the palette, from the left (from below on a narrow screen). Its items run commands and close it; its body
// scrolls (the recent cars), and its foot holds the settings.

import type { MoonGlass } from '../src/core/app.ts';
import type { ImmediatePanel } from '../src/core/immediate.ts';
import { keysOf } from '../src/core/commands.ts';
import { AppDrawer, mac, useHeard } from '../src/preact/index.ts';

const ITEMS: { command: string; label: string }[] = [
  { command: 'view.open.line', label: 'Line controls' },
  { command: 'view.open.motion', label: 'Motion' },
  { command: 'view.open.effects', label: 'Effects' },
  { command: 'theme.next', label: 'Next look' },
  { command: 'help.shortcuts', label: 'Keyboard shortcuts' },
  { command: 'palette.open', label: 'All commands' },
];

export function registerMenu(app: MoonGlass): void {
  app.drawers.add({ id: 'menu', title: 'Menu', key: 'alt+g', narrowSide: 'bottom' });
}

export function DemoMenu({ app, panel, built }: { app: MoonGlass; panel: ImmediatePanel; built: () => number }) {
  useHeard((heard) => panel.state.listen(heard));
  useHeard((heard) => app.places.listen(heard), () => app.places.workspace);
  const bindings = app.bindings();
  const run = (command: string) => {
    app.drawers.hide('menu');
    app.run(command);
  };
  const compact = panel.state.get<string>('tabs', 'comfortable') === 'compact';
  const recent = Math.max(0, built());
  return (
    <AppDrawer
      drawers={app.drawers}
      id="menu"
      header={<h2>Vehicle Factory</h2>}
      footer={
        <section class="demo-menu-settings" aria-label="Settings">
          <h3>Settings</h3>
          <button type="button" class="mg-control mg-switch" role="switch" aria-checked={compact} onClick={() => panel.state.set('tabs', compact ? 'comfortable' : 'compact')}>
            <span class="mg-label">Compact tabs</span>
            <span class="mg-knob" aria-hidden="true" />
          </button>
        </section>
      }
    >
      <nav class="demo-menu-items" aria-label="Go to">
        {ITEMS.map((one) => (
          <button key={one.command} type="button" class="mg-drawer-item" onClick={() => run(one.command)}>
            <span>{one.label}</span>
            <kbd>{keysOf(bindings, one.command, mac)[0] ?? ''}</kbd>
          </button>
        ))}
      </nav>
      {/* Each workspace with its own set of tabs (decision 0046), kept as it was while the other shows. */}
      <h3 class="demo-menu-heading">Workspace</h3>
      <div class="demo-menu-workspaces" role="radiogroup" aria-label="Workspace">
        {app.places.workspaces.list().map((one) => (
          <button
            key={one.id}
            type="button"
            role="radio"
            class="mg-drawer-item"
            aria-checked={app.places.workspace === one.id}
            data-workspace={one.id}
            onClick={() => {
              app.drawers.hide('menu');
              app.places.switchTo(one.id);
            }}
          >
            <span>{one.name}</span>
            <kbd>{app.places.workspace === one.id ? '●' : ''}</kbd>
          </button>
        ))}
      </div>
      <h3 class="demo-menu-heading">Recent cars</h3>
      <ol class="demo-menu-recent">
        {Array.from({ length: 24 }, (_, i) => (
          <li key={i}>VF-{String(1000 + recent - i).padStart(5, '0')}</li>
        ))}
      </ol>
    </AppDrawer>
  );
}
