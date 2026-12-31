// The places a `Prose` leaves for what a part round it stands among its words (decision 0234): one after each block of the
// page, one at the end of each list item. Nothing may be put into what Prose draws from outside, its next drawing would
// trip over it; so each place is Prose's own element and draws what the part says stands there. Empty, it takes no room.

import type { ComponentChildren } from 'preact';
import { createContext } from 'preact';
import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';

export interface ProsePlaces {
  /** What stands at `place` now. */
  at: (place: Element) => ComponentChildren;
  /** Has `again` called as what stands at `place` changes; answers how to stop. */
  listen: (place: Element, again: () => void) => () => void;
}

export const PlacesContext = createContext<ProsePlaces | null>(null);

export function ProsePlace() {
  const places = useContext(PlacesContext)!;
  const at = useRef<HTMLDivElement>(null);
  const [, again] = useState(0);
  useLayoutEffect(() => places.listen(at.current!, () => again((n) => n + 1)), [places]);
  const stands = at.current ? places.at(at.current) : null;
  // What stands in a place has no places of its own.
  return (
    <div ref={at} class="mg-prose-place">
      {stands && <PlacesContext.Provider value={null}>{stands}</PlacesContext.Provider>}
    </div>
  );
}
