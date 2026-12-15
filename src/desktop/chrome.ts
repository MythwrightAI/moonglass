// The frame's desktop chrome (decision 0049): what a moon glass app draws of the window's top when it runs in
// `moonglass-window`, with no framework, so any app can use it.
//
//   const chrome = desktopChrome();          // the buttons in a corner of their own, top right
//   desktopChrome({ buttons: endOfMyBar });  // or at the end of the app's own bar
//
// It claims the window's top for the page (the window drops the system's title bar and remembers it did), makes
// every element marked `data-drag-region` move the window as a title bar does (a double click maximises), draws the
// window's three buttons where the page draws the whole top (Windows and Linux; on macOS the system's stay in their
// corner and the page is told the room they take), and the edges the window is resized by where it has no frame of
// the system's. It sets on the root `data-desktop-chrome`, `data-desktop-frame`, `data-desktop-platform` and
// `data-desktop-maximized`, and the CSS variables `--mg-desktop-safe-left` and `--mg-desktop-safe-right`.
//
// In a browser it draws nothing, sets nothing and listens to nothing: `info` is null.

import { askMessage, chromeLayout, desktopOf, DESKTOP_EVENT, NOT_DRAGGED, pressAsk, told, windowButtons } from '../core/desktop.ts';
import type { Ask, DesktopInfo } from '../core/desktop.ts';
import { tooltip } from '../core/tooltip.ts';

export interface ChromeOptions {
  /** Where the window's buttons go: an element at the end of the app's bar; else a corner of their own at the
   * window's top right; `false` for none (the app draws its own, asking with `ask`). */
  buttons?: HTMLElement | false;
  /** Whether the page draws the window's top (the default); `false` keeps the system's title bar, the drag regions
   * and safe areas still kept. */
  claim?: boolean;
  /** The window the page is in; this one, unless a test gives another. */
  global?: Window & typeof globalThis;
}

export interface DesktopChrome {
  /** The window as it is now, or null in a browser. */
  readonly info: DesktopInfo | null;
  /** Asks the window something; nothing in a browser. */
  ask(what: Ask): void;
  /** Hears each change of the window; returns what stops it. */
  listen(heard: (info: DesktopInfo) => void): () => void;
  /** Takes everything away, and gives the window's top back to the system where it was claimed. */
  dispose(): void;
}

/** A window button's glyph, made as elements (never markup): a 12 px path in the button's ink. */
function glyph(doc: Document, path: string): SVGSVGElement {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({ width: '12', height: '12', viewBox: '0 0 12 12', 'aria-hidden': 'true' })) svg.setAttribute(name, value);
  const line = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const [name, value] of Object.entries({ d: path, fill: 'none', stroke: 'currentColor', 'stroke-width': '1' })) line.setAttribute(name, value);
  svg.append(line);
  return svg;
}

const GLYPHS: Record<'minimize' | 'maximize' | 'restore' | 'close', string> = {
  minimize: 'M2 6.5h8',
  maximize: 'M2.5 2.5h7v7h-7z',
  restore: 'M2.5 4.5h5v5h-5zM4.5 4.5v-2h5v5h-2',
  close: 'M2.5 2.5l7 7M9.5 2.5l-7 7',
};

const inert = (info: DesktopInfo | null): DesktopChrome => ({ info, ask() {}, listen: () => () => {}, dispose() {} });

