// Several lines of an outline chosen at once (`several`, decision 0203), pure, as a file manager chooses: a plain press
// chooses one alone, Ctrl or Cmd and a press adds or takes away one, Shift and a press chooses every line between the
// last chosen and this one in the order they are drawn; Shift and an arrow grows or shrinks the choice from the line with
// the keyboard, Ctrl+Space toggles that line, Ctrl+A chooses every line, Esc lets the choice go. A plain arrow, Home or
// End ends a choice of several, the line gone to alone chosen (decision 0216); where Space alone chooses lines it stays.
//
// A choice is kept by what its lines are (their ids), never their places, so lines that come and go leave it as it was
// (`keptChoice`). The lines chosen move together, by a drag or Alt and an arrow, to one place: what is inside another
// chosen goes with it (`topsOf`), and the rest keep the order they are drawn in (`movedSeveral`).

import type { OutlineNode, Place } from './outline.ts';
import { childrenOf, mayGo, nodeOf, placeOf } from './outline.ts';
import type { MoonGlass } from './app.ts';
import type { Binding } from './commands.ts';
import { resolve } from './commands.ts';
import type { TreeLine } from './tree.ts';

/** The lines chosen, in the order they are drawn, and the line a range with Shift begins at. */
export interface Choice {
  ids: readonly string[];
  anchor: string | null;
}

export const NO_CHOICE: Choice = { ids: [], anchor: null };

/** What a choice counts, one and several (`lesson`, `lessons`). */
export type ChoiceCalled = readonly [string, string];

/** Whether a line may be chosen: a thing or a section, never a line in place of children or an action. */
export function choosable(node: OutlineNode): boolean {
  return !node.placeholder && node.line !== 'action';
}

/** Every id of the tree in the order its lines are drawn, the closed branches' too. */
export function treeOrder(nodes: readonly OutlineNode[]): string[] {
  return nodes.flatMap((one) => [one.id, ...treeOrder(one.children ?? [])]);
}

const inOrder = (nodes: readonly OutlineNode[], ids: Iterable<string>): string[] => {
  const wanted = new Set(ids);
  return treeOrder(nodes).filter((id) => wanted.has(id));
};

/** The choice as the tree stands now: each line still in it, in its drawn order, and the anchor where it still is. */
export function keptChoice(nodes: readonly OutlineNode[], was: Choice): Choice {
  const ids = inOrder(nodes, was.ids);
  const anchor = was.anchor && nodeOf(nodes, was.anchor) ? was.anchor : null;
  return ids.length === was.ids.length && ids.every((id, at) => id === was.ids[at]) && anchor === was.anchor ? was : { ids, anchor };
}

/** The lines shown as chosen: the choice, or the line lit where nothing is chosen (a choice of one is the keyboard's line). */
export function shownChoice(choice: Choice, lit: string | null): readonly string[] {
  return choice.ids.length ? choice.ids : lit ? [lit] : [];
}

/** The choice to change: what is chosen, or the line lit where nothing is, so the keyboard's line is never lost from it. */
export function pinnedChoice(choice: Choice, lit: string | null): Choice {
  return choice.ids.length || !lit ? choice : { ids: [lit], anchor: choice.anchor ?? lit };
}

/** Whether the choice is drawn as several, in the grey of a chosen thing: anything but the line lit alone. */
export function drawnAsSeveral(choice: Choice, lit: string | null): boolean {
  return choice.ids.length > 1 || (choice.ids.length === 1 && choice.ids[0] !== lit);
}

/** The choosable lines drawn from `a` to `b`, either way round, in the order they are drawn. */
export function lineRange(lines: readonly TreeLine[], a: string, b: string): string[] {
  const from = lines.findIndex((one) => one.node.id === a);
  const to = lines.findIndex((one) => one.node.id === b);
  if (from < 0 || to < 0) return to < 0 ? [] : [b];
  const [first, last] = from <= to ? [from, to] : [to, from];
  return lines.slice(first, last + 1).filter((one) => choosable(one.node as OutlineNode)).map((one) => one.node.id);
}

/**
 * A press on a line: `only` chooses it alone, `toggle` (Ctrl or Cmd) adds or takes it away, `range` (Shift) chooses the
 * lines from the anchor to it and nothing else, `add-range` (Ctrl and Shift) adds them to what was chosen.
 */
