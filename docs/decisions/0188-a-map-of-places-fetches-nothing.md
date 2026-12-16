# 0188: A map of places fetches nothing: its tiles are the app's to name

## Status

accepted

## Date

2026-12-16

## Context

Fresh writers of an app asked three times for a map with points on it (moonglass-165): where a bird was heard, where each dealer
is. A map is usually drawn over tiles fetched from a server of somebody's, under their terms and with their name shown. The kit
sends nothing anywhere unasked, and it draws a picture only from an address the app hands it (`resolveImage`, 0062). Which tiles,
from where and on whose terms is a choice for each app and its people, not the kit's.

## Decision

- **`PlaceMap` draws the app's places on the square world the web's maps share** (Mercator, 256 pixels across at its least
  zoom), panned and zoomed by the keys and gestures every surface has (`navigate`).
- **The kit names no tile server and fetches nothing.** A tile is a picture only where the app's `tile(z, x, y)` names an
  address for it; whose they are the app says in the corner (`credit`), in its own words.
- **Without tiles it is still a map**: lines of latitude and longitude on the look's ground, with every place where it is.
- **The places are reached by the keys**: the arrows go from a place to the nearest one that way, each read out, and Enter
  chooses it, as a press does.

## Reasons

- An app with no network, or one in a frame of no origin, still shows where its places are.
- An app that has tiles (its own, or a service it has agreed terms with) brings them in one function, as it brings pictures.

## Alternatives considered

- **A tile server named in the kit, off until turned on.** The kit would then choose whose terms an app keeps, and an address
  of somebody's would be in its code.
- **Outlines of the land shipped with the kit.** Data that is no part of an editor kit, and a size every app would carry.

## Consequences

- An app that shows tiles is the one that asks for them, and says whose they are.
- A route, an area drawn on the map and clustering many places into one are not here yet.

## Where it lives

`src/core/map.ts`, `src/preact/placemap.tsx`, `src/styles/placemap.css`; `test/map.test.ts`, `test/placemap.mjs`; the demo's Dealer map.
