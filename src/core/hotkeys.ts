// A person's own keys (decision 0040), pure: a command given other keys (its keys where it is heard taken away in the
// person's own layer, the new ones bound there), put back as it was, and what new keys would clash with: another
// command bound to them in the same place (it would be replaced), or in a place around it or within it (one would be
// heard first). Keys recorded as a person presses them, `mod` for Ctrl (Command on a Mac). The person's keys as JSON
// to keep or share, and read back with a sentence for anything that cannot be. Where the keyboard goes as F6 moves
// round the panes.

import type { Binding, Command, Context } from './commands.ts';
import { effective, isListed, keysKept } from './commands.ts';

/** A command given `keys` where it is heard: its keys there now unbound in the person's layer, the new ones bound. */
export function rebind(own: readonly Binding[], all: readonly Binding[], command: string, context: string, keys: string): Binding[] {
  const kept = keysKept(keys);
  if (!kept) return [...own];
  const now = effective([...all.filter((one) => one.layer !== 'own'), ...own]).filter((one) => one.command === command && one.context === context);
  const rest = own.filter((one) => !(one.context === context && (one.command === command || one.keys === kept || now.some((was) => was.keys === one.keys))));
  const unbound = now.filter((one) => one.keys !== kept && one.layer !== 'own').map((one) => ({ keys: one.keys, command: null, context, layer: 'own' as const }));
  return [...rest, ...unbound, { keys: kept, command, context, layer: 'own' }];
}

/** A command's keys put back as they were: every binding of the person's own that is about it taken away. */
export function reset(own: readonly Binding[], all: readonly Binding[], command: string): Binding[] {
  const theirs = all.filter((one) => one.layer !== 'own' && one.command === command).map((one) => `${one.context}|${one.keys}`);
  return own.filter((one) => one.command !== command && !(one.command === null && theirs.includes(`${one.context}|${one.keys}`)));
}

/** Whether a command's keys are the person's own rather than as it came. */
export function changed(own: readonly Binding[], all: readonly Binding[], command: string): boolean {
  return reset(own, all, command).length !== own.length;
}

export interface Clash {
  command: string;
  context: string;
  /** `replaces`: bound to the same keys in the same place, and would be replaced; `before` or `after`: heard first. */
  kind: 'replaces' | 'before' | 'after';
}

/**
 * What binding `keys` to `command` in `context` would clash with: another command bound to them in the same context
 * (replaced), or in a context that may apply at the same time (the narrower heard first). `anywhere` meets every
 * context; two named contexts are taken to meet only where one is `anywhere`, since the app knows no more. One kept out of
 * every list on purpose is not named: the person's keys take the place of its.
 */
export function clashesOf(bindings: readonly Binding[], command: string, context: string, keys: string, depth: (context: string) => number): Clash[] {
  const kept = keysKept(keys);
  if (!kept) return [];
  return effective(bindings)
    .filter((one) => one.command !== null && one.command !== command && isListed({ id: one.command }) && one.keys === kept && (one.context === context || one.context === 'anywhere' || context === 'anywhere'))
    .map((one) => ({ command: one.command!, context: one.context, kind: one.context === context ? 'replaces' : depth(one.context) > depth(context) ? 'before' : 'after' }) as Clash);
}

/** A clash said as a person reads it. */
export function clashSaid(clash: Clash, nameOf: (command: string) => string, keys: string): string {
  const name = nameOf(clash.command);
  if (clash.kind === 'replaces') return `${keys} is ${name} here: it would no longer be.`;
  if (clash.kind === 'before') return `${keys} is ${name} where that applies, and is heard there first.`;
  return `${keys} is ${name} elsewhere; here this is heard first.`;
}

/** Keys as kept from a press (`pressOf`): Ctrl, or Command on a Mac, kept as `mod`; null for a modifier alone. */
export function keptFromPress(press: string | null, mac: boolean): string | null {
  if (!press) return null;
  const parts = press.split('+');
  const key = parts.pop()!;
  const held = parts.map((one) => ((mac ? one === 'meta' : one === 'ctrl') ? 'mod' : one));
  return keysKept([...held, key].join('+'));
}

/** The person's own keys as JSON to keep or share. */
export function ownToJson(own: readonly Binding[]): string {
  return JSON.stringify({ keys: 1, bindings: own.map((one) => ({ keys: one.keys, command: one.command, context: one.context })) }, null, 2);
}

/**
 * The person's own keys read from JSON, those that cannot be left out and said why, one sentence each. `known` false
 * keeps bindings of commands and places not made yet (keys kept by the app, read before its parts have registered).
 */
export function ownFromJson(text: string, commands: readonly Pick<Command, 'id'>[], contexts: readonly Pick<Context, 'id'>[], known = true): { own: Binding[]; problems: string[] } {
  let read: unknown;
  try {
    read = JSON.parse(text);
  } catch {
    return { own: [], problems: ['That is not JSON: paste what Export gave.'] };
  }
  const list = (read as { bindings?: unknown })?.bindings;
  if (!Array.isArray(list)) return { own: [], problems: ['That has no "bindings" list: paste what Export gave.'] };
  const ids = new Set(commands.map((one) => one.id));
  const places = new Set(['anywhere', ...contexts.map((one) => one.id)]);
  const own: Binding[] = [];
  const problems: string[] = [];
  list.forEach((one: { keys?: unknown; command?: unknown; context?: unknown }, i: number) => {
    const keys = typeof one?.keys === 'string' ? keysKept(one.keys) : null;
    const context = typeof one?.context === 'string' ? one.context : 'anywhere';
    const command = one?.command === null ? null : typeof one?.command === 'string' ? one.command : undefined;
    if (!keys) problems.push(`Binding ${i + 1}: "${String(one?.keys)}" are not keys (write them as ctrl+k or mod+shift+p).`);
    else if (command === undefined) problems.push(`Binding ${i + 1}: it names no command.`);
    else if (known && command !== null && !ids.has(command)) problems.push(`Binding ${i + 1}: there is no command "${command}" here; it was left out.`);
    else if (known && !places.has(context)) problems.push(`Binding ${i + 1}: there is no place "${context}" here; it was left out.`);
    else own.push({ keys, command, context, layer: 'own' });
  });
  return { own, problems };
}

/** The pane F6 goes to from pane `at` of `count` (−1 where the keyboard is in none): the next, or with Shift the one before. */
export function paneStep(count: number, at: number, way: 1 | -1): number | null {
  if (count <= 0) return null;
  if (at < 0) return way > 0 ? 0 : count - 1;
  return (at + way + count) % count;
}
