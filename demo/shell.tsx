// The demo's frame around the dock, laid out as Mythwright's own is, from the kit's parts: the rail on the left, and
// the bar across the top with the tools, the transport, the palette's button and the figures.

import type { MoonGlass } from '../src/core/app.ts';
import type { TransportModel } from '../src/core/transport.ts';
import type { RailItem } from '../src/preact/index.ts';
import { Pill, Rail, SearchButton, Sparkline, ToolStrip, TopBar, TransportBar, useHeard } from '../src/preact/index.ts';
import { inboxBox } from './inbox.tsx';

const ICONS: Record<string, string> = {
  tree: 'M4 5h6M4 12h6M4 19h6M14 5h6M14 12h6M14 19h6',
  viewport: 'M3 6h18v12H3zM3 15h18M7 18v2M17 18v2',
  stations: 'M4 5h16M4 10h16M4 15h16M4 20h16',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  line: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  palette: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  tier: 'M12 4l2.5 5.5L20 10l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
  select: 'M5.5 4.5l13 7-6 1.5L10 19.5z',
  pan: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  inspect: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.5 14.5L20 20M8 10h4',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  log: 'M4 6h16M4 10h16M4 14h10M4 18h7',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  floor: 'M3 3h7v7H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 14h7v7H3z',
  note: 'M5 4h14v12l-4 4H5zM15 20v-4h4M8 9h8M8 13h5',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5L20 20',
  folder: 'M3 6h6l2 2h10v11H3zM3 10h18',
  plug: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3',
  motion: 'M4 12h4M3 7h6M5 17h5M14 5h6v14h-6z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg class="mg-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.tree} />
    </svg>
  );
}

const RAIL: RailItem[] = [
  { view: 'resources', icon: 'tree', name: 'Resources' },
  { view: 'viewport', icon: 'viewport', name: 'Body line' },
  { view: 'viewport3d', icon: 'cube', name: 'Body line in 3D' },
  { view: 'floor', icon: 'floor', name: 'Floor plan' },
  { view: 'stations', icon: 'stations', name: 'Stations' },
  { view: 'log', icon: 'log', name: 'Cars built' },
  { view: 'throughput', icon: 'chart', name: 'Throughput' },
  { view: 'inspector', icon: 'inspect', name: 'Inspector' },
  { view: 'line', icon: 'line', name: 'Line controls' },
  { view: 'files', icon: 'folder', name: 'Files' },
  { view: 'extensions', icon: 'plug', name: 'Extensions' },
];

// Asked by the address (`?rail=more`): Search among the places as a command, and the Inbox with its count of unread
// lines (decision 0070). Not by default, so the demo's pictures stay as they are.
const MORE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rail') === 'more';

export function DemoRail({ app }: { app: MoonGlass }) {
  useHeard((heard) => inboxBox.listen(heard));
  const unread = inboxBox.lines().filter((one) => !one.read).length;
  const items: RailItem[] = MORE ? [...RAIL.slice(0, 1), { command: 'search.everything', icon: 'search', name: 'Search' }, { view: 'inbox', icon: 'note', name: 'Inbox', badge: unread }, ...RAIL.slice(1)] : RAIL;
  return (
    <Rail
      app={app}
      items={items}
      icon={(name) => <Icon name={name} />}
      end={[
        { command: 'drawer.menu', icon: 'menu', name: 'Menu' },
        { command: 'palette.open', icon: 'palette', name: 'Commands' },
        { command: 'tier.next', icon: 'tier', name: 'Next tier' },
        { command: 'dialog.help', icon: 'help', name: 'Help and settings' },
      ]}
    />
  );
}

export function DemoBar({ app, transport, status }: { app: MoonGlass; transport: TransportModel; status: () => { path: string; tier: string; built: number; frames: readonly number[] } }) {
  const now = status();
  return (
    <TopBar
      foldPlayback
      name="Vehicle Factory"
      sub="moon glass demo"
      end={
        <>
          <SearchButton app={app} />
          <Pill title="Frame cost, the last half minute">
            <Sparkline values={now.frames} width={56} height={14} label="Frame cost" />
          </Pill>
          <Pill title="Cars that have left the line">{now.built} built</Pill>
          <Pill>{now.path}</Pill>
          <Pill tone="accent">{now.tier}</Pill>
        </>
      }
    >
      <ToolStrip app={app} icon={(tool) => <Icon name={tool.glyph ?? tool.id} />} />
      <TransportBar model={transport} app={app} />
    </TopBar>
  );
}
