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
};

export function Glyph({ name, path }: { name: string; path?: string }) {
  return (
    <svg class="mg-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path ?? PATHS[name] ?? PATHS.dot} />
    </svg>
  );
}
