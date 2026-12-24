# 0208: The dock's tabs as a browser's, the chosen one cut out of the band

## Status

proposed

## Date

2026-12-23

## Context

The tab strip draws the chosen tab with the panel's surface over a slightly darker strip (0047). An app wanted its window's
tabs as a browser draws them: the row a band of its own, darker than the page, with the chosen tab of a piece with the page
below it, its top corners rounded and its foot flaring out into the band, and what lies behind the page (a sky) showing
through the chosen tab. It drew that itself: a layer over the row with the tab's shape cut out by a mask, and a script
reading the kit's private mark's place every frame while it glided. The owner asked, 2026-12-23, that it be the kit's.

## Decision

- **A token**, `tab-look`: `strip` (the usual) or `browser`. `TabStrip` says `data-look="browser"` on the bar.
- **The band is cut, never painted over**: the gliding mark's `::before` is the tab's size and a corner's room wider on
  each side; its shadow, spread far and clipped by the row, is the band outside it, and its own ground paints the band back
  where the shape is not (the strips over the shoulders, the shoulders but for their quarter circles, the tab's two top
  corners). None of those overlap, so a band seen through is as dark everywhere.
- **It follows the mark**, which glides (0047), frame by frame with nothing told it and no script of its own.
- The tabs have no ground of their own: a thin upright line between two neither chosen nor pointed at, and a tab pointed at
  lights its words, with no ground. `--mg-tab-band` is the band's colour, `--mg-radius-tab` the radius.

## Reasons

- A cut made by the mark needs no measuring: it is where the mark is, gliding or not.
- A band painted over the page would hide a backdrop under the chosen tab; cut, the page and the tab are one surface.
- A token, as `tab-sizing` is: a look of the dock, not a part of the app's.

## Alternatives considered

- **A mask on a layer over the row, placed by a script** (what the app did). It reads the mark's place every frame and lags
  by one wherever the script runs late.
- **The chosen tab given the page's colour.** It cannot show what is behind the page through it.
- **An SVG path behind the tabs.** It has to be made again as the tabs change size and as the mark glides.

## Consequences

- With no tab chosen the row is all band; what stands beside the row (the list of all tabs) is band too.
- In forced colours the cut is not drawn, and the strip is as the system draws it.
- `test/windowtabs.mjs` reads the band, the cut, its shoulders and corners from the pixels and follows it to the next tab;
  the shot `window-tabs-browser`.

## Where it lives

`src/styles/tablook.css`, `src/preact/tabstrip.tsx`, `src/core/tokens.ts` (`tab-look`); `demo/windowtabs.tsx`,
`test/windowtabs.mjs`.
