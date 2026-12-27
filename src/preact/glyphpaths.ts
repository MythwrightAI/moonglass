// The drawings of the kit's line icons, by name, on a grid of twenty-four: plain values, drawn by `Glyph`
// (glyphs.tsx). An app passes its own where it has them.

export const PATHS: Record<string, string> = {
  play: 'M6.5 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  step: 'M6 5v14l9-7zM17 5h2v14h-2z',
  back: 'M18 5v14l-9-7zM5 5h2v14H5z',
  restore: 'M9 4L3 10l6 6M3 10h11a6 6 0 0 1 6 6v4',
  palette: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  dot: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  // An outline's head (decision 0073): every branch opened, every branch shut, a new thing, a new folder, the panel folded.
  expand: 'M8 9l4-4 4 4M8 15l4 4 4-4',
  collapse: 'M8 5l4 4 4-4M8 19l4-4 4 4',
  plus: 'M12 5v14M5 12h14',
  // A line that opens something in its list's place (gap 60).
  chevron: 'M9 6l6 6-6 6',
  'folder-plus': 'M3 6h6l2 2h10v10H3zM15 11v5M12.5 13.5h5',
  fold: 'M4 5h16v14H4zM9 5v14',
  // A panel folded away to its side, and shown again (moonglass-199).
  'fold-left': 'M12 6l-6 6 6 6M18 6l-6 6 6 6',
  'fold-right': 'M6 6l6 6-6 6M12 6l6 6-6 6',
  // A page's head and a table's views (gaps 35 and 36): each layout's mark, the tools of a view, and a head's buttons.
  table: 'M2.25 3.75h19.5v16.5H2.25zM2.25 9.25h19.5M2.25 14.75h19.5M9.1 3.75v16.5',
  gallery: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  list: 'M9 7h11M9 12h11M9 17h11M4.5 7h1M4.5 12h1M4.5 17h1',
  calendar: 'M4 6h16v14H4zM4 10h16M8 4v4M16 4v4',
  board: 'M2.25 3h6.5v18h-6.5zM8.75 3h6.5v12h-6.5zM15.25 3h6.5v15.5h-6.5z',
  form: 'M5 4h14v16H5zM8 9l2 2 4-4M8 15h8',
  filter: 'M4 6h16M7 12h10M10 18h4',
  sort: 'M8 19V5M5 8l3-3 3 3M16 5v14M13 16l3 3 3-3',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  pin: 'M14.4 3.6l6 6-1.8.75-3.3 3.3-.45 3.75-8.25-8.25 3.75-.45 3.3-3.3zM10.65 13.35L4.2 19.8',
  gear: 'M18.79 10.28 L21.08 10.52 L21.08 13.48 L18.79 13.72 L18.01 15.58 L19.47 17.37 L17.37 19.47 L15.58 18.01 L13.72 18.79 L13.48 21.08 L10.52 21.08 L10.28 18.79 L8.42 18.01 L6.63 19.47 L4.53 17.37 L5.99 15.58 L5.21 13.72 L2.92 13.48 L2.92 10.52 L5.21 10.28 L5.99 8.42 L4.53 6.63 L6.63 4.53 L8.42 5.99 L10.28 5.21 L10.52 2.92 L13.48 2.92 L13.72 5.21 L15.58 5.99 L17.37 4.53 L19.47 6.63 L18.01 8.42ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  bell: 'M6 15.25v-5a6 6 0 0 1 12 0v5l2 2H4zM10 19.75h4',
  more: 'M5 12h1M11.5 12h1M18 12h1',
  page: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  // What a board's column does by itself, and how it is filtered and sorted: lines with a small gear (moonglass-212).
  rules: 'M2.55 4h14M2.55 9.2h10.5M2.55 14.4h5.5M16.95 11.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM16.95 8.4v2.8M16.95 17.2V20M12.45 14.2h1.5M19.95 14.2h1.5',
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
  'kind-duration': 'M5 3h14M5 21h14M7 3v3c0 3 5 5 5 6s-5 3-5 6v3M17 3v3c0 3-5 5-5 6s5 3 5 6v3M8 18h8',
  // A menu's marks (decision 0135, gaps 150, 164 and 172): renamed, removed, sorted each way, a figure at a foot, held
  // still, moved, hidden, a rule paused; and the bar's dark and light.
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  bin: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5.5M13.5 11v5.5',
  moon: 'M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z',
  sun: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  'sort-up': 'M8 19V5M5 8l3-3 3 3M13 7h7M13 12h5M13 17h3',
  'sort-down': 'M8 5v14M5 16l3 3 3-3M13 7h3M13 12h5M13 17h7',
  sigma: 'M17 5H7l5 7-5 7h10',
  freeze: 'M4 5h16v14H4zM9.5 5v14M4 9.5l4.5-4.5M4 14.5l5.5-5.5M5 18.5l4.5-4.5',
  // A column's menu (moonglass-209): its filter, its kind changed, a column put in at its left or its right.
  funnel: 'M4 5h16l-6 7.5v6.5l-4-2v-4.5z',
  'column-type': 'M5 7.5V5h14v2.5M12 5v14M8.5 19h7',
  'insert-left': 'M4 12h9M8.5 7.5v9M19.5 4.5v15',
  'insert-right': 'M4.5 4.5v15M11 12h9M15.5 7.5v9',
  left: 'M19 12H5M10 7l-5 5 5 5',
  right: 'M5 12h14M14 7l5 5-5 5',
  hide: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 4l16 16',
  group: 'M4 5h16v4H4zM4 13h16v6H4zM7 16h6',
  // A file attached, a way back, and the marks of what is done to a thing (gaps 185, 190 and 232): moved, opened
  // elsewhere, talked over, closed, archived, measured, kept to its members, trusted, timed, stopped, sent, left, where
  // it is, and work going from one step to the next. Drawn on a grid of sixteen and scaled to the kit's twenty-four.
  clip: 'M15.9 6.3 8.25 13.95a2.4 2.4 0 0 0 3.45 3.45l8.1-8.1a4.5 4.5 0 0 0-6.45-6.45L5.1 11.1a6.6 6.6 0 0 0 9.3 9.3l6.15-6.15',
  move: 'M3.9 12h10.8M11.1 8.1L15 12l-3.9 3.9M13.2 4.8h6.9v14.4H13.2',
  out: 'M13.8 4.2h6v6M19.8 4.2L11.4 12.6M9.6 6H4.2v13.8H18V14.4',
  chat: 'M5.1 4.5h13.8a2.1 2.1 0 0 1 2.1 2.1v7.8a2.1 2.1 0 0 1-2.1 2.1H10.8l-4.8 3.6V16.5h-.9A2.1 2.1 0 0 1 3 14.4V6.6A2.1 2.1 0 0 1 5.1 4.5z',
  cross: 'M6.3 6.3l11.4 11.4M17.7 6.3l-11.4 11.4',
  // What may be done with a message (moonglass-202): a thread begun, an emoji put on it, the message saved.
  thread: 'M3.75 5.25h16.5v10.5H12.3L7.5 19.8v-4.05H3.75zM8.25 9.3h7.5M8.25 12.3h4.5',
  smile: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8zM8.4 13.95c1.95 2.25 5.25 2.25 7.2 0M9 9.45v.6M15 9.45v.6',
  check: 'M5.1 12.6l4.5 4.5 9.3-10.2',
  bookmark: 'M6.6 3.6h10.8v16.8L12 15.6l-5.4 4.8z',
  archive: 'M3.6 4.5h16.8v4.2H3.6zM5.1 8.7v10.8h13.8V8.7M9.6 12.6h4.8',
  bars: 'M3.9 19.8h16.2M6.3 19.8V12.6M10.8 19.8V6M15.3 19.8V9.9M19.8 19.8V14.7',
  lock: 'M6.3 11.1h11.4v8.7H6.3zM8.85 11.1V7.95a3.15 3.15 0 0 1 6.3 0v3.15',
  shield: 'M12 2.85l7.8 2.85v5.85c0 4.65-3.3 8.1-7.8 9.6-4.5-1.5-7.8-4.95-7.8-9.6V5.7z',
  clock: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8zM12 7.5v4.8l3.3 1.95',
  stop: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8zM9.3 9.3h5.4v5.4H9.3z',
  envelope: 'M3 5.7h18v12.6H3zM3.45 6.3L12 13.2l8.55-6.9',
  door: 'M14.4 3.9H5.1v16.2h9.3M10.5 12h9.9M16.8 8.4L20.4 12l-3.6 3.6',
  path: 'M4.2 16.5h4.5M15.3 7.5h4.5M9.9 19.8L14.1 4.2',
  pipeline: 'M4.95 3h4.05a1.95 1.95 0 0 1 1.95 1.95v4.05a1.95 1.95 0 0 1-1.95 1.95H4.95A1.95 1.95 0 0 1 3 9V4.95A1.95 1.95 0 0 1 4.95 3zM7.05 10.95v4.05a1.95 1.95 0 0 0 1.95 1.95h4.05M15 13.05h4.05a1.95 1.95 0 0 1 1.95 1.95v4.05a1.95 1.95 0 0 1-1.95 1.95H15a1.95 1.95 0 0 1-1.95-1.95V15A1.95 1.95 0 0 1 15 13.05z',
  'chevron-left': 'M15 5.4L8.4 12l6.6 6.6',
  // The marks of kinds of things (gap 231), for a tab or a line named by its kind; a ring or a diamond with a part
  // filled takes that part from SOLID, and a mark filled whole (news, a council) is SOLID's alone.
  activity: 'M18.45 8.25A7.5 7.5 0 1 0 19.5 12M18.6 3.9v4.35H14.25',
  api: 'M3.9 8.1h15.9M16.2 4.5l3.6 3.6-3.6 3.6M20.1 15.9H4.2M7.8 12.3L4.2 15.9 7.8 19.5',
  package: 'M12 2.7l8.1 4.65v9.3L12 21.3l-8.1-4.65V7.35z',
  secret: 'M12 3.9v16.2M4.95 7.95l14.1 8.1M4.95 16.05l14.1-8.1',
  layers: 'M12 3.6l8.4 4.2L12 12 3.6 7.8zM3.6 12L12 16.2 20.4 12M3.6 16.2L12 20.4l8.4-4.2',
  branch: 'M6.9 3.6v12.3M6.9 15.9a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8zM17.1 3.9a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8zM17.1 8.7c0 4.8-10.2 3.6-10.2 7.2',
  repo: 'M3.6 4.2h16.8v15.6H3.6zM9.6 9.3L6.9 12l2.7 2.7M14.4 9.3L17.1 12l-2.7 2.7',
  record: 'M3.9 5.4h16.2a1.5 1.5 0 0 1 1.5 1.5v10.2a1.5 1.5 0 0 1-1.5 1.5H3.9a1.5 1.5 0 0 1-1.5-1.5V6.9a1.5 1.5 0 0 1 1.5-1.5zM6.6 9.9h10.8M6.6 14.1h6.6',
  library: 'M4.2 4.2h3.9v15.6H4.2zM8.1 4.2h3.9v15.6H8.1zM13.05 5.55l3.75-1.05 3.9 14.4-3.75 1.05z',
  robot: 'M12 6V3.3M7.5 6h9a3.75 3.75 0 0 1 3.75 3.75v6A3.75 3.75 0 0 1 16.5 19.5H7.5a3.75 3.75 0 0 1-3.75-3.75v-6A3.75 3.75 0 0 1 7.5 6zM9 11.1v.9M15 11.1v.9M9.3 15.3h5.4M1.8 10.8v3.6M22.2 10.8v3.6',
  person: 'M12 3.9a3.9 3.9 0 1 0 0 7.8a3.9 3.9 0 1 0 0-7.8zM4.5 20.1c.6-3.9 3.6-6 7.5-6s6.9 2.1 7.5 6',
  key: 'M8.1 10.2a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 1 0 0-8.4zM11.1 11.4l8.1-8.1M15.9 6.6l2.4 2.4M18 4.5l2.1 2.1',
  home: 'M3.6 11.1L12 3.9l8.4 7.2M5.7 9.3v10.8h12.6V9.3M9.9 20.1V14.4h4.2v5.7',
  folder: 'M3.3 6.6a1.8 1.8 0 0 1 1.8-1.8h4.35l2.1 2.4h7.35a1.8 1.8 0 0 1 1.8 1.8v8.7a1.8 1.8 0 0 1-1.8 1.8H5.1a1.8 1.8 0 0 1-1.8-1.8z',
  plug: 'M8.7 2.85v4.35M15.3 2.85v4.35M5.7 7.2h12.6v3.9a6.3 6.3 0 0 1-12.6 0zM12 17.4v3.75',
  eye: 'M2.7 12c2.25-4.2 5.4-6.3 9.3-6.3s7.05 2.1 9.3 6.3c-2.25 4.2-5.4 6.3-9.3 6.3S4.95 16.2 2.7 12zM12 9.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 1 0 0-5.4z',
  bolt: 'M13.5 2.7L5.4 13.5h6l-1.2 7.8L18.6 10.5h-6z',
  globe: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8zM3.6 12h16.8M12 3.6c-3.6 3.45-3.6 13.35 0 16.8M12 3.6c3.6 3.45 3.6 13.35 0 16.8',
  graph: 'M6 4.8a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8zM18 7.8a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8zM9.9 15.9a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8zM8.4 7.8l7.2 1.8M6.9 9.6l2.1 6.45M16.2 11.85l-4.35 4.65',
  design: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8z',
  metrics: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8z',
  analytics: 'M12 3.6a8.4 8.4 0 1 0 0 16.8a8.4 8.4 0 1 0 0-16.8z',
  blueprint: 'M12 2.7L21.3 12 12 21.3 2.7 12z',
  diamond: 'M12 2.7L21.3 12 12 21.3 2.7 12z',
  type: 'M4.2 4.2h15.6v15.6H4.2z',
  news: '',
  council: '',
  // Mythwright's marks the client still drew by their paths (gaps 246 and 247): a project's mockups, a pipeline's Sync now
  // and its Pause in a circle (a run's pause is the transport's `pause`), and a writer's Code.
  mockup: 'M3.6 4.2h16.8v15.6H3.6zM3.6 8.4h16.8M9 8.4v11.4',
  sync: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5',
  'pause-circle': 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20zM10 15V9M14 15V9',
  code: 'M8.4 6.6L3 12l5.4 5.4M15.6 6.6L21 12l-5.4 5.4M13.5 4.8L10.5 19.2',
};

