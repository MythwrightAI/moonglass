// The mark before a link to a website (moonglass-212): the site's own icon where the app has one the page may load, else a
// globe, and the globe again where the icon does not come. It fetches nothing the app did not name.
//
//   <SiteMark icon={iconOf('https://example.org/')} />

import { useState } from 'preact/hooks';
import { loadableImage } from '../core/inline.ts';
import { Glyph } from './glyphs.tsx';

/**
 * The mark before a link to a website: the site's own icon, or a globe. Prose draws one with `sites`; an editor's view
 * draws its own links with it, so that a page reads the same while it is written.
 * @helper
 * @also favicon, site icon, globe, web link
 */
export function SiteMark({ icon }: { icon?: string | null }) {
  // The address that did not load, so another given later is tried.
  const [lost, setLost] = useState<string | null>(null);
  const at = loadableImage(icon || null);
  return (
    <span class="mg-site-mark" aria-hidden="true">
      {at !== null && at !== lost ? <img src={at} alt="" referrerpolicy="no-referrer" onError={() => setLost(at)} /> : <Glyph name="globe" />}
    </span>
  );
}
