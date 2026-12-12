// An edge that is held and dragged, paced to what the page can draw (Mythwright's `ui/src/held.ts`, its rules kept).
//
// A pointer says where it is far more often than a page is drawn. Held this way, the size goes straight onto the
// layout at most once a frame, the last place winning, and whoever keeps the size (the dock) is told once, when the
// edge is let go. What the size may be is worked out once as the drag begins.

export interface Holding {
  /** The pointer is at `at` now. */
  move(at: number): void;
  /** The edge was let go: what was last asked for is drawn, and is what it came to. */
  letGo(): number;
  /** The drag was called off: it is as it was when it was taken hold of. */
  callOff(): number;
}

export interface Held {
  /** The size when it was taken hold of, and where the pointer was. */
  size: number;
  at: number;
  /** Which way makes it larger: 1 where the edge is its far side, -1 where it is its near side. */
  towards: 1 | -1;
  /** The size it may have for the one asked. */
  fit: (asked: number) => number;
  /** Puts a size onto the page. */
  draw: (size: number) => void;
  /** Asks to be called at the next frame, and takes the asking back: the browser's, but for a test. */
  frame?: (work: () => void) => number;
  unframe?: (asked: number) => void;
}

/** Takes hold of an edge. Nothing is drawn until the pointer moves. */
export function hold(held: Held): Holding {
  const frame = held.frame ?? ((work) => requestAnimationFrame(() => work()));
  const unframe = held.unframe ?? ((asked) => cancelAnimationFrame(asked));
  let wanted = held.size;
  let drawn = held.size;
  let asked: number | null = null;
  const draw = () => {
    asked = null;
    if (wanted === drawn) return;
    drawn = wanted;
    held.draw(drawn);
  };
  const settle = (size: number) => {
    if (asked !== null) unframe(asked);
    asked = null;
    wanted = size;
    draw();
    return drawn;
  };
  return {
    move(at) {
      wanted = held.fit(held.size + (at - held.at) * held.towards);
      if (asked === null) asked = frame(draw);
    },
    letGo: () => settle(wanted),
    callOff: () => settle(held.size),
  };
}
