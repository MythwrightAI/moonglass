// Dialogs (decision 0023): a sheet over the page, one at a time, registered by name like a drawer, with its command
// (`dialog.<id>`) and key, and sections registered into it by name (a Help and settings dialog with Settings, Keyboard
// shortcuts and About, each added by whoever has one), listed down its left. Plain values and pure rules; the binding
// (`src/preact/dialog.tsx`) draws it. Where the keyboard goes and how Tab is kept inside are the drawer's rules
// (`focusAfter`, `trapStep` in `drawer.ts`).

import type { Named } from './registry.ts';
import { Registry } from './registry.ts';

/** A dialog an app registers: its name, its key, its size, and whether a click beside it closes it. */
export interface DialogSpec extends Named {
  /** Its name, said to a screen reader, at its head and in its command (`Open or close Help and settings`). */
  title: string;
  /** Its key, which opens and closes it from anywhere (`f1`, `alt+,`), in the built-in layer. */
  key?: string;
  /** How wide it is: `small` for a question, `medium` (the default), `large` for a dialog with sections. */
  size?: 'small' | 'medium' | 'large';
  /** Its width in pixels, where the app sets it rather than its size (gap 98). */
  width?: number;
  /** Whether a click on the scrim closes it (the default). */
  scrimCloses?: boolean;
}

/** A section of a dialog: its name in the list, where it stands, and what it draws (the binding's to say what). */
export interface DialogSection extends Named {
  title: string;
  /** What it draws, called each time it is drawn. */
  body: () => unknown;
  /** Where it stands in the list: lower first; those with none after, in the order added. */
  order?: number;
  /** The heading it is listed under on a settings page (gap 57); those with none stand alone where they come. */
  group?: string;
  /** The kit's glyph drawn before its name in a settings page's list (gap 57). */
  glyph?: string;
  /**
   * The app's own mark before its name in a settings page's list, where the kit's set has none (gap 196): a path on a
   * 24-unit square, or the app's drawing. It stands in for `glyph`.
   */
  mark?: string | (() => unknown);
  /** Its main action, drawn at the right of its title on a settings page (Add a secret, gap 57). */
  action?: { label: string; run: () => void; glyph?: string };
  /** Words beside its title on a settings page, in the dim ink (gap 197: what agents and scripts sign in with). */
  said?: string;
  /**
   * A section of several panels on a page (gap 198): each boxed under its own head of a title, words and an action, 20 px
   * apart, in place of the one box of `title` over `body`.
   */
  panels?: readonly SectionPanel[];
}

/** One panel of a section of several. */
export interface SectionPanel {
  id: string;
  title: string;
  said?: string;
  action?: { label: string; run: () => void; glyph?: string };
  body: () => unknown;
}

/** A settings page's list: each group under its heading, in the order its first section comes; a section of none alone. */
export function sectionGroups<T extends { group?: string }>(sections: readonly T[]): { group: string | null; sections: T[] }[] {
  const groups: { group: string | null; sections: T[] }[] = [];
  for (const one of sections) {
    const named = one.group ?? null;
    const had = named === null ? undefined : groups.find((each) => each.group === named);
    if (had) had.sections.push(one);
    else groups.push({ group: named, sections: [one] });
  }
  return groups;
}

/** The sections as their list draws them, group by group: the order ↑ and ↓ go along. */
export function sectionsListed<T extends { group?: string }>(sections: readonly T[]): T[] {
  return sectionGroups(sections).flatMap((one) => one.sections);
}

/** The sections in the order they are listed: by `order`, then as added. */
export function sectionsInOrder(sections: readonly DialogSection[]): DialogSection[] {
  return sections.map((one, i) => ({ one, i })).sort((a, b) => (a.one.order ?? Infinity) - (b.one.order ?? Infinity) || a.i - b.i).map(({ one }) => one);
}