export function chooseClick(was: Choice, lines: readonly TreeLine[], id: string, how: 'only' | 'toggle' | 'range' | 'add-range'): Choice {
  const line = lines.find((one) => one.node.id === id);
  if (!line || !choosable(line.node as OutlineNode)) return was;
  if (how === 'only') return { ids: [id], anchor: id };
  if (how === 'toggle') return { ids: was.ids.includes(id) ? was.ids.filter((one) => one !== id) : [...was.ids, id], anchor: id };
  const anchor = was.anchor ?? was.ids.at(-1) ?? id;
  const range = lineRange(lines, anchor, id);
  return { ids: how === 'range' ? range : [...new Set([...was.ids, ...range])], anchor };
}

/** Ctrl+Space (or Space where the app says): the line with the keyboard added or taken away; the range begins there. */
export function chooseToggle(was: Choice, lines: readonly TreeLine[], id: string): Choice {
  return chooseClick(was, lines, id, 'toggle');
}

/** The line after or before `from` among those drawn, for Shift and an arrow; null at either end. */
export function lineBeside(lines: readonly TreeLine[], from: string, way: 'up' | 'down'): string | null {
  const at = lines.findIndex((one) => one.node.id === from);
  if (at < 0) return null;
  return lines[at + (way === 'up' ? -1 : 1)]?.node.id ?? null;
}

/** Shift and an arrow, the keyboard gone from `from` to `to`: the lines from the anchor (else `from`) to `to`, grown or shrunk. */
export function chooseStretch(was: Choice, lines: readonly TreeLine[], from: string, to: string): Choice {
  const anchor = was.anchor ?? (was.ids.length === 1 ? was.ids[0]! : from);
  return { ids: lineRange(lines, anchor, to), anchor };
}

/** Ctrl+A: every line drawn that may be chosen; the range begins at the line with the keyboard. */
export function chooseAll(lines: readonly TreeLine[], at: string | null): Choice {
  return { ids: lines.filter((one) => choosable(one.node as OutlineNode)).map((one) => one.node.id), anchor: at };
}

/**
 * The keyboard moved to `to` by a plain key: only that line is chosen, and a range begins there (decision 0216). A choice
 * of several stays where `keep` says so: with Shift held, or where Space alone chooses lines.
 */
export function followed(was: Choice, to: string, keep = false): Choice {
  return keep && was.ids.length > 1 ? was : { ids: [to], anchor: to };
}

/** Whether Esc lets the choice go: where it is anything but the line lit alone. Esc again does what it did before. */
export function letsGo(was: Choice, lit: string | null): boolean {
  return drawnAsSeveral(was, lit);
}

/** The lines chosen that are not inside another chosen, in their drawn order: what is moved, the rest going with them. */
export function topsOf(nodes: readonly OutlineNode[], ids: readonly string[]): string[] {
  const chosen = new Set(ids);
  const out: string[] = [];
  const walk = (list: readonly OutlineNode[], under: boolean) => {
    for (const one of list) {
      const here = chosen.has(one.id) && !under;
      if (here) out.push(one.id);
      walk(one.children ?? [], under || chosen.has(one.id));
    }
  };
  walk(nodes, false);
  return out;
}

/** What a drag or Alt carries from line `id`: the choice where the line is among several chosen, else the line alone. */
export function carriedFrom(nodes: readonly OutlineNode[], choice: Choice, id: string): string[] {
  return choice.ids.length > 1 && choice.ids.includes(id) ? topsOf(nodes, choice.ids) : [id];
}

/** Whether every one of `ids` may go under `parent`: never under one of them or anything within one. */
export function mayGoAll(nodes: readonly OutlineNode[], ids: readonly string[], parent: string | null): boolean {
  return ids.every((id) => mayGo(nodes, id, parent));
}

/** The children of `parent` without the things moved: where a place's index counts. */
const restOf = (nodes: readonly OutlineNode[], parent: string | null, ids: readonly string[]): readonly OutlineNode[] => childrenOf(nodes, parent).filter((one) => !ids.includes(one.id));

