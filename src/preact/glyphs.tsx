// A few line icons the kit's own components draw (the transport, the palette), by name; their drawings are in
// glyphpaths.ts. An app passes its own where it has them.

import { glyphDrawing } from './glyphpaths.ts';

export { GLYPH_NAMES, glyphDrawing } from './glyphpaths.ts';

/** One of the kit's line icons by its name, drawn in the ink of the words round it. */
export function Glyph({ name, path }: { name: string; path?: string }) {
  const drawn = path === undefined ? glyphDrawing(name) : { d: path };
  // Keep the classic pin drawing intact and centre its bounds (12.3, 11.7) in the view box.
  const centre = path === undefined && name === 'pin' ? 'translate(-.3 .3)' : undefined;
  return (
    <svg class="mg-icon" viewBox="0 0 24 24" aria-hidden="true">
      {drawn.d && <path d={drawn.d} transform={centre} />}
      {drawn.solid && <path class="mg-icon-solid" d={drawn.solid} />}
    </svg>
  );
}
