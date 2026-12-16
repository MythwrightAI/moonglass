// A map of places (moonglass-165, decision 0188): the app's places as marks on the square world the web's maps share, panned and
// zoomed by the keys and gestures every surface has (`navigate`: the wheel, a drag, + − and 0 to fit them all). The kit fetches
// nothing. Under the marks stand tiles only where the app names a picture for each (`tile`), whose they are said in the corner in
// the app's words (`credit`); with none, lines of latitude and longitude on the look's ground. A mark pointed at says its name;
// a press or Enter chooses it, and the arrows go from a place to the one nearest that way, each read out (Alt and an arrow
// pans). Drawn only as the view or the places change.
//
//   <PlaceMap app={app} label="Where each bird was heard" places={heard} chosen={id} onChoose={setId} />
//   <PlaceMap app={app} label="Dealers" places={dealers} tile={(z, x, y) => `/tiles/${z}/${x}/${y}.png`} credit="Tiles: our own" />

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { MapPlace } from '../core/map.ts';
import { degreeSaid, degreesSaid, fitPlaces, graticuleStep, namesClear, placeAt, placeIn, placeToward, tilesFor, unproject, WORLD } from '../core/map.ts';
import type { View2D } from '../core/navigate.ts';
import { panBy, zoomAbout } from '../core/navigate.ts';
import { navigate } from '../nav/controller.ts';

export interface PlaceMapProps {
  /** The app, for the keys and gestures of every surface. */
  app: MoonGlass;
  /** What the map is of, for those who cannot see it. */
  label: string;
  places: readonly MapPlace[];
  /** The address of the picture of a tile, which the app has from wherever it chooses; null, or no `tile`, for none. */
  tile?: (z: number, x: number, y: number) => string | null;
  /** Whose the tiles are, in the app's words, at the foot's right corner. */
  credit?: string;
  /** How far in the tiles go. */
  most?: number;
  chosen?: string | null;
  /** Told the place pressed, or chosen by Enter. */
  onChoose?: (id: string) => void;
  /** How tall it is, in pixels. */
  height?: number;
}

const LIMITS = { min: 0.5, max: 2 ** 17 };

/**
 * A map with the app's places as marks, panned and zoomed, its tiles only those the app names.
 * @also map, places on a map, points on a geographic map, latitude and longitude, where each was, locations
 * @not a floor plan or a room's plan (that is `ZoomArea` over the app's own drawing); a route planner.
 */
