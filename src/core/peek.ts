// A drawer per tab (decision 0058): the side peek. A tab may show one thing more at its right, beside what it shows,
// without leaving it: an order opened from a list, a dealer from an order. The peek belongs to its tab (another tab
// has its own, and each is kept while the other is shown), one thing at a time, with its own trail: a link followed
// inside the peek is a step of the peek's trail, Back and Forward go along it, and what the peek shows can be opened
// as a tab of its own. Pure: the trail and its steps. `Peeks` holds a trail for each tab and tells who listens.
//
// An opening may say its width (gap 95): what it shows is then that wide, within the `peek-width` token's bounds, and
// the token's width is the peek's otherwise. The width is kept with the address in the trail, so Back comes to it at
// the width it was opened at.

import { KIT_TOKENS, type NumberToken } from './tokens.ts';

/** What a tab's peek shows: the addresses it has walked, the one shown, and the widths its openings said. */
export interface Peek {
  trail: readonly string[];
  at: number;
  /** The width an address of the trail was opened at, where its opening said one; none where none did. */
  widths?: Readonly<Record<string, number>>;
}

/** The most steps a peek's trail keeps; the oldest are let go past it. */
export const PEEK_MOST = 20;

export const peekWidthToken = KIT_TOKENS.find((one) => one.id === 'peek-width') as NumberToken;

/** A width an opening says, held to the `peek-width` token's bounds and made whole; null where it is no number. */
export function peekWidthWithin(width: number): number | null {
  if (!Number.isFinite(width)) return null;
  return Math.round(Math.min(peekWidthToken.most ?? Infinity, Math.max(peekWidthToken.least ?? 0, width)));
}

/** The widths said for the addresses still in a trail, with one set or cleared for `address`; none where none is left. */
function widthsFor(trail: readonly string[], was: Peek['widths'], address: string, width: number | null): Peek['widths'] {
  const kept: Record<string, number> = {};
  for (const [one, wide] of Object.entries(was ?? {})) if (one !== address && trail.includes(one)) kept[one] = wide;
  if (width !== null && trail.includes(address)) kept[address] = width;
  return Object.keys(kept).length ? kept : undefined;
}

/** A peek with its widths, leaving the key off where there are none. */
function withWidths(trail: readonly string[], at: number, widths: Peek['widths']): Peek {
  return widths ? { trail, at, widths } : { trail, at };
}

/** What an opening of a peek may say of itself. */
export interface PeekOpening {
  /** Its width (gap 95), held to the `peek-width` token's bounds; none is the token's. */
  width?: number;
  /**
   * Where Back goes from it where nothing came before (gap 91): a peek opened by its address alone still has a way up
   * to its list, the first step of its trail. Said only of a peek's first opening; a step inside one has its trail.
   */
  up?: string;
}

/**
 * The peek showing `address`: the same where it shows it already at the width said, else a step after the one shown,
 * what was ahead let go. A first opening with `up` has that before it.
 */
export function peekOpen(peek: Peek | null, address: string, most: number = PEEK_MOST, how: PeekOpening = {}): Peek {
  const wide = how.width === undefined ? null : peekWidthWithin(how.width);
  if (!peek) {
    const trail = how.up && how.up !== address ? [how.up, address] : [address];
    return withWidths(trail, trail.length - 1, widthsFor(trail, undefined, address, wide));
  }
  if (peek.trail[peek.at] === address) {
    if ((peek.widths?.[address] ?? null) === wide) return peek;
    return withWidths(peek.trail, peek.at, widthsFor(peek.trail, peek.widths, address, wide));
  }
  const trail = [...peek.trail.slice(0, peek.at + 1), address];
  const over = Math.max(0, trail.length - most);
  const kept = trail.slice(over);
  return withWidths(kept, trail.length - 1 - over, widthsFor(kept, peek.widths, address, wide));
}