/** What of a glyph is filled, drawn under its strokes in the words' colour. */
const SOLID: Record<string, string> = {
  design: 'M12 3.6a8.4 8.4 0 0 0 0 16.8z',
  metrics: 'M12 12V3.6a8.4 8.4 0 0 1 8.4 8.4z',
  analytics: 'M12 3.6a8.4 8.4 0 0 1 0 16.8z',
  blueprint: 'M12 7.8L16.2 12 12 16.2 7.8 12z',
  type: 'M9.9 9.9h4.2v4.2H9.9z',
  news: 'M12 2.7c.75 5.1 4.2 8.55 9.3 9.3-5.1 .75-8.55 4.2-9.3 9.3-.75-5.1-4.2-8.55-9.3-9.3 5.1-.75 8.55-4.2 9.3-9.3z',
  council: 'M12 4.65a1.95 1.95 0 1 0 0 3.9a1.95 1.95 0 1 0 0-3.9zM6.9 13.95a1.95 1.95 0 1 0 0 3.9a1.95 1.95 0 1 0 0-3.9zM17.1 13.95a1.95 1.95 0 1 0 0 3.9a1.95 1.95 0 1 0 0-3.9z',
};

/** The names of the kit's glyphs, for an app that offers them as icons. */
export const GLYPH_NAMES: readonly string[] = Object.keys(PATHS);

/** What of a glyph is drawn, by its name: its strokes, and the part filled where it has one. */
export function glyphDrawing(name: string): { d: string; solid?: string } {
  const d = Object.hasOwn(PATHS, name) ? PATHS[name] : undefined;
  if (d === undefined) return { d: PATHS.dot as string };
  const solid = Object.hasOwn(SOLID, name) ? SOLID[name] : undefined;
  return solid === undefined ? { d } : { d, solid };
}
