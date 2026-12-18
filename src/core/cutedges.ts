// Whether a row that scrolls sideways is cut at its edges (moonglass-212), pure: an edge fades only where there is more past
// it, so that one sees there is. The binding is `useCutEdges` (`src/preact/cutedges.ts`).

/** At which edges a row scrolled `left` pixels, `width` wide and `whole` long, has more past it. */
export function cutEdges(row: { left: number; width: number; whole: number }): { left: boolean; right: boolean } {
  return { left: row.left > 1, right: row.left + row.width < row.whole - 1 };
}
