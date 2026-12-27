// A view's parts opened from outside its bar (gap 102): an app's own Settings opens the editor a table's views draw in
// their bar (Property visibility, Filter, Sort, Group) under a line of its own, on the same view and its draft, so what
// is chosen there is a chip under the view at once. `TableViews` takes a `ViewEditing` and answers it while it shows;
// the app keeps the handle. By the same handle an app begins a new row from a button of its own (moonglass-225). And how many of a view's properties are shown, as Mythwright's Settings say it.

import type { Field } from './windowed.ts';
import type { View } from './views.ts';

/** A part of a view a person edits: which properties show, its filter, its sorts, what groups its rows. */
export type ViewPart = 'properties' | 'filter' | 'sort' | 'group' | 'pages';
export const VIEW_PARTS: readonly ViewPart[] = ['properties', 'filter', 'sort', 'group', 'pages'];

type Opener = (part: ViewPart, anchor: Element | null, byKeys: boolean) => boolean;

/** The handle an app opens a table's view parts and begins a new row by; `TableViews` and `TableView` answer it while they show. */
export class ViewEditing {
  private opener: Opener | null = null;
  private adder: (() => boolean) | null = null;

  /** Used by `TableViews`: what opens a part, until what is handed back is called. */
  attach(opener: Opener): () => void {
    this.opener = opener;
    return () => {
      if (this.opener === opener) this.opener = null;
    };
  }

  /** Opens `part` of the view shown, under `anchor` (a settings line) or in the bar where none: false where no views show. */
  open(part: ViewPart, anchor: Element | null = null, byKeys = false): boolean {
    return this.opener ? this.opener(part, anchor, byKeys) : false;
  }

  /** Used by `TableView`: what begins its new row, until what is handed back is called. */
  attachRows(adder: () => boolean): () => void {
    this.adder = adder;
    return () => {
      if (this.adder === adder) this.adder = null;
    };
  }

  /**
   * Begins a new row in the table shown, in sight and with the keyboard in its first box; one begun already has the keyboard
   * again. False where nothing can be begun: a view with no lines, a source that takes no row, or rows that could not be read.
   */
  addRow(): boolean {
    return this.adder ? this.adder() : false;
  }

  /** Whether views are showing to answer. */
  get showing(): boolean {
    return this.opener !== null;
  }
}

/**
 * How many of a view's properties are shown, of how many: every column but the one each row is known by (its title, the
 * first in the view's order), which is always shown; the table's own columns an app gives as fields (when a row was
 * made, who made it) count as any. Mythwright says "0 of 4 shown" for a table of one field and its four stamps hidden.
 */
export function propertiesShown(fields: readonly Field[], view: Pick<View, 'hidden' | 'order'>): { shown: number; total: number } {
  const order = view.order ?? [];
  const placed = [...fields].sort((a, b) => {
    const x = order.indexOf(a.id);
    const y = order.indexOf(b.id);
    return (x < 0 ? order.length + fields.indexOf(a) : x) - (y < 0 ? order.length + fields.indexOf(b) : y);
  });
  const rest = placed.slice(1);
  const hidden = new Set(view.hidden ?? []);
  return { shown: rest.filter((one) => !hidden.has(one.id)).length, total: rest.length };
}

/** How many are shown, as a settings line says it: "2 of 5 shown". */
export const shownSaid = ({ shown, total }: { shown: number; total: number }) => `${shown} of ${total} shown`;
