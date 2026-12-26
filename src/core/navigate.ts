// Zoom, pan and drag, the same in every surface an editor has (decision 0005): a three.js viewport, a canvas, a page
// or a board in the DOM. This part is pure: a 2D view (where it looks and how near), zooming about a point, fitting
// a box, and the commands every app is given, bound in the built-in layer and acting on the surface the person is
// in. The controller that hears pointers, wheels and touches is `nav/controller.ts`.

/** A 2D view: the content point at the surface's top left corner, and how many surface pixels a content unit is. */
export interface View2D {
  x: number;
  y: number;
  scale: number;
}

export interface Zoomed {
  min: number;
  max: number;
}

/** The view zoomed by `factor` about `at` (surface pixels), so the content under `at` stays under it. */
export function zoomAbout(view: View2D, factor: number, at: { x: number; y: number }, limits: Zoomed = { min: 0.05, max: 40 }): View2D {
  const scale = Math.max(limits.min, Math.min(limits.max, view.scale * factor));
  const k = scale / view.scale;
  // The content point under `at` is view.x + at.x / view.scale; it stays there.
  const cx = view.x + at.x / view.scale;
  const cy = view.y + at.y / view.scale;
  return k === 1 ? view : { x: cx - at.x / scale, y: cy - at.y / scale, scale };
}

/** The view moved by `dx`, `dy` surface pixels (a drag to the right moves the content right). */
export function panBy(view: View2D, dx: number, dy: number): View2D {
  return { ...view, x: view.x - dx / view.scale, y: view.y - dy / view.scale };
}

/** The view that shows `box` (content units) whole in a surface `width` by `height`, with `margin` pixels around. */
export function fitBox(box: { x: number; y: number; width: number; height: number }, width: number, height: number, margin = 24, limits: Zoomed = { min: 0.05, max: 40 }): View2D {
  const scale = Math.max(limits.min, Math.min(limits.max, Math.min((width - 2 * margin) / Math.max(1e-9, box.width), (height - 2 * margin) / Math.max(1e-9, box.height))));
  return { x: box.x + box.width / 2 - width / 2 / scale, y: box.y + box.height / 2 - height / 2 / scale, scale };
}

/** The view at 100%, keeping what is at the surface's centre there. */
export function actualSize(view: View2D, width: number, height: number): View2D {
  return zoomAbout(view, 1 / view.scale, { x: width / 2, y: height / 2 }, { min: 1, max: 1 });
}

/** A surface point in content units, and back. */
export const toContent = (view: View2D, x: number, y: number) => ({ x: view.x + x / view.scale, y: view.y + y / view.scale });
export const toSurface = (view: View2D, x: number, y: number) => ({ x: (x - view.x) * view.scale, y: (y - view.y) * view.scale });

/** How much one wheel notch, key press or pinch zooms. */
export const ZOOM_STEP = 1.2;
/** How far an arrow key pans, in surface pixels; Shift pans this many times as far. */
export const PAN_STEP = 40;
export const FAR = 10;

/** The zoom a wheel's `deltaY` asks for (a pinch on a trackpad comes as a wheel with Ctrl held, in small deltas). */
export function wheelZoom(deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-pixels * 0.0022);
}

/**
 * What a surface does when navigated. Each is told in surface pixels; a surface leaves out what it cannot do (a 3D
 * view has no 100%, a page no selection to drag), and the commands that need it do nothing there.
 */
export interface NavTarget {
  /** Zooms by `factor` about `at` (surface pixels; its centre where none is given). */
  zoomBy(factor: number, at?: { x: number; y: number }): void;
  panBy(dx: number, dy: number): void;
  fit(): void;
  actualSize?(): void;
  /** Keyboard access to a board and its pages. */
  boardKey?(action: 'enter' | 'back' | 'clear' | 'leave' | 'next' | 'previous'): boolean;
  /** Frames what is selected. */
  frameSelection?(): void;
  /** Moves what is selected by `dx`, `dy` surface pixels; `false` where nothing is selected that moves. */
  nudge?(dx: number, dy: number): boolean;
  /** A drag of what is under `at` begins: `false` where nothing there moves (then the pointer pans or orbits). */
  dragStart?(at: { x: number; y: number }): boolean;
  dragMove?(dx: number, dy: number): void;
  dragEnd?(): void;
  /** The drag is called off (Esc): what moved goes back. */
  dragCancel?(): void;
}

/** The surface the person is in: the last one they pointed at or gave the keyboard to. */
export class Navigation {
  private targets = new Map<object, NavTarget>();
  private chosen: NavTarget | null = null;

  get active(): NavTarget | null {
    return this.chosen;
  }

  /** Registers a surface by a key of its own (its element); the function handed back takes it away. */
  add(key: object, target: NavTarget): () => void {
    this.targets.set(key, target);
    return () => {
      if (this.targets.get(key) === target) this.targets.delete(key);
      if (this.chosen === target) this.chosen = null;
    };
  }

  /** The person is now in the surface of `key`. */
  enter(key: object): void {
    this.chosen = this.targets.get(key) ?? this.chosen;
  }
}

/** The navigation commands every app is given, and their keys, in the context `navigable`. */
export const NAV_COMMANDS: readonly { id: string; name: string; keys: string[]; act: (target: NavTarget) => boolean | void }[] = [
  { id: 'nav.zoom-in', name: 'Zoom in', keys: ['mod+=', 'mod+plus', '='], act: (t) => t.zoomBy(ZOOM_STEP) },
  { id: 'nav.zoom-out', name: 'Zoom out', keys: ['mod+-', '-'], act: (t) => t.zoomBy(1 / ZOOM_STEP) },
  { id: 'nav.fit', name: 'Zoom to fit', keys: ['0', '!'], act: (t) => t.fit() },
  { id: 'nav.actual', name: 'Zoom to 100%', keys: ['1'], act: (t) => (t.actualSize ? t.actualSize() : false) },
  { id: 'nav.frame', name: 'Frame the selection', keys: ['f'], act: (t) => (t.frameSelection ? t.frameSelection() : false) },
  ...(['left', 'right', 'up', 'down'] as const).flatMap((way) => {
    const [dx, dy] = ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const)[way];
    const name = way[0]!.toUpperCase() + way.slice(1);
    // Arrows nudge what is selected where something moves, and pan where nothing does; Alt and an arrow always pans.
    const move = (t: NavTarget, far: number) => (t.nudge?.(dx * far, dy * far) ? true : t.panBy(-dx * PAN_STEP * far, -dy * PAN_STEP * far));
    return [
      { id: `nav.${way}`, name: `Nudge the selection or pan ${way}`, keys: [way], act: (t: NavTarget) => move(t, 1) },
      { id: `nav.${way}.far`, name: `Nudge the selection or pan ${way}, ten times`, keys: [`shift+${way}`], act: (t: NavTarget) => move(t, FAR) },
      { id: `nav.pan.${way}`, name: `Pan ${name.toLowerCase()}`, keys: [`alt+${way}`], act: (t: NavTarget) => t.panBy(-dx * PAN_STEP, -dy * PAN_STEP) },
    ];
  }),
];
