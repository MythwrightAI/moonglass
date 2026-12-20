// What the app holds and what may be done to it, with no page in it, so that a test can hold it. The panels read it and
// hear it change; every change goes through `change`, so it can be undone and is kept.

import { History } from '__KIT__/src/core/history.ts';
import type { Kept } from '__KIT__/src/core/kept.ts';

export interface Item {
  id: string;
  name: string;
  count: number;
  /** Fewer than this is low. */
  least: number;
}

const FIRST: Item[] = [
  { id: 'bolts', name: 'Bolts, M8', count: 240, least: 100 },
  { id: 'gloves', name: 'Gloves, large', count: 6, least: 20 },
  { id: 'filters', name: 'Filters for the paint booth, the fine ones', count: 14, least: 10 },
];

export const isLow = (one: Item): boolean => one.count < one.least;

/** Items read from text that was kept or opened; a sentence where it is not such a text. */
export function itemsRead(text: string): Item[] | string {
  try {
    const list: unknown = JSON.parse(text);
    if (Array.isArray(list) && list.every((one) => typeof one?.id === 'string' && typeof one.name === 'string' && Number.isFinite(one.count) && Number.isFinite(one.least))) return list as Item[];
  } catch {
    /* said below */
  }
  return 'That is no list of items: choose a file saved from here.';
}

const KEY = '__name__.items';
const CHOSEN = '__name__.chosen';

export class Work {
  /** The item open beside the list. */
  chosen: string | null = null;
  private steps: History<readonly Item[]>;
  private readonly store: Kept;
  private heard = new Set<() => void>();

  readonly dispose: () => void;

  constructor(store: Kept) {
    this.store = store;
    const was = store.read(KEY);
    const read = was ? itemsRead(was) : FIRST;
    this.steps = new History<readonly Item[]>(typeof read === 'string' ? FIRST : read);
    this.chosen = store.read(CHOSEN);
    if (!this.one) this.chosen = this.items[0]?.id ?? null;
    this.dispose = store.listen?.((key, value) => {
      if (key === CHOSEN && (!value || this.items.some(item => item.id === value))) {
        this.chosen = value || null;
        this.tell();
      }
      if (key !== KEY) return;
      const items = itemsRead(value);
      if (typeof items === 'string') return;
      // Undo must never put an older window's snapshot back over a newer edit.
      this.steps = new History<readonly Item[]>(items);
      if (!this.one) this.chosen = items[0]?.id ?? null;
      this.tell();
    }) ?? (() => {});
  }

  get items(): readonly Item[] {
    return this.steps.now;
  }

  get one(): Item | null {
    return this.items.find((one) => one.id === this.chosen) ?? null;
  }

  listen = (heard: () => void): (() => void) => (this.heard.add(heard), () => void this.heard.delete(heard));

  choose(id: string | null): void {
    this.chosen = id;
    this.store.write(CHOSEN, id ?? '');
    this.tell();
  }

  /** The items as they are to be, and what was done, as Undo says it. */
  change(items: readonly Item[], what: string): void {
    this.steps.push(items, what);
    this.save();
  }

  set(id: string, next: Partial<Item>, what = 'Change an item'): void {
    this.change(this.items.map((one) => (one.id === id ? { ...one, ...next } : one)), what);
  }

  add(): void {
    const id = crypto.randomUUID();
    this.chosen = id;
    this.change([...this.items, { id, name: '', count: 0, least: 1 }], 'Add an item');
  }

  remove(id: string): void {
    this.change(this.items.filter((one) => one.id !== id), 'Remove an item');
  }

  /** Whether there was a step to go back (or on) to. */
  undo(back = true): boolean {
    const went = back ? this.steps.undo() : this.steps.redo();
    if (went) this.save();
    return went !== null;
  }

  private save(): void {
    if (!this.one) this.chosen = this.items[0]?.id ?? null;
    this.store.write(KEY, JSON.stringify(this.items));
    this.choose(this.chosen);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }
}
