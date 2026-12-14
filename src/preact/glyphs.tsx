// A few line icons the kit's own components draw (the transport, the palette), by name. An app passes its own where
// it has them.

const PATHS: Record<string, string> = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  step: 'M6 5v14l9-7zM17 5h2v14h-2z',
  back: 'M18 5v14l-9-7zM5 5h2v14H5z',
  palette: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  dot: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  // An outline's head (decision 0073): every branch opened, every branch shut, a new thing, a new folder, the panel folded.
  expand: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  collapse: 'M8 5l4 4 4-4M8 19l4-4 4 4',
  plus: 'M12 5v14M5 12h14',
  // A line that opens something in its list's place (gap 60).
  chevron: 'M9 6l6 6-6 6',
  'folder-plus': 'M3 7h6l2 2h10v10H3zM15 12v5M12.5 14.5h5',
  fold: 'M4 5h16v14H4zM9 5v14',
  // A page's head and a table's views (gaps 35 and 36): each layout's mark, the tools of a view, and a head's buttons.
  table: 'M4 5h16v14H4zM4 10h16M10 10v9',
  gallery: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  list: 'M9 7h11M9 12h11M9 17h11M4.5 7h1M4.5 12h1M4.5 17h1',
  calendar: 'M4 6h16v14H4zM4 10h16M8 4v4M16 4v4',
  board: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v11h-4z',
  form: 'M5 4h14v16H5zM8 9l2 2 4-4M8 15h8',
  filter: 'M4 6h16M7 12h10M10 18h4',
  sort: 'M8 19V5M5 8l3-3 3 3M16 5v14M13 16l3 3 3-3',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20.5h4',
  more: 'M5 12h1M11.5 12h1M18 12h1',
  page: 'M6 3h8l4 4v14H6zM14 3v4h4',
  // A field's kind, in a table's head drawn in the words' case (gap 37).
  'kind-text': 'M3.5 18L8 6h1.4l4.5 12M5.2 14h7M17.5 11.5a2.5 3 0 1 0 0 6 2.5 3 0 0 0 0-6zM20 11v7',
  'kind-number': 'M10 4L8 20M16 4l-2 16M4.5 9h15M4 15h15',
  'kind-choice': 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM8.5 10.5L12 14l3.5-3.5',
  // A log's tools (decision 0084): Copy, and the found lines before and after.
  copy: 'M9 9h10v11H9zM15 9V4H5v11h4',
  up: 'M6 15l6-6 6 6',
  minus: 'M5 12h14',
  down: 'M6 9l6 6 6-6',
  'kind-checkbox': 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5',
  'kind-time': 'M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 8v4.3l2.8 1.8',
  // A menu's marks (decision 0135, gaps 150, 164 and 172): renamed, removed, sorted each way, a figure at a foot, held
  // still, moved, hidden, a rule paused; and the bar's dark and light.
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  bin: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5',
  moon: 'M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z',
  sun: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  'sort-up': 'M8 19V5M5 8l3-3 3 3M13 7h7M13 12h5M13 17h3',
  'sort-down': 'M8 5v14M5 16l3 3 3-3M13 7h3M13 12h5M13 17h7',
  sigma: 'M17 5H7l5 7-5 7h10',
  freeze: 'M4 5h16v14H4zM10 5v14M4 5l6 6',
  left: 'M19 12H5M10 7l-5 5 5 5',
  right: 'M5 12h14M14 7l5 5-5 5',
  hide: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 4l16 16',
  group: 'M4 5h16v4H4zM4 13h16v6H4zM7 16h6',
};

/** The names of the kit's glyphs, for an app that offers them as icons. */
export const GLYPH_NAMES: readonly string[] = Object.keys(PATHS);

export function Glyph({ name, path }: { name: string; path?: string }) {
  return (
    <svg class="mg-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path ?? PATHS[name] ?? PATHS.dot} />
    </svg>
  );
}
