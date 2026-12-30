// What is used of a whole, and what takes it (moonglass-138): storage, memory, graphics memory or a plan's limits, pure.
// The figures are the app's, and what they are of; here is how they are said, the bar in parts, the breakdown's lines,
// and the sums of freeing some of it.

import type { TreeLine, TreeNode } from './tree.ts';
import { linesOf } from './tree.ts';

/** How an amount is said: bytes as a person reads them unless the app says another way. */
export type AmountSaid = (amount: number) => string;

/** Bytes in plain units, three figures at most: `0 bytes`, `812 bytes`, `4.2 KB`, `340 MB`, `1.2 GB`, `2 TB`. */
export function bytesSaid(bytes: number): string {
  const size = Math.max(0, Math.round(bytes));
  if (size < 1024) return `${size} ${size === 1 ? 'byte' : 'bytes'}`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let [value, unit] = [size / 1024, 0];
  while (value >= 999.5 && unit < units.length - 1) [value, unit] = [value / 1024, unit + 1];
  const shown = value >= 99.5 ? Math.round(value) : value >= 9.95 ? Math.round(value * 10) / 10 : Math.round(value * 100) / 100;
  return `${Number(shown.toFixed(value >= 9.95 ? 1 : 1))} ${units[unit]}`;
}

/** A part of what is used. Its colour is its place in the app's list: give the list in one order, an empty part left in it. */
export interface AmountPart {
  id: string;
  name: string;
  /** With 0 it is not drawn, and keeps its place, so that the others keep their colours. */
  amount: number;
  /** Nothing of the app's, and nothing it can free (everything else on a disk): drawn quietly, after the app's own, and in no place among them. */
  others?: boolean;
}

/** A part as the bar draws it: where it begins and how wide it is, in shares of the whole. */
export interface AmountShare extends AmountPart {
  from: number;
  share: number;
  /** Which of the look's eight colours it has, by its place among the app's own parts as given, whatever its size; none for what is not the app's. */
  hue: number | null;
}

/**
 * The bar's parts side by side, the app's own by size and then what is not the app's, each at least `least` of the bar wide so that a small one is still seen
 * (the others give it up in their shares); and what is left of the whole. With no whole (nothing limits it) the parts fill it.
 */
export function sharesOf(parts: readonly AmountPart[], total: number | null, least = 0.006): { shares: AmountShare[]; used: number; left: number | null } {
  // The colours before anything is left out or sorted, so that a part keeps its own as sizes change (moonglass-431).
  let place = 0;
  const coloured = parts.map((one) => ({ ...one, hue: one.others ? null : (place++ % 8) + 1 }));
  const shown = coloured.filter((one) => one.amount > 0).sort((a, b) => Number(a.others ?? false) - Number(b.others ?? false) || b.amount - a.amount);
  const used = shown.reduce((sum, one) => sum + one.amount, 0);
  const whole = Math.max(total ?? used, used) || 1;
  const wide = shown.map((one) => Math.max(least, one.amount / whole));
  const over = wide.reduce((sum, one) => sum + one, 0) - used / whole;
  const giving = wide.filter((one) => one > least).reduce((sum, one) => sum + one, 0);
  let from = 0;
  const shares = shown.map((one, i) => {
    const share = wide[i]! > least && giving > 0 ? wide[i]! - (over * wide[i]!) / giving : wide[i]!;
    const at = { ...one, from, share };
    from += share;
    return at;
  });
  return { shares, used, left: total === null ? null : Math.max(0, total - used) };
}

export type AmountLevel = 'room' | 'near' | 'full';

/** How near the whole is to full: `near` from `warnAt` of it (nine tenths), `full` with nothing left. */
export function levelOf(used: number, total: number | null, warnAt = 0.9): AmountLevel {
  if (total === null || total <= 0) return 'room';
  return used >= total ? 'full' : used / total >= warnAt ? 'near' : 'room';
}

/** What a thing is to the person: theirs, made again if it is gone, or kept for a time. */
export type KeptSort = 'yours' | 'again' | 'while';
export const KEPT_SORTS: readonly KeptSort[] = ['yours', 'again', 'while'];
/** Their headings, which an app may word itself. */
export const SORTS_SAID: Readonly<Record<KeptSort, string>> = { yours: 'Yours', again: 'Can be made again', while: 'Kept for a time' };

/** Something that takes room, and what it is made of. Its amount is its parts' where it says none. */
export interface Kept {
  id: string;
  name: string;
  amount?: number;
  sort?: KeptSort;
  /** A few words after its name: when it goes, what it is. */
  said?: string;
  parts?: readonly Kept[];
}

export const amountOf = (one: Kept): number => one.amount ?? (one.parts ?? []).reduce((sum, part) => sum + amountOf(part), 0);

export interface KeptLine extends TreeLine {
  kept: Kept;
  amount: number;
}

/** A breakdown's lines as they show, each level the largest first, those inside an open one under it. */
export function keptLines(kept: readonly Kept[], open: ReadonlySet<string>): KeptLine[] {
  const known = new Map<string, Kept>();
  const nodes = (of: readonly Kept[]): TreeNode[] =>
    [...of]
      .sort((a, b) => amountOf(b) - amountOf(a) || a.name.localeCompare(b.name))
      .map((one) => {
        known.set(one.id, one);
        return { id: one.id, name: one.name, ...(one.parts?.length ? { children: nodes(one.parts) } : {}) };
      });
  return linesOf(nodes(kept), open).map((line) => ({ ...line, kept: known.get(line.node.id)!, amount: amountOf(known.get(line.node.id)!) }));
}

/** The breakdown under its sorts' headings, in their order; one group with no heading where nothing says a sort. */
export function bySort(kept: readonly Kept[]): { sort: KeptSort | null; kept: Kept[]; amount: number }[] {
  const groups = [...KEPT_SORTS, null].map((sort) => {
    const here = kept.filter((one) => (one.sort ?? null) === sort);
    return { sort, kept: here, amount: here.reduce((sum, one) => sum + amountOf(one), 0) };
  });
  return groups.filter((one) => one.kept.length > 0);
}

/** Something that may be freed: what comes back with it gone, and what it costs to make again. */
export interface FreeOffer {
  id: string;
  name: string;
  amount: number;
  /** What is lost or comes back, and what making it again takes, in the app's words. */
  said?: string;
  /** Ticked as the list opens. */
  ticked?: boolean;
}

/** How a freeing goes, as the app says it. */
export type Freeing =
  | { state: 'going'; done?: number; of?: number; said?: string }
  | { state: 'done'; freed: number; said?: string }
  | { state: 'refused'; why: string; freed?: number };

/** What the offers ticked come to. */
export const freedBy = (offers: readonly FreeOffer[], ticked: ReadonlySet<string>): number => offers.filter((one) => ticked.has(one.id)).reduce((sum, one) => sum + one.amount, 0);

/** When the figures were counted: not yet, now, at a time, or why they could not be. */
export type Counted = { state: 'never' } | { state: 'counting' } | { state: 'counted'; at: number } | { state: 'failed'; why: string };

/** How long ago something was, in plain words: `just now`, `5 min ago`, `3 h ago`, `2 days ago`. */
export function agoSaid(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
