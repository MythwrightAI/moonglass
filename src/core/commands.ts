// Commands and a layered keymap, ported as a contract from Mythwright's client (`ui/src/commands.ts`, `keyed.ts`).
//
// Every action is a command: an id, a name, the context it applies in, and what it does. Keys are bound to commands
// per context in layers: the built-in, then a package's, then the person's own. A later layer's binding of the same
// keys in the same context takes the place of the earlier's, and one bound to nothing (`command: null`) unbinds
// them. Of the bindings left, the one in the narrowest context where the keyboard is is heard first.
//
// Contexts are an open registry: a provider names one, says how narrow it is and when it applies. Mythwright's are a
// closed list; that is the one change the survey asked for.

import type { Named } from './registry.ts';

export interface Command extends Named {
  name: string;
  /** Where it applies; `anywhere` where none is said. */
  context?: string;
  /** Does it; `false` where it did nothing here, so the next binding of the keys is tried. */
  run: () => boolean | void;
  /** Whether it is offered in the palette now. */
  shown?: () => boolean;
  /** Whether what it chooses is the one chosen now, for a menu's check beside it (a look switch's choice). */
  checked?: () => boolean;
  /** Reached from the palette alone, on purpose: the keys check (`commandsWithoutKeys`) leaves it out. */
  paletteOnly?: boolean;
}

/**
 * The kit's commands kept out of every list on purpose, by name (decision 0179): no palette, shortcuts sheet or Hotkeys
 * page says them, and the document for developers does. Any other command is in the palette or says why not itself.
 */
export const UNLISTED: readonly string[] = ['backdrop.controls'];

/** Whether a command may be shown in a list of commands. */
export const isListed = (command: Pick<Command, 'id'>): boolean => !UNLISTED.includes(command.id);

/**
 * The commands no key reaches and that are not marked palette-only, nor hidden from the palette (a held key's
 * release, a command only another runs): what an app's check holds to none, so every command is reachable by
 * keyboard (the owner, 2026-12-11: "we need to make sure we have hotkeys for every app we ship"). One whose key an app took
 * on purpose is not among them.
 */
export function commandsWithoutKeys(commands: readonly Command[], bindings: readonly Binding[]): Command[] {
  const bound = new Set(effective(bindings).flatMap((one) => [one.command, one.up].filter((id): id is string => Boolean(id))));
  const given = new Set(takenKeys(bindings, undefined, true).flatMap((one) => (one.yours.takes ? [one.kits.command] : [])));
  return commands.filter((one) => !bound.has(one.id) && !given.has(one.id) && !one.paletteOnly && isListed(one) && one.shown?.() !== false);
}

export interface Context extends Named {
  name: string;
  /** How narrow it is: of two bindings of the same keys, the deeper is heard. `anywhere` is 0. */
  depth: number;
  /** Whether it applies where the keyboard is, and for the press where one is asked of: a button keeps Space and leaves the rest. */
  applies: (at: Element | null, press?: string) => boolean;
}

export type Layer = 'builtin' | 'package' | 'own';
export const LAYERS: readonly Layer[] = ['builtin', 'package', 'own'];

export interface Binding {
  /** As kept: `mod+k`, `ctrl+shift+p`. `mod` is Ctrl, or Command on a Mac. */
  keys: string;
  command: string | null;
  context: string;
  layer: Layer;
  /**
   * A key that is held: `command` runs as it is pressed, this one as it is let go (or as the window loses the
   * keyboard, which tells no key let go), and the key repeating while held runs nothing more.
   */
  up?: string;
  /** It takes a key of the kit's on purpose: nothing is said of it, and the kit's command is not missed for having none. */
  takes?: boolean;
}

/** A key of the kit's that an app has bound to something of its own: the two bindings. */
export interface TakenKey {
  keys: string;
  kits: Binding;
  yours: Binding;
}

/**
 * The kit's own keys that an app's bindings take, where the kit's applied: the same press bound by a package to another command,
 * in the same place or one within it. Those said to be taken on purpose (`takes`) are given only where `all` is asked.
 */
export function takenKeys(bindings: readonly Binding[], within: (context: string) => boolean = (context) => context === 'not-typing', all = false): TakenKey[] {
  const now = effective(bindings);
  return bindings
    .filter((one) => one.layer === 'builtin' && one.command !== null)
    .flatMap((kits) => {
      const yours = now.find((one) => one.layer === 'package' && one.keys === kits.keys && (one.context === kits.context || (kits.context === 'anywhere' && within(one.context))) && one.command !== kits.command);
      return yours && (all || !yours.takes) ? [{ keys: kits.keys, kits, yours }] : [];
    });
}

/** A keymap is a named set of bindings: the built-in one, a package's, the person's own. */
export interface Keymap extends Named {
  bindings: Binding[];
}

