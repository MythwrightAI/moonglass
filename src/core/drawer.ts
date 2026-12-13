// Drawers (decision 0011): a side menu or a sheet that comes in from an edge over the page, as plain values and pure
// rules. Which way it slides by presence (decision 0009) from the side it is on; the side it takes on a narrow screen;
// where the keyboard goes as it opens and closes, and only after it was open; how Tab is kept inside while it is
// modal; what dismisses it. `Drawers` keeps which one is open, registered by name like everything an app has, and the
// app gives each a command (`drawer.<id>`) with its key. The binding (`src/preact/drawer.tsx`) draws and listens.

import type { PresenceKind } from './presence.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';

/** The edge it comes in from: `bottom` is a sheet, as a phone has its menus. */
export type DrawerSide = 'left' | 'right' | 'bottom';
export const DRAWER_SIDES: readonly DrawerSide[] = ['left', 'right', 'bottom'];

/** A drawer an app registers: its name, where it is, how big, and whether the page behind it waits. */
export interface DrawerSpec extends Named {
  /** Its name, said to a screen reader and in its command (`Open or close the Menu`). */
  title: string;
  /** The edge it comes in from; `left` unless given. */
  side?: DrawerSide;
  /** The edge it comes in from on a narrow screen (a phone's `bottom`); its `side` where none is given. */
  narrowSide?: DrawerSide;
  /** Its width at the left or right, its height at the bottom, as CSS writes a length. */
  size?: string;
  /** Its key, which opens and closes it from anywhere (`alt+m`), in the built-in layer. */
  key?: string;
  /**
   * Modal (the default): a scrim covers the page, which no click reaches, and Tab stays inside. Not modal: the page
   * goes on being used beside it, and only Esc or its key closes it.
   */
  modal?: boolean;
  /** Whether a click on the scrim closes it (the default); a modal drawer that must be answered says false. */
  scrimCloses?: boolean;
}

/** Below this width, in CSS pixels, a screen is narrow and a drawer takes its `narrowSide`. */
export const NARROW_BELOW = 600;

/** The sizes a drawer takes where it says none: a column at the sides, a little more than half the screen below. */
export const DRAWER_SIZE: Readonly<Record<DrawerSide, string>> = { left: 'min(320px, 86vw)', right: 'min(360px, 90vw)', bottom: 'min(70vh, 560px)' };

/** The side it is drawn on, for the width of the screen. */
export function sideFor(spec: Pick<DrawerSpec, 'side' | 'narrowSide'>, width: number, below: number = NARROW_BELOW): DrawerSide {
  const side = spec.side ?? 'left';
  return width < below && spec.narrowSide ? spec.narrowSide : side;
}

/** The presence it comes and goes by: towards the middle from its edge. */
export function slideOf(side: DrawerSide): PresenceKind {
  return side === 'left' ? 'slide-right' : side === 'right' ? 'slide-left' : 'slide-up';
}

/** Where the keyboard is as a drawer opens or closes: in it, on the page's body (nowhere), or elsewhere. */
export type FocusAt = 'inside' | 'body' | 'elsewhere';

/**
 * Where the keyboard goes as `open` changes. Opening, into the drawer. Closing, back to what opened it, but only a
 * drawer that was open gives it back, and only from inside it or from nowhere: a page loading with its drawer shut
 * puts no ring on the button that opens it, and a person who clicked into the page meanwhile keeps their place.
 */
export function focusAfter(change: { open: boolean; wasOpen: boolean; at: FocusAt }): 'into' | 'back' | 'stay' {
  if (change.open) return change.wasOpen ? 'stay' : 'into';
  return change.wasOpen && change.at !== 'elsewhere' ? 'back' : 'stay';
}

/**
 * Where Tab goes inside a modal drawer of `count` things that take the keyboard, from the one at `at` (−1 for none of
 * them, the drawer itself): round from the last to the first, and with Shift from the first to the last. Null where
 * the browser's own step stays inside, and nothing need be done.
 */
export function trapStep(count: number, at: number, backwards: boolean): number | null {
  if (count === 0) return -1;
  if (at < 0) return backwards ? count - 1 : 0;
  if (backwards && at === 0) return count - 1;
  if (!backwards && at === count - 1) return 0;
  return null;
}

/** What may close a drawer: Esc, a click on its scrim, its key or its button again, or the app. */
export type Dismissal = 'escape' | 'scrim' | 'toggle' | 'app';

/** Whether it closes for a dismissal: always but a click on a scrim that does not close it (or there is none). */
export function closesOn(dismissal: Dismissal, spec: Pick<DrawerSpec, 'modal' | 'scrimCloses'>): boolean {
  if (dismissal !== 'scrim') return true;
  return spec.modal !== false && spec.scrimCloses !== false;
}

type Heard = () => void;

/**
 * The drawers an app has, by name, and which is open: one at a time, so opening one closes the one that was. Whoever
 * listens is told of each change, of the registry or of what is open.
 */
export class Drawers {
  readonly registry = new Registry<DrawerSpec>('drawers');
  private opened: string | null = null;
  private heard = new Set<Heard>();

  constructor() {
    this.registry.listen(() => {
      if (this.opened && !this.registry.has(this.opened)) this.opened = null;
      this.tell();
    });
  }

  add(spec: DrawerSpec): () => void {
    return this.registry.add(spec);
  }

  get(id: string): DrawerSpec | undefined {
    return this.registry.get(id);
  }

  list(): DrawerSpec[] {
    return this.registry.list();
  }

  /** The drawer open, or null. */
  get open(): string | null {
    return this.opened;
  }

  isOpen(id: string): boolean {
    return this.opened === id;
  }

  /** Opens a registered drawer, closing any other; false for a name not registered. */
  show(id: string): boolean {
    if (!this.registry.has(id)) return false;
    if (this.opened !== id) {
      this.opened = id;
      this.tell();
    }
    return true;
  }

  /** Closes the drawer open (or that one, if it is the one open) for a dismissal its spec allows; whether it closed. */
  hide(id: string | null = this.opened, dismissal: Dismissal = 'app'): boolean {
    if (!id || this.opened !== id) return false;
    if (!closesOn(dismissal, this.registry.get(id) ?? {})) return false;
    this.opened = null;
    this.tell();
    return true;
  }

  /** Opens it, or closes it if it is open. */
  toggle(id: string): boolean {
    return this.opened === id ? this.hide(id, 'toggle') : this.show(id);
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}
