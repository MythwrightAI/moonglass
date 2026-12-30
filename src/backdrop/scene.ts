// What a backdrop scene is (decision 0010): a preset an app hands the layer, built on whatever device the ladder gave,
// stepped and drawn in the app's frames at the pace the manners allow. Bubbles (`./bubbles/`) is the first; another
// scene (snow, dust in a light, a slow aurora) is one more object of this shape, with a painter for each rung it draws
// on and its own pure model in `src/core/`.

import type { Pace } from '../core/backdrop.ts';
import type { Rect } from '../core/flow.ts';
import type { Readout } from '../core/inspect.ts';
import type { Device } from '../gpu/types.ts';

/** The size a scene is drawn at: the viewport in CSS pixels, and the canvas's own pixels. */
export interface SceneSize {
  width: number;
  height: number;
  /** Canvas pixels to a CSS pixel. */
  ratio: number;
  pixelWidth: number;
  pixelHeight: number;
}

/** What a scene reports of itself, for an app's info line and the checks. */
export interface SceneStats {
  /** How many things it draws now (bubbles, droplets). */
  things: number;
  /** Anything else it says, by name. */
  [name: string]: number | string;
}

/** A scene built on a device. */
export interface SceneEngine {
  resize(size: SceneSize, pace: Pace): void;
  /** Moves on by `dt` seconds of the page's time at the pace allowed. */
  step(dt: number, pace: Pace): void;
  draw(pace: Pace): void;
  /**
   * The same scene with new options (a density, a speed): taken in place, the things there kept. False where it
   * cannot be, and the layer builds the scene again.
   */
  configure?(scene: BackdropScene): boolean;
  /**
   * Draws, then waits until the device has done the work, handing back how long that took in milliseconds: the GPU's
   * time and the wait for it, measured only when the layer is asked to measure.
   */
  measure?(pace: Pace): Promise<number>;
  /**
   * The thing at a point (CSS pixels), for the inspector (decision 0016): its readout, or null where there is none
   * or the point is over the page's content.
   */
  inspect?(x: number, y: number): Readout | null;
  /** The thing inspected, read again as it drifts; `ended` once it has popped or gone. */
  track?(id: number): Readout | null;
  /** The places it keeps clear as last read (the inspector's label keeps off them too). */
  clearRects?(): readonly Rect[];
  /** The page's content is animating for `ms`: read the places once it has come to rest, not while it moves. */
  holdClear?(ms: number): void;
  /** The places the scene keeps clear moved: read them again now, not at the next regular read. */
  clearChanged?(): void;
  /**
   * Whether nothing it draws moves as things stand (reduced motion took all that fell): the layer then draws it once, and
   * again only as something changes.
   */
  still?(pace: Pace): boolean;
  /** Drawn again while still as the places kept clear move (decision 0233): what stands there is drawn anew for them. */
  readonly redrawsCleared?: boolean;
  /** The view goes forward for a moment and comes to rest (decision 0233), where the scene has a view to take. */
  rush?(): void;
  /** Where a mouse is over the page, from its middle: -0.5 to 0.5 each way. */
  point?(x: number, y: number): void;
  /** Reads the places kept clear now and says whether a thing is in the room kept round them (a resting layer asks). */
  clearInside?(): boolean;
  stats(): SceneStats;
  /** The scene's own model, for a check (the bubbles' places). */
  probe?(): unknown;
  dispose(): void;
}

/** A backdrop scene: a name, its options, and how it is built on a device. */
export interface BackdropScene<Options = unknown> {
  readonly name: string;
  readonly options: Options;
  /** Builds it on a device; the ground colour is the page's background where the scene has none of its own. */
  build(device: Device, page: { ground: string }): SceneEngine;
  /** The same scene with other options (the layout tokens' density, speed and pops laid over its own: decision 0052). */
  remake?(options: Options): BackdropScene<Options>;
}