/**
 * The tree with `ids` moved under `parent` at `index` (among its children as they are without them), together, in the
 * order they are drawn; what is inside one of them goes with it. Refused, the tree as it was.
 */
export function movedSeveral(nodes: readonly OutlineNode[], ids: readonly string[], parent: string | null, index: number): OutlineNode[] {
  const tops = topsOf(nodes, ids);
  if (!tops.length || !mayGoAll(nodes, tops, parent)) return [...nodes];
  const carried = tops.map((id) => nodeOf(nodes, id)!);
  const going = new Set(tops);
  const without = (list: readonly OutlineNode[]): OutlineNode[] => list.filter((one) => !going.has(one.id)).map((one) => (one.children ? { ...one, children: without(one.children) } : one));
  const put = (list: readonly OutlineNode[]) => [...list.slice(0, index), ...carried, ...list.slice(index)];
  const into = (list: readonly OutlineNode[]): OutlineNode[] => list.map((one) => (one.id === parent ? { ...one, children: put(one.children ?? []) } : one.children ? { ...one, children: into(one.children) } : one));
  const rest = without(nodes);
  return parent === null ? put(rest) : into(rest);
}

/** Where a drop lands several: before or after a line among its siblings, or inside it as its last; never on or within one of them. */
export function dropPlaceSeveral(nodes: readonly OutlineNode[], ids: readonly string[], drop: { line: string; where: 'before' | 'inside' | 'after' }): Place | null {
  const tops = topsOf(nodes, ids);
  // A line within one of them is no place for them, whatever side of it.
  if (!tops.length || ids.includes(drop.line) || !mayGoAll(nodes, tops, drop.line)) return null;
  if (drop.where === 'inside') return { parent: drop.line, index: restOf(nodes, drop.line, tops).length };
  const at = placeOf(nodes, drop.line);
  if (!at || !mayGoAll(nodes, tops, at.parent)) return null;
  const index = restOf(nodes, at.parent, tops).findIndex((one) => one.id === drop.line);
  return { parent: at.parent, index: index + (drop.where === 'after' ? 1 : 0) };
}

/**
 * Where Alt and an arrow move several together: up before the nearest sibling above the first that is not chosen, down
 * after the nearest below the last, right into the one above the first as its last children, left out after the first's
 * parent. Lines chosen apart are gathered there, in the order they are drawn.
 */
export function altMoveSeveral(nodes: readonly OutlineNode[], ids: readonly string[], key: string): Place | null {
  const tops = topsOf(nodes, ids);
  if (!tops.length) return null;
  const first = placeOf(nodes, tops[0]!)!;
  const last = placeOf(nodes, tops.at(-1)!)!;
  const kept = (parent: string | null) => restOf(nodes, parent, tops);
  const near = (parent: string | null, index: number, way: -1 | 1): OutlineNode | null => {
    const siblings = childrenOf(nodes, parent);
    for (let at = index + way; at >= 0 && at < siblings.length; at += way) if (!tops.includes(siblings[at]!.id)) return siblings[at]!;
    return null;
  };
  const checked = (place: Place | null) => (place && mayGoAll(nodes, tops, place.parent) ? place : null);
  switch (key) {
    case 'ArrowUp': {
      const above = near(first.parent, first.index, -1);
      return above ? checked({ parent: first.parent, index: kept(first.parent).indexOf(above) }) : null;
    }
    case 'ArrowDown': {
      const below = near(last.parent, last.index, 1);
      return below ? checked({ parent: last.parent, index: kept(last.parent).indexOf(below) + 1 }) : null;
    }
    case 'ArrowRight': {
      const above = near(first.parent, first.index, -1);
      return above ? checked({ parent: above.id, index: kept(above.id).length }) : null;
    }
    case 'ArrowLeft': {
      if (first.parent === null || tops.includes(first.parent)) return null;
      const outer = placeOf(nodes, first.parent)!;
      return checked({ parent: outer.parent, index: kept(outer.parent).findIndex((one) => one.id === first.parent) + 1 });
    }
  }
  return null;
}

/** What the ghost of a drag says of several: "3 lessons", in the app's words, or "3 things". */
export function carriedSaid(n: number, called: ChoiceCalled = ['thing', 'things']): string {
  return `${n.toLocaleString('en')} ${called[n === 1 ? 0 : 1]}`;
}