/** The width the address a peek shows was opened at, or null where its opening said none (the token's). */
export function peekWidth(peek: Peek | null): number | null {
  const shown = peekShown(peek);
  return (shown !== null && peek?.widths?.[shown]) || null;
}

/** Whether the peek can go a step back (`-1`) or on (`1`). */
export function canPeekStep(peek: Peek | null, way: -1 | 1): boolean {
  if (!peek) return false;
  const to = peek.at + way;
  return to >= 0 && to < peek.trail.length;
}

/** The peek a step back or on, or the same where there is none. */
export function peekStep(peek: Peek, way: -1 | 1): Peek {
  return canPeekStep(peek, way) ? withWidths(peek.trail, peek.at + way, peek.widths) : peek;
}

/** The address a peek shows, or null where it is shut. */
export function peekShown(peek: Peek | null): string | null {
  return peek ? (peek.trail[peek.at] ?? null) : null;
}

/** A peek whose addresses `gone` says are gone (a thing taken away) is walked back to the nearest left, or shut. */
export function peekWithout(peek: Peek, gone: (address: string) => boolean): Peek | null {
  const trail = peek.trail.filter((one) => !gone(one));
  if (!trail.length) return null;
  const before = peek.trail.slice(0, peek.at + 1).filter((one) => !gone(one)).length;
  return withWidths(trail, Math.max(0, before - 1), widthsFor(trail, peek.widths, '', null));
}

type Heard = (tab: string) => void;

/** Each tab's peek, by the tab's id: opened, walked, shut; whoever listens is told the tab that changed. */
export class Peeks {
  private by = new Map<string, Peek>();
  private heard = new Set<Heard>();
  private chosen: number | null = null;

  /** The width a person dragged a peek to, for every peek alike, or null where nobody has. */
  resized(): number | null {
    return this.chosen;
  }

  /**
   * Sets the width a person chose by dragging a peek's edge, within the `peek-width` token's bounds, for every peek
   * alike and over what an opening said; null lets go of it. The app keeps it where it likes (`listen` hears it).
   */
  resize(width: number | null): void {
    const next = width === null ? null : peekWidthWithin(width);
    if (next === this.chosen) return;
    this.chosen = next;
    for (const tab of this.by.keys()) this.tell(tab);
    if (this.by.size === 0) this.tell('');
  }

  /** The peek of a tab, or null where it is shut. */
  of(tab: string): Peek | null {
    return this.by.get(tab) ?? null;
  }

  /** The address a tab's peek shows, or null. */
  shown(tab: string): string | null {
    return peekShown(this.of(tab));
  }

  /** The width a person dragged peeks to, else the one the address a tab's peek shows was opened at; null for the token's. */
  width(tab: string): number | null {
    return this.chosen ?? peekWidth(this.of(tab));
  }

  /**
   * Shows an address in a tab's peek: opening it, or a step of its trail where it is open; `width` is this opening's
   * own, within the `peek-width` token's bounds (gap 95); `up`, where Back goes from a first opening (gap 91).
   */
  open(tab: string, address: string, how: PeekOpening = {}): void {
    const was = this.of(tab);
    const next = peekOpen(was, address, PEEK_MOST, how);
    if (next === was) return;
    this.by.set(tab, next);
    this.tell(tab);
  }

  /** A step back or on along a tab's peek; whether there was one. */
  step(tab: string, way: -1 | 1): boolean {
    const was = this.of(tab);
    if (!was || !canPeekStep(was, way)) return false;
    this.by.set(tab, peekStep(was, way));
    this.tell(tab);
    return true;
  }

  /** Shuts a tab's peek; whether it was open. */
  close(tab: string): boolean {
    if (!this.by.delete(tab)) return false;
    this.tell(tab);
    return true;
  }

  /** The tabs with a peek open. */
  tabs(): string[] {
    return [...this.by.keys()];
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(tab: string): void {
    for (const one of this.heard) one(tab);
  }
}