/** The section the keys go to in a list of `count` from the one at `at`: ↑ ↓ along it (not round), Home and End. */
export function sectionStep(count: number, at: number, key: string): number | null {
  if (!count) return null;
  if (key === 'ArrowDown') return Math.min(count - 1, at + 1);
  if (key === 'ArrowUp') return Math.max(0, at - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** The section shown of `sections`: the one asked for where it is one of them, else the first; null where there are none. */
export function sectionChosen<T extends { id: string }>(sections: readonly T[], asked: string | null | undefined): T | null {
  return sections.find((one) => one.id === asked) ?? sections[0] ?? null;
}

/**
 * A settings page's address for a section (decision 0060): the page's own for its first section, else the section's
 * under it (`/settings/keys`), so each section can be linked to and Back goes along them.
 */
export function sectionAddress(base: string, sections: readonly { id: string }[], id: string): string {
  return sections[0]?.id === id || !sections.some((one) => one.id === id) ? base : `${base.replace(/\/$/, '')}/${encodeURIComponent(id)}`;
}

/** What may close a dialog: Esc, a click on its scrim, its key or its close button, or the app. */
export type DialogDismissal = 'escape' | 'scrim' | 'toggle' | 'app';

type Heard = () => void;

/** The dialogs an app has, by name, their sections, and which is open (one at a time) at which section. */
export class Dialogs {
  readonly registry = new Registry<DialogSpec>('dialogs');
  private sections = new Map<string, DialogSection[]>();
  private opened: string | null = null;
  private at: string | null = null;
  private heard = new Set<Heard>();

  constructor() {
    this.registry.listen(() => {
      if (this.opened && !this.registry.has(this.opened)) this.opened = null;
      this.tell();
    });
  }

  add(spec: DialogSpec): () => void {
    return this.registry.add(spec);
  }

  get(id: string): DialogSpec | undefined {
    return this.registry.get(id);
  }

  list(): DialogSpec[] {
    return this.registry.list();
  }

  /** Adds a section to a dialog (registered now or later), after those there; one of the same id takes its place. */
  addSection(dialog: string, section: DialogSection): () => void {
    const list = this.sections.get(dialog) ?? [];
    const at = list.findIndex((one) => one.id === section.id);
    if (at >= 0) list[at] = section;
    else list.push(section);
    this.sections.set(dialog, list);
    this.tell();
    return () => {
      const now = this.sections.get(dialog) ?? [];
      const here = now.indexOf(section);
      if (here < 0) return;
      now.splice(here, 1);
      this.tell();
    };
  }

  /** A dialog's sections, in the order they are listed. */
  sectionsOf(dialog: string): DialogSection[] {
    return sectionsInOrder(this.sections.get(dialog) ?? []);
  }

  /** The dialog open, or null. */
  get open(): string | null {
    return this.opened;
  }

  isOpen(id: string): boolean {
    return this.opened === id;
  }

  /** The section shown in the open dialog: the one asked for, else its first. */
  get section(): string | null {
    if (!this.opened) return null;
    const list = this.sectionsOf(this.opened);
    return list.find((one) => one.id === this.at)?.id ?? list[0]?.id ?? null;
  }

  /** Opens a registered dialog (at a section, where one is named), closing any other; false for one not registered. */
  show(id: string, section?: string): boolean {
    if (!this.registry.has(id)) return false;
    if (section) this.at = section;
    else if (this.opened !== id) this.at = null;
    this.opened = id;
    this.tell();
    return true;
  }

  /** Shows another section of the open dialog. */
  choose(section: string): void {
    if (!this.opened || this.at === section) return;
    this.at = section;
    this.tell();
  }

  /** Closes the dialog open (or that one, if it is open) for a dismissal its spec allows; whether it closed. */
  hide(id: string | null = this.opened, dismissal: DialogDismissal = 'app'): boolean {
    if (!id || this.opened !== id) return false;
    if (dismissal === 'scrim' && this.registry.get(id)?.scrimCloses === false) return false;
    this.opened = null;
    this.tell();
    return true;
  }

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

/** A dialog open now: the one it is drawn in, where it is in one, and how many stand under it. */
export interface OpenDialog {
  inside: OpenDialog | null;
  over: number;
}

const isInside = (one: OpenDialog, outer: OpenDialog): boolean => one.inside !== null && (one.inside === outer || isInside(one.inside, outer));

/** The dialogs open once `one` is too, the last of them the one Esc is for: on top, but for any already open inside it. */
export function openedOver(open: readonly OpenDialog[], one: OpenDialog): OpenDialog[] {
  const at = open.findIndex((other) => isInside(other, one));
  return at < 0 ? [...open, one] : [...open.slice(0, at), one, ...open.slice(at)];
}

/** How many a dialog opening now stands over: one more than the highest open, or than the one it is in. */
export function heightOver(open: readonly OpenDialog[], inside: OpenDialog | null): number {
  return Math.max(0, ...[...open, ...(inside ? [inside] : [])].map((one) => one.over + 1));
}
