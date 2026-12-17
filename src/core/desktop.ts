// The desktop window (decision 0049): what a moon glass app knows of `moonglass-window` when it runs in one, as
// plain values and pure functions. The window tells the page what it is before the page's own script runs
// (`window.moonglassDesktop`), hears what the page asks by its `ask`, which no page in a frame has, and tells the
// page how it is by an event (`moonglass-desktop`). In a browser there is none of it: `isDesktop()` is false and
// nothing of the desktop's is drawn. `src/desktop/chrome.ts` is the part that draws.

/** Who draws the top of the window: the page (`page`), the page under the system's buttons in its corner
 * (`overlay`, macOS), or the system, title bar and all (`system`). */
export type Frame = 'page' | 'overlay' | 'system';
export type Platform = 'windows' | 'linux' | 'macos';
export type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export const EDGES: readonly Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** Room the system's own things take at the window's edges, in the page's pixels. */
export interface Safe {
  top: number;
  left: number;
  right: number;
}

/** How the window is now. */
export interface WindowState {
  maximized: boolean;
  fullscreen: boolean;
  focused: boolean;
}

/** What the window says it is. */
export interface DesktopInfo {
  frame: Frame;
  platform: Platform;
  /** The app's id, which the window keeps its place and storage by. */
  id: string;
  /** The window program's version. */
  version: string;
  safe: Safe;
  state: WindowState;
}

/** Where a file the page saves goes: the system's Downloads folder, or where the system's dialog asks (moonglass-156). */
export type Saving = 'downloads' | 'ask';

/** What the page may ask of the window; anything else is ignored there. */
export type Ask = 'drag' | 'minimize' | 'maximize' | 'close' | 'state' | { resize: Edge } | { chrome: boolean } | { save: Saving };

/** The event the window tells the page by. */
export const DESKTOP_EVENT = 'moonglass-desktop';

const FRAMES: readonly Frame[] = ['page', 'overlay', 'system'];
const PLATFORMS: readonly Platform[] = ['windows', 'linux', 'macos'];

const number = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0);

function safeOf(value: unknown): Safe {
  const safe = (value ?? {}) as Record<string, unknown>;
  return { top: number(safe.top), left: number(safe.left), right: number(safe.right) };
}

function stateOf(value: unknown): WindowState {
  const state = (value ?? {}) as Record<string, unknown>;
  return { maximized: state.maximized === true, fullscreen: state.fullscreen === true, focused: state.focused !== false };
}

/**
 * The window a page runs in, read from its global object: `null` in a browser, or where what is there is not the
 * window's (no way to ask it, or a frame it does not say).
 */
export function desktopOf(global: unknown): DesktopInfo | null {
  const scope = (global ?? {}) as { moonglassDesktop?: unknown };
  const told = scope.moonglassDesktop as Record<string, unknown> | undefined;
  if (!told || typeof told !== 'object' || typeof told.ask !== 'function') return null;
  const frame = told.frame as Frame;
  if (!FRAMES.includes(frame)) return null;
  const platform = PLATFORMS.includes(told.platform as Platform) ? (told.platform as Platform) : 'linux';
  return {
    frame,
    platform,
    id: typeof told.id === 'string' ? told.id : '',
    version: typeof told.version === 'string' ? told.version : '',
    safe: safeOf(told.safe),
    state: stateOf(told.state),
  };
}

/** Whether the page runs in moon glass's desktop window. */
export function isDesktop(global: unknown = globalThis): boolean {
  return desktopOf(global) !== null;
}

/** Asks the window something; nothing in a browser. */
export function askWindow(ask: Ask, global: unknown = globalThis): void {
  if (!isDesktop(global)) return;
  (global as { moonglassDesktop: { ask(ask: Ask): void } }).moonglassDesktop.ask(ask);
}

/**
 * Tells the window where a file the page saves goes from now on, as the person chose in the app's settings: `ask` has
 * the system's dialog ask where each goes, `downloads` puts each in Downloads. Nothing in a browser, where the browser's
 * own setting holds.
 */
export function askWhereToSave(saving: Saving, global: unknown = globalThis): void {
  askWindow({ save: saving }, global);
}

/** What the palette offers of the window, so the keyboard has its buttons, which are no stops of the page's Tab. */
export const WINDOW_COMMANDS: readonly { id: string; name: string; ask: Ask }[] = [
  { id: 'window.minimize', name: 'Minimise the window', ask: 'minimize' },
  { id: 'window.maximize', name: 'Maximise or restore the window', ask: 'maximize' },
  { id: 'window.close', name: 'Close the window', ask: 'close' },
];

/** What the window told by its event, laid over what was known. */
export function told(info: DesktopInfo, detail: unknown): DesktopInfo {
  const said = (detail ?? {}) as Record<string, unknown>;
  return {
    ...info,
    frame: FRAMES.includes(said.frame as Frame) ? (said.frame as Frame) : info.frame,
    safe: said.safe === undefined ? info.safe : safeOf(said.safe),
    state: stateOf({ ...info.state, ...said }),
  };
}

/** What may be pressed in a drag region without moving the window: the things a person presses or types in. */
export const NOT_DRAGGED = 'button, a, input, textarea, select, label, summary, [contenteditable], [role="button"], [role="tab"], [data-no-drag]';

/**
 * What a press in the top of the window asks: a drag, or a second press of a double click a maximise, as on any
 * title bar; nothing where the press is not the primary button, is on something that is pressed for itself, is
 * outside a drag region, or the system draws the bar.
 */
export function pressAsk(frame: Frame, press: { button: number; clicks: number; inRegion: boolean; onControl: boolean }): Ask | null {
  if (frame === 'system' || press.button !== 0 || !press.inRegion || press.onControl) return null;
  return press.clicks === 2 ? 'maximize' : press.clicks === 1 ? 'drag' : null;
}

/** What the chrome draws: the window's buttons, the edges it is resized by, and the room it leaves at its sides. */
export interface ChromeLayout {
  buttons: boolean;
  edges: readonly Edge[];
  insetLeft: number;
  insetRight: number;
}

/**
 * The chrome for a window: buttons and edges only where the page draws the whole top (on macOS the system's
 * buttons stay, in the corner it keeps); no edges on a window that fills its screen; the system's room at the sides.
 */
export function chromeLayout(info: DesktopInfo | null, wantButtons = true): ChromeLayout {
  if (!info || info.frame === 'system') return { buttons: false, edges: [], insetLeft: 0, insetRight: 0 };
  const own = info.frame === 'page';
  const filling = info.state.maximized || info.state.fullscreen;
  return {
    buttons: own && wantButtons && !info.state.fullscreen,
    edges: own && !filling ? EDGES : [],
    insetLeft: info.state.fullscreen ? 0 : info.safe.left,
    insetRight: info.state.fullscreen ? 0 : info.safe.right,
  };
}

/** The window's buttons, in the order drawn, with what each says and asks. */
export function windowButtons(state: WindowState): { ask: Ask; label: string; kind: 'minimize' | 'maximize' | 'restore' | 'close' }[] {
  return [
    { ask: 'minimize', label: 'Minimise', kind: 'minimize' },
    { ask: 'maximize', label: state.maximized ? 'Restore' : 'Maximise', kind: state.maximized ? 'restore' : 'maximize' },
    { ask: 'close', label: 'Close', kind: 'close' },
  ];
}
