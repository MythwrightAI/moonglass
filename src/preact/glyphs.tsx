// A few line icons the kit's own components draw (the transport, the palette), by name; their drawings are in
// glyphpaths.ts. An app passes its own where it has them.

import { glyphDrawing } from './glyphpaths.ts';

export { GLYPH_NAMES, glyphDrawing } from './glyphpaths.ts';

export function Glyph({ name, path }: { name: string; path?: string }) {
  const drawn = path === undefined ? glyphDrawing(name) : { d: path };
  return (
    <svg class="mg-icon" viewBox="0 0 24 24" aria-hidden="true">
      {drawn.d && <path d={drawn.d} />}
      {drawn.solid && <path class="mg-icon-solid" d={drawn.solid} />}
    </svg>
  );
}