/** What a menu opened on the choice is given as its context: the ids in their drawn order, a line each. */
export function contextOfChoice(ids: readonly string[]): string {
  return ids.join('\n');
}

/** The ids a menu opened on the choice was given (`contextOfChoice`); a line's own id alone where it was opened on one. */
export function choiceOfContext(context: string | null): string[] {
  return context ? context.split('\n').filter(Boolean) : [];
}

// The keys of a choice are commands bound in the built-in layer (decision 0005), in the context `outline` (an outline that
// chooses several), so the palette and the `?` sheet list them and a person rebinds them in their own layer. The outline
// hears its own keys and resolves them through those bindings, as a table does (`core/cells.ts`).

export const OUTLINE_CONTEXT = 'outline';

/** The choice's commands and their keys. */
export const OUTLINE_CHOICE_COMMANDS: readonly { id: string; name: string; keys: string[] }[] = [
  { id: 'outline.choose-up', name: 'Choose lines up from here', keys: ['shift+up'] },
  { id: 'outline.choose-down', name: 'Choose lines down from here', keys: ['shift+down'] },
  { id: 'outline.choose', name: 'Choose this line, or let it go', keys: ['ctrl+space'] },
  { id: 'outline.choose-all', name: 'Choose every line', keys: ['mod+a'] },
  { id: 'outline.choose-none', name: 'Let the lines chosen go', keys: ['escape'] },
  { id: 'outline.keys-up', name: 'Go up a line, keeping the lines chosen', keys: ['mod+up'] },
  { id: 'outline.keys-down', name: 'Go down a line, keeping the lines chosen', keys: ['mod+down'] },
];

/** The choice's keys in the built-in layer. */
export const OUTLINE_CHOICE_BINDINGS: readonly Binding[] = OUTLINE_CHOICE_COMMANDS.flatMap((one) => one.keys.map((keys) => ({ keys, command: one.id, context: OUTLINE_CONTEXT, layer: 'builtin' as const })));

/** The choice's command a press comes to in an outline, as the bindings leave it; Space too where the app says (`space`). */
export function outlineChoiceAction(bindings: readonly Binding[], press: string, mac = false, space = false): string | null {
  if (space && press === 'space') return 'outline.choose';
  return resolve(bindings, press, new Set([OUTLINE_CONTEXT]), () => 0, mac).find((one) => one.command!.startsWith('outline.'))?.command ?? null;
}

interface Held {
  count: number;
  remove: () => void;
  active: ((command: string) => boolean) | null;
}
const held = new WeakMap<MoonGlass, Held>();

export interface OutlineChoiceKeys {
  /** The outline that has the keyboard: the commands act on it. */
  activate(act: (command: string) => boolean): void;
  release(): void;
}

/** The choice's context, commands and keys on the app while an outline that chooses several is drawn; once for all of them. */
export function outlineChoiceKeys(app: MoonGlass): OutlineChoiceKeys {
  let one = held.get(app);
  if (!one) {
    const made: Held = { count: 0, remove: () => {}, active: null };
    const undo = [
      app.contexts.add({ id: OUTLINE_CONTEXT, name: 'In an outline that chooses several', depth: 2, applies: (at) => Boolean(at?.closest('.mg-outline[data-several] .mg-outline-tree')) && !at?.closest('.mg-outline-tree button') }),
      ...OUTLINE_CHOICE_COMMANDS.map((command) => app.commands.add({ id: command.id, name: `Outline: ${command.name}`, context: OUTLINE_CONTEXT, run: () => made.active?.(command.id) ?? false })),
      app.keymaps.add({ id: 'moonglass.outline', bindings: [...OUTLINE_CHOICE_BINDINGS] }),
    ];
    made.remove = () => undo.forEach((take) => take());
    held.set(app, made);
    one = made;
  }
  const mine = one;
  mine.count += 1;
  let act: ((command: string) => boolean) | null = null;
  let released = false;
  return {
    activate(next) {
      act = next;
      mine.active = next;
    },
    release() {
      if (released) return;
      released = true;
      if (mine.active === act) mine.active = null;
      mine.count -= 1;
      if (mine.count === 0) {
        mine.remove();
        held.delete(app);
      }
    },
  };
}