export const MODIFIERS = ['mod', 'ctrl', 'alt', 'shift', 'meta'] as const;
const NAMED: Record<string, string> = { ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', esc: 'escape', '+': 'plus' };

/** Keys as kept, in small letters with the modifiers in their order, or `null` where they are not keys. */
export function keysKept(written: string): string | null {
  const parts = written.trim().toLowerCase().split('+');
  const key = parts.pop();
  if (!key) return null;
  const held = MODIFIERS.filter((one) => parts.includes(one));
  if (held.length !== parts.length) return null;
  return [...held, NAMED[key] ?? key].join('+');
}

/** Keys as this keyboard sends them: `mod` made Ctrl, or Command on a Mac. */
export function onKeyboard(keys: string, mac: boolean): string {
  const parts = keys.split('+');
  const key = parts.pop()!;
  const held = new Set(parts.map((one) => (one === 'mod' ? (mac ? 'meta' : 'ctrl') : one)));
  return [...MODIFIERS.filter((one) => held.has(one)), key].join('+');
}

export interface Pressed {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  /** Where the key is on the keyboard, for a letter that Alt turns into a sign (as on a Mac). */
  code?: string;
}

/**
 * A press as kept, or `null` for a modifier pressed alone. Shift is kept with a named key (`shift+down`, `shift+space`) and with any
 * key held with Ctrl, Alt or Command (`ctrl+shift+z`); with a letter or sign alone it is the character typed (`K` is
 * `k`, and `?` is `?`), so `shift+k` is never a press.
 */
export function pressOf(event: Pressed): string | null {
  // Alt and a letter type a sign on a Mac (`ı` for Alt+Shift+B): the letter is kept, by where it is.
  const letter = event.altKey && !event.ctrlKey && !/^[ -~]+$/.test(event.key) ? /^Key([A-Z])$/.exec(event.code ?? '')?.[1] : undefined;
  const key = (letter ?? event.key).toLowerCase();
  if (['control', 'meta', 'alt', 'shift', 'os'].includes(key)) return null;
  const chorded = event.ctrlKey || event.altKey || event.metaKey;
  const held = [event.ctrlKey && 'ctrl', event.altKey && 'alt', event.shiftKey && (key.length > 1 || key === ' ' || chorded) && 'shift', event.metaKey && 'meta'];
  return [...held.filter(Boolean), NAMED[key] ?? key].join('+');
}

/**
 * Keys being held: what each runs when it is let go. A key is known by where it is on the keyboard (`code`), so Shift
 * pressed or let go while it is held does not lose it.
 */
export class Holds {
  private held = new Map<string, string>();

  /** A held binding's key went down; whether it was down already (a repeat, which runs nothing). */
  down(code: string, up: string): boolean {
    const already = this.held.has(code);
    this.held.set(code, up);
    return already;
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  /** The key went up: the command it runs then, if it was held. */
  up(code: string): string | null {
    const up = this.held.get(code) ?? null;
    this.held.delete(code);
    return up;
  }

  /** Everything held is let go (the window lost the keyboard): the commands to run, in the order they were pressed. */
  leave(): string[] {
    const all = [...this.held.values()];
    this.held.clear();
    return all;
  }
}

/** The bindings in force: each keys-and-context pair taken by the latest layer that binds it. */
export function effective(bindings: readonly Binding[]): Binding[] {
  const byPlace = new Map<string, Binding>();
  for (const layer of LAYERS) for (const one of bindings) if (one.layer === layer) byPlace.set(`${one.context}|${one.keys}`, one);
  return [...byPlace.values()];
}

/** The commands a press comes to where the contexts `here` apply, the narrowest first. */
export function resolve(bindings: readonly Binding[], press: string, here: ReadonlySet<string>, depth: (context: string) => number, mac = false): Binding[] {
  return effective(bindings)
    .filter((one) => one.command !== null && here.has(one.context) && onKeyboard(one.keys, mac) === press)
    .sort((a, b) => depth(b.context) - depth(a.context));
}

/** How a key reads where its kept name is not how people know it. */
const SAID: Record<string, string> = { pagedown: 'PgDn', pageup: 'PgUp', plus: '+', escape: 'Esc', delete: 'Del', meta: 'Cmd', space: 'Space' };

/** The keys bound to a command, as a person reads them, for the palette. */
export function keysOf(bindings: readonly Binding[], command: string, mac = false): string[] {
  return effective(bindings)
    .filter((one) => one.command === command)
    .map((one) => keysSaid(one.keys, mac));
}

/** A press as kept, as a person reads it: `Alt+Up`. */
export const keysSaid = (keys: string, mac = false): string =>
  onKeyboard(keys, mac)
    .split('+')
    .map((part) => SAID[part] ?? (part.length === 1 ? part.toUpperCase() : part[0]!.toUpperCase() + part.slice(1)))
    .join('+');

/** The caps of each press of `keys`: presses apart at spaces, keys of a press at `+` (a `+` key kept whole). */
export function capsOf(keys: string): string[][] {
  return keys
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((press) => {
      const caps: string[] = [];
      for (const piece of press.split('+')) {
        if (piece) caps.push(piece);
        else if (caps[caps.length - 1] !== '+') caps.push('+');
      }
      return caps;
    });
}

/** Whether `query` is found in `name` letter by letter, in order; the palette's filter. Lower is better; -1 is no. */
export function fits(name: string, query: string): number {
  const said = name.toLowerCase();
  const asked = query.toLowerCase().replace(/\s+/g, '');
  if (!asked) return 0;
  const whole = said.indexOf(query.toLowerCase().trim());
  if (whole >= 0) return whole;
  let at = -1;
  let gaps = 0;
  for (const letter of asked) {
    const found = said.indexOf(letter, at + 1);
    if (found < 0) return -1;
    gaps += found - at - 1;
    at = found;
  }
  return 100 + gaps;
}