export function PlaceMap({ app, label, places, tile, credit, most = 19, chosen = null, onChoose, height = 360 }: PlaceMapProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState<View2D | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [walked, setWalked] = useState<string | null>(null);
  const pressedAt = useRef<{ x: number; y: number } | null>(null);
  const live = useRef({ view, size, places });
  live.current = { view, size, places };

  useLayoutEffect(() => {
    const box = frame.current!;
    const measure = () => setSize({ width: box.clientWidth, height: box.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  // Fitted to the places the first time it has a size.
  useLayoutEffect(() => {
    if (!view && size.width > 1 && size.height > 1) setView(fitPlaces(places, size.width, size.height));
  }, [size.width, size.height]);

  useEffect(() => {
    const element = frame.current!;
    const now = () => live.current.view ?? fitPlaces(live.current.places, live.current.size.width, live.current.size.height);
    // Moves come at most once a frame from `navigate`; each is drawn once.
    const move = (next: View2D) => setView({ ...next, scale: Math.max(LIMITS.min, Math.min(LIMITS.max, next.scale)) });
    return navigate(
      app,
      element,
      {
        zoomBy: (factor, at) => move(zoomAbout(now(), factor, at ?? { x: live.current.size.width / 2, y: live.current.size.height / 2 }, LIMITS)),
        panBy: (dx, dy) => move(panBy(now(), dx, dy)),
        fit: () => move(fitPlaces(live.current.places, live.current.size.width, live.current.size.height)),
        // The arrows go from place to place (Alt and an arrow pans, as on every surface); F brings the one walked to into sight.
        nudge: (dx, dy) => walk.current(dx < 0 ? 'ArrowLeft' : dx > 0 ? 'ArrowRight' : dy < 0 ? 'ArrowUp' : 'ArrowDown'),
        frameSelection: () => walk.current('frame'),
      },
      { wheel: 'zoom', leftPans: true },
    );
  }, [app]);

  const marked = view ? places.map((one) => ({ one, ...placeIn(view, one.at) })) : [];
  // Those in sight, in the app's order, whose names are written where each is clear of the rest.
  const shownMarks = marked.filter(({ x, y }) => x >= 0 && y >= 0 && x <= size.width && y <= size.height).map(({ one, x, y }) => ({ id: one.id, name: one.name, x, y }));
  const here = walked ?? pointed;
  const herePlace = places.find((one) => one.id === here) ?? null;
  const saidOf = (one: MapPlace) => `${one.name}, ${degreesSaid(one.at)}`;
  const keys = (event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey || !places.length) return;
    if ((event.key === 'Enter' || event.key === ' ') && walked && onChoose) {
      event.preventDefault();
      return onChoose(walked);
    }
    if (event.key === 'Escape' && walked) {
      event.preventDefault();
      return setWalked(null);
    }
  };
  // From the place walked to (the one chosen, or the first, to begin) to the nearest that way, brought into sight where it is out of it.
  const walk = useRef<(key: string) => boolean>(() => false);
  walk.current = (key) => {
    if (!places.length || !view) return false;
    const from = places.find((one) => one.id === walked);
    const next = !from ? (places.find((one) => one.id === chosen) ?? places[0]!) : key === 'frame' ? from : placeToward(places, from, key);
    if (!next) return true;
    setWalked(next.id);
    const at = placeIn(view, next.at);
    if (key === 'frame' || at.x < 20 || at.y < 20 || at.x > size.width - 20 || at.y > size.height - 20) setView(panBy(view, size.width / 2 - at.x, size.height / 2 - at.y));
    return true;
  };

  const lines = view ? graticule(view, size.width, size.height) : [];
  return (
    <div class="mg-placemap" style={{ height: `${height}px` }}>
      <div
        ref={frame}
        class="mg-placemap-frame"
        role="application"
        aria-roledescription="map"
        aria-label={`${label}: ${places.length} ${places.length === 1 ? 'place' : 'places'}; the arrows go from place to place, Enter chooses one, + and − zoom, Alt and an arrow pans, 0 shows them all`}
        onKeyDown={keys}
        onBlur={() => setWalked(null)}
        onPointerMove={(event) => {
          if (!view || event.buttons) return;
          const box = frame.current!.getBoundingClientRect();
          setPointed(placeAt(view, places, event.clientX - box.left, event.clientY - box.top)?.id ?? null);
        }}
        onPointerLeave={() => setPointed(null)}
        onPointerDown={(event) => (pressedAt.current = { x: event.clientX, y: event.clientY })}
        onClick={(event) => {
          // A press that panned chooses nothing where it was let go.
          const from = pressedAt.current;
          if (!view || !onChoose || (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4)) return;
          const box = frame.current!.getBoundingClientRect();
          const one = placeAt(view, places, event.clientX - box.left, event.clientY - box.top);
          if (one) onChoose(one.id);
        }}
      >
        {view && tile && (
          <div class="mg-placemap-tiles" aria-hidden="true">
            {tilesFor(view, size.width, size.height, most).map(({ z, x, y, left, top, size: side }) => {
              const src = tile(z, x, y);
              return src ? <img key={`${z}/${x}/${y}/${left}`} src={src} alt="" draggable={false} style={{ left: `${left}px`, top: `${top}px`, width: `${side}px`, height: `${side}px` }} /> : null;
            })}
          </div>
        )}
        {view && !tile && (
          <svg class="mg-placemap-lines" width={size.width} height={size.height} aria-hidden="true">
            {lines.map(({ ends }, n) => (
              <line key={n} x1={ends[0]} y1={ends[1]} x2={ends[2]} y2={ends[3]} />
            ))}
          </svg>
        )}
        {view &&
          !tile &&
          lines.map(({ ends, said, along }, n) =>
            along === 'lon' ? (
              ends[0] > 24 && ends[0] < size.width - 24 ? (
                <span key={`d${n}`} class="mg-placemap-degree" data-along="lon" aria-hidden="true" style={{ left: `${ends[0]}px`, top: `${ends[3] - 18}px` }}>
                  {said}
                </span>
              ) : null
            ) : ends[1] > 12 && ends[1] < size.height - 30 ? (
              <span key={`d${n}`} class="mg-placemap-degree" data-along="lat" aria-hidden="true" style={{ left: '4px', top: `${ends[1]}px` }}>
                {said}
              </span>
            ) : null,
          )}
        {marked.map(({ one, x, y }) =>
          x < -12 || y < -12 || x > size.width + 12 || y > size.height + 12 ? null : (
            <span
              key={one.id}
              class="mg-placemap-mark"
              data-place={one.id}
              data-chosen={chosen === one.id || undefined}
              data-here={here === one.id || undefined}
              aria-hidden="true"
              style={{ left: `${x}px`, top: `${y}px`, '--mg-placemap-tone': `var(--mg-cat-${(((one.tone ?? 1) - 1) & 7) + 1})` }}
            />
          ),
        )}
        {namesClear(shownMarks, size.width, size.height).map((n) => (
          <span key={`n${shownMarks[n]!.id}`} class="mg-placemap-name" aria-hidden="true" style={{ left: `${shownMarks[n]!.x}px`, top: `${shownMarks[n]!.y}px` }}>
            {shownMarks[n]!.name}
          </span>
        ))}
        {herePlace && view && (
          <span class="mg-placemap-tip" aria-hidden="true" style={{ left: `${placeIn(view, herePlace.at).x}px`, top: `${placeIn(view, herePlace.at).y}px` }}>
            {herePlace.name}
          </span>
        )}
        {credit && tile && <span class="mg-placemap-credit">{credit}</span>}
      </div>
      <p class="mg-placemap-said" role="status">
        {walked && herePlace ? saidOf(herePlace) : ''}
      </p>
    </div>
  );
}

/** The lines of latitude and longitude in a view, each as two ends in its pixels, inside the world's square. */
function graticule(view: View2D, width: number, height: number): { ends: [number, number, number, number]; said: string; along: 'lat' | 'lon' }[] {
  const step = graticuleStep(view.scale);
  const [north, west] = unproject({ x: view.x, y: Math.max(0, view.y) });
  const [south, east] = unproject({ x: view.x + width / view.scale, y: Math.min(WORLD, view.y + height / view.scale) });
  const top = Math.max(0, -view.y * view.scale);
  const foot = Math.min(height, (WORLD - view.y) * view.scale);
  const lines: { ends: [number, number, number, number]; said: string; along: 'lat' | 'lon' }[] = [];
  for (let lon = Math.ceil(west / step) * step; lon <= east; lon += step) {
    const { x } = placeIn(view, [0, lon]);
    // East of the world's edge it begins again, and is said as it is there.
    const there = ((((lon + 180) % 360) + 360) % 360) - 180;
    lines.push({ ends: [x, top, x, foot], said: degreeSaid(+there.toFixed(2), 'lon'), along: 'lon' });
  }
  for (let lat = Math.ceil(Math.max(south, -80) / step) * step; lat <= Math.min(north, 80); lat += step) {
    const { y } = placeIn(view, [lat, 0]);
    lines.push({ ends: [0, y, width, y], said: degreeSaid(+lat.toFixed(2), 'lat'), along: 'lat' });
  }
  return lines.slice(0, 400);
}
