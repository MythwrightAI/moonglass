// A map of places (moonglass-165), pure: a place's latitude and longitude on the square world the web's maps share (Mercator,
// 256 pixels across at the least zoom), and back; which tiles a view needs, at which zoom; a view that shows every place; the
// lines of latitude and longitude drawn where no tiles are; and the place nearest a point. The kit fetches nothing: a tile is
// a picture the app names, or none (decision 0188). Drawn by `src/preact/placemap.tsx`.

import type { View2D } from './navigate.ts';

export interface MapPlace {
  id: string;
  /** Degrees north and east: `[51.5, -0.12]`. */
  at: readonly [number, number];
  name: string;
  /** One of the look's eight colours, 1 to 8. */
  tone?: number;
}

/** The world's side at zoom 0, in pixels. */
export const WORLD = 256;
/** How far north and south the square world goes. */
export const LATITUDE_MOST = 85.05112878;

const clamp = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));

/** Where a latitude and longitude stand on the world at zoom 0, in pixels from its top left corner. */
export function project([lat, lon]: readonly [number, number]): { x: number; y: number } {
  const sin = Math.sin((clamp(lat, -LATITUDE_MOST, LATITUDE_MOST) * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * WORLD, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * WORLD };
}

/** The latitude and longitude at a point of the world at zoom 0. */
export function unproject({ x, y }: { x: number; y: number }): [number, number] {
  const lon = (x / WORLD) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD))) * 180) / Math.PI;
  return [lat, lon];
}

/** The tiles' zoom for a view's scale: the whole one at or under it, within what the tiles go to. */
export function tileZoom(scale: number, most = 19): number {
  return clamp(Math.floor(Math.log2(Math.max(1, scale)) + 1e-9), 0, most);
}

export interface Tile {
  z: number;
  x: number;
  y: number;
  /** Where it stands in the view and how large it is, in pixels. */
  left: number;
  top: number;
  size: number;
}

/** The tiles a view of `width` by `height` needs, the world repeating east and west, none past its top or foot. */
export function tilesFor(view: View2D, width: number, height: number, most = 19): Tile[] {
  const z = tileZoom(view.scale, most);
  const count = 2 ** z;
  const size = (WORLD / count) * view.scale;
  const tiles: Tile[] = [];
  const [first, last] = [Math.floor((view.x * view.scale) / size), Math.ceil((view.x * view.scale + width) / size) - 1];
  const [top, foot] = [Math.max(0, Math.floor((view.y * view.scale) / size)), Math.min(count - 1, Math.ceil((view.y * view.scale + height) / size) - 1)];
  for (let row = top; row <= foot; row += 1)
    for (let column = first; column <= last; column += 1)
      tiles.push({ z, x: ((column % count) + count) % count, y: row, left: column * size - view.x * view.scale, top: row * size - view.y * view.scale, size });
  return tiles;
}

/** A view showing every place inside `width` by `height` with `margin` round them, no nearer than `most` (a city's streets). */
export function fitPlaces(places: readonly MapPlace[], width: number, height: number, margin = 40, most = 2 ** 14): View2D {
  if (!places.length) return fitWorld(width, height);
  const points = places.map((one) => project(one.at));
  const [left, right] = [Math.min(...points.map((one) => one.x)), Math.max(...points.map((one) => one.x))];
  const [top, foot] = [Math.min(...points.map((one) => one.y)), Math.max(...points.map((one) => one.y))];
  const scale = clamp(Math.min((width - 2 * margin) / Math.max(1e-9, right - left), (height - 2 * margin) / Math.max(1e-9, foot - top)), 1, most);
  return { x: (left + right) / 2 - width / 2 / scale, y: (top + foot) / 2 - height / 2 / scale, scale };
}

/** The whole world in a view, as large as fits. */
export function fitWorld(width: number, height: number): View2D {
  const scale = Math.max(0.25, Math.min(width, height) / WORLD);
  return { x: WORLD / 2 - width / 2 / scale, y: WORLD / 2 - height / 2 / scale, scale };
}

/** Where a place stands in a view, in pixels. */
export function placeIn(view: View2D, at: readonly [number, number]): { x: number; y: number } {
  const point = project(at);
  return { x: (point.x - view.x) * view.scale, y: (point.y - view.y) * view.scale };
}

/** How many degrees apart the lines of latitude and longitude are drawn at a scale: about one every 120 pixels. */
export function graticuleStep(scale: number): number {
  const degrees = (120 / (WORLD * scale)) * 360;
  return [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30].find((one) => one >= degrees) ?? 30;
}

/** The place nearest a point of the view within `reach` pixels, or none. */
export function placeAt(view: View2D, places: readonly MapPlace[], x: number, y: number, reach = 12): MapPlace | null {
  let best: MapPlace | null = null;
  let far = reach * reach;
  for (const one of places) {
    const at = placeIn(view, one.at);
    const d = (at.x - x) ** 2 + (at.y - y) ** 2;
    if (d <= far) [best, far] = [one, d];
  }
  return best;
}

/** The place the arrows go to from `from`: the nearest whose way from it is mostly the arrow's. */
export function placeToward(places: readonly MapPlace[], from: MapPlace, key: string): MapPlace | null {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!way) return null;
  const here = project(from.at);
  let best: MapPlace | null = null;
  let score = Infinity;
  for (const one of places) {
    if (one === from) continue;
    const there = project(one.at);
    const [dx, dy] = [there.x - here.x, there.y - here.y];
    const along = dx * way[0]! + dy * way[1]!;
    const across = Math.abs(dx * way[1]! - dy * way[0]!);
    if (along <= 0 || across > along * 2) continue;
    const far = along + across * 2;
    if (far < score) [best, score] = [one, far];
  }
  return best;
}

/**
 * Which places have their name written beside their mark: as many as stand clear of the marks' names before them and inside the
 * view, a name `letter` px a letter and `line` px tall, 9 px right of its mark.
 */
export function namesClear(marks: readonly { x: number; y: number; name: string }[], width: number, height: number, letter = 7, line = 16): number[] {
  const kept: { left: number; top: number; right: number; bottom: number }[] = [];
  const shown: number[] = [];
  marks.forEach((one, n) => {
    const box = { left: one.x + 9, top: one.y - line / 2, right: one.x + 9 + one.name.length * letter + 8, bottom: one.y + line / 2 };
    if (box.left < 0 || box.top < 0 || box.right > width || box.bottom > height) return;
    // Clear of the names kept, and of every other mark.
    if (kept.some((other) => box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom)) return;
    if (marks.some((other, m) => m !== n && other.x + 6 > box.left && other.x - 6 < box.right && other.y + 6 > box.top && other.y - 6 < box.bottom)) return;
    kept.push(box);
    shown.push(n);
  });
  return shown;
}

/** A line of latitude or longitude as it is written beside it: `45° N`, `10° W`, `0°`. */
export function degreeSaid(value: number, along: 'lat' | 'lon'): string {
  const size = +Math.abs(value).toFixed(2);
  if (!size) return '0°';
  return `${size}° ${along === 'lat' ? (value < 0 ? 'S' : 'N') : value < 0 ? 'W' : 'E'}`;
}

/** Degrees as they are written: `51.50° N, 0.12° W`. */
export function degreesSaid([lat, lon]: readonly [number, number]): string {
  return `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'W' : 'E'}`;
}