/** The desktop chrome of the page; in a browser, nothing. One at a time: a second while one is up is inert. */
export function desktopChrome(options: ChromeOptions = {}): DesktopChrome {
  const win = options.global ?? (typeof window === 'undefined' ? undefined : window);
  let info = desktopOf(win);
  if (!win || !info) return inert(null);
  const doc = win.document;
  const root = doc.documentElement;
  if (root.hasAttribute('data-desktop-chrome')) return inert(info);
  const ipc = (win as unknown as { ipc: { postMessage(message: string): void } }).ipc;
  const ask = (what: Ask) => ipc.postMessage(askMessage(what));
  const claim = options.claim !== false;
  const heard = new Set<(info: DesktopInfo) => void>();

  root.setAttribute('data-desktop-chrome', '');
  const corner = options.buttons === undefined ? doc.createElement('div') : null;
  if (corner) {
    corner.className = 'mg-window-corner';
    doc.body.append(corner);
  }
  const host = options.buttons === false ? null : (options.buttons ?? corner);
  const buttons = doc.createElement('div');
  buttons.className = 'mg-window-buttons';
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', 'Window');
  host?.append(buttons);
  const edges = doc.createElement('div');
  edges.className = 'mg-window-edges';
  doc.body.append(edges);

  const draw = () => {
    const layout = chromeLayout(info, host !== null);
    root.setAttribute('data-desktop-frame', info!.frame);
    root.setAttribute('data-desktop-platform', info!.platform);
    root.toggleAttribute('data-desktop-maximized', info!.state.maximized);
    root.style.setProperty('--mg-desktop-safe-left', `${layout.insetLeft}px`);
    root.style.setProperty('--mg-desktop-safe-right', `${layout.insetRight}px`);
    buttons.hidden = !layout.buttons;
    if (corner) corner.hidden = !layout.buttons;
    buttons.replaceChildren(
      ...(layout.buttons ? windowButtons(info!.state) : []).map((one) => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = `mg-window-button mg-window-${one.kind}`;
        button.setAttribute('aria-label', one.label);
        // The window's, as a title bar's are: pressed by the pointer and named for a screen reader, but no stop of the
        // page's Tab, nor taking the keyboard from what has it (moonglass-136); the keys have the palette's commands.
        button.tabIndex = -1;
        button.addEventListener('mousedown', (event) => event.preventDefault());
        for (const [name, value] of Object.entries(tooltip(one.label))) button.setAttribute(name, value);
        button.append(glyph(doc, GLYPHS[one.kind]));
        button.addEventListener('click', () => ask(one.ask));
        return button;
      }),
    );
    edges.replaceChildren(
      ...layout.edges.map((edge) => {
        const strip = doc.createElement('div');
        strip.className = 'mg-window-edge';
        strip.dataset.edge = edge;
        strip.addEventListener('mousedown', (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          ask({ resize: edge });
        });
        return strip;
      }),
    );
  };

  const pressed = (event: MouseEvent) => {
    const target = event.target instanceof win.Element ? event.target : null;
    const region = target?.closest('[data-drag-region]');
    const control = target?.closest(NOT_DRAGGED);
    // A control inside the region is the control's; one that holds the whole region is not in it.
    const onControl = Boolean(control && region && region.contains(control));
    const asked = pressAsk(info!.frame, { button: event.button, clicks: event.detail, inRegion: Boolean(region), onControl });
    if (!asked) return;
    // A drag must begin before the browser starts choosing text under the pointer.
    if (asked === 'drag') event.preventDefault();
    ask(asked);
  };
  const changed = (event: Event) => {
    info = told(info!, (event as CustomEvent).detail);
    draw();
    for (const one of heard) one(info);
  };
  doc.addEventListener('mousedown', pressed);
  win.addEventListener(DESKTOP_EVENT, changed);
  draw();
  if (claim) ask({ chrome: true });
  ask('state');

  return {
    get info() {
      return info;
    },
    ask,
    listen(one) {
      heard.add(one);
      return () => heard.delete(one);
    },
    dispose() {
      doc.removeEventListener('mousedown', pressed);
      win.removeEventListener(DESKTOP_EVENT, changed);
      buttons.remove();
      corner?.remove();
      edges.remove();
      for (const name of ['data-desktop-chrome', 'data-desktop-frame', 'data-desktop-platform', 'data-desktop-maximized']) root.removeAttribute(name);
      root.style.removeProperty('--mg-desktop-safe-left');
      root.style.removeProperty('--mg-desktop-safe-right');
      heard.clear();
      if (claim) ask({ chrome: false });
    },
  };
}
