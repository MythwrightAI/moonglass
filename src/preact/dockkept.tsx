// The elements of the dock's groups, kept and moved (decision 0218). A group drawn at its place in the tree is made anew
// when a split comes where it stood, and the keyboard, the caret, every scroll and a page in a frame are lost. So each
// group has one element of its own, its `section.mg-group`, drawn into by a portal. The tree of splits and parts leaves
// its place empty, and the element is put there: the page holds the same elements in each other as ever.
//
// Before Preact takes anything out (`Parking`), an element that goes to another place is moved out of its way; once the
// tree is drawn, and before anything is drawn into the element (`Placing`), it is put where it belongs. `moveBefore` keeps the keyboard, a frame's page and what runs; the
// marked words and the scroll of a box of one's own it does not keep, and where a browser has none of it, neither the
// keyboard nor any scroll: all are put back by hand. The browser's undo is not kept by any move.

import { Component } from 'preact';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { Drawn } from '../core/dockways.ts';

/** One group's element, and the way it was last put (none until it is). */
export interface KeptGroup {
  element: HTMLElement;
  way?: string;
}

/** A dock's elements, by group, and what is to be put back once they stand again. */
export interface Kept {
  groups: Map<string, KeptGroup>;
  putBack: (() => void) | null;
}

export const noneKept = (): Kept => ({ groups: new Map(), putBack: null });

/** The element of a group drawn, made the first time. */
export function keptElement(kept: Kept, { key, group }: Drawn): HTMLElement {
  let one = kept.groups.get(key);
  if (!one) {
    const element = document.createElement('section');
    element.className = 'mg-group';
    element.dataset.group = group.id;
    kept.groups.set(key, (one = { element }));
  }
  return one.element;
}

/** `moveBefore`, which TypeScript's own types do not know yet. */
type Moving = HTMLElement & { moveBefore?: (node: Node, before: Node | null) => void };

type Scrolled = [Element, number, number][];

function scrollsIn(elements: HTMLElement[]): Scrolled {
  const scrolled: Scrolled = [];
  for (const element of elements) for (const one of [element, ...element.querySelectorAll('*')]) if (one.scrollTop || one.scrollLeft) scrolled.push([one, one.scrollTop, one.scrollLeft]);
  return scrolled;
}

function scrollBack(scrolled: Scrolled): void {
  for (const [one, top, left] of scrolled) if (one.isConnected && (one.scrollTop !== top || one.scrollLeft !== left)) one.scrollTo({ top, left, behavior: 'instant' });
}

/**
 * Puts `element` first in `into`: moved with what it holds where the browser can, which takes both being on the page.
 * Elsewhere every scroll is lost by the move, and is put back at once: a view taken down next reads it as it goes.
 */
function put(into: Moving, element: HTMLElement): void {
  if (into.moveBefore && into.isConnected && element.isConnected) return into.moveBefore(element, into.firstChild);
  const scrolled = scrollsIn([element]);
  into.insertBefore(element, into.firstChild);
  scrollBack(scrolled);
}

const isField = (at: Element | null): at is HTMLInputElement | HTMLTextAreaElement => at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.selectionStart !== null);

/** Notes the keyboard, the marked words and every scroll in `elements`; what it answers puts back whatever a move lost. */
function noted(elements: HTMLElement[]): () => void {
  const within = (node: Node | null) => node !== null && elements.some((one) => one.contains(node));
  const active = document.activeElement;
  const keyboard = active instanceof HTMLElement && within(active) ? active : null;
  const field = isField(keyboard) ? ([keyboard.selectionStart!, keyboard.selectionEnd!, keyboard.selectionDirection ?? 'none'] as const) : null;
  // A field's own stretch is its own; the page's selection then stands beside it, and setting it would move the caret.
  const selection = field ? null : getSelection();
  const marked = selection?.anchorNode && selection.focusNode && (within(selection.anchorNode) || within(selection.focusNode)) ? ([selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset] as const) : null;
  const scrolled = scrollsIn(elements);
  return () => {
    const nobody = () => !document.activeElement || document.activeElement === document.body;
    const back = () => keyboard?.isConnected && nobody() && keyboard.focus({ preventScroll: true });
    // A field that kept the keyboard kept its caret, and setting it anew may break off a word being put together.
    const lost = document.activeElement !== keyboard;
    back();
    if (field && lost && document.activeElement === keyboard) (keyboard as HTMLTextAreaElement).setSelectionRange(...field);
    if (marked?.[0].isConnected && marked[2].isConnected) {
      const [from, fromAt, to, toAt] = marked;
      const most = (node: Node) => (node instanceof CharacterData ? node.length : node.childNodes.length);
      getSelection()?.setBaseAndExtent(from, Math.min(fromAt, most(from)), to, Math.min(toAt, most(to)));
      back();
    }
    scrollBack(scrolled);
  };
}

interface Places {
  kept: Kept;
  drawn: Drawn[];
  box: { current: HTMLElement | null };
}

/**
 * Round the dock's tree: moves what goes to another place, or goes, out of the tree before it is drawn again. A class,
 * since only a class is told before its children are touched.
 */
export class Parking extends Component<Places & { children?: ComponentChildren }> {
  getSnapshotBeforeUpdate() {
    const { kept, drawn, box } = this.props;
    const ways = new Map(drawn.map((one) => [one.key, one.way]));
    const moving = [...kept.groups].filter(([key, one]) => one.way !== undefined && ways.get(key) !== one.way).map(([, one]) => one.element);
    if (!box.current || !moving.length) return null;
    kept.putBack = noted(moving);
    // Parked at the size it has, so nothing in it is laid out anew, nor a scroll cut short, while it waits.
    const sizes = moving.map((element) => [element, element.offsetWidth, element.offsetHeight] as const);
    for (const [element, width, height] of sizes) {
      const parked = document.createElement('div');
      parked.className = 'mg-parked';
      parked.style.cssText = `position:absolute;left:-100000px;top:0;display:grid;width:${width}px;height:${height}px`;
      box.current.append(parked);
      put(parked, element);
    }
    return null;
  }

  render() {
    return <>{this.props.children}</>;
  }
}

/** The element the way leads to: the dock itself, or a part of the split there. */
function placeAt(box: HTMLElement, way: string): HTMLElement {
  let at = box;
  for (const step of way) at = at.querySelector(':scope > .mg-split')!.querySelectorAll<HTMLElement>(':scope > .mg-part')[Number(step)]!;
  return at;
}

/**
 * Puts each group's element where the tree has left its place. It stands between the tree and what draws into the
 * elements, and places them as it is drawn itself, not in an effect: a group's element stands at its place before
 * anything is drawn into it, so that a view's ref, called before any effect, finds it on the page, and a view that
 * throws as it is drawn leaves no panel parked. Preact has the tree on the page by then, as it draws siblings in turn.
 */
export function Placing({ kept, drawn, box }: Places) {
  const dock = box.current;
  // None on the first drawing, which draws no group: the dock has no width before it is measured.
  if (dock)
    for (const { key, way } of drawn) {
      const one = kept.groups.get(key)!;
      const into = placeAt(dock, way);
      if (one.element.parentNode !== into) put(into, one.element);
      one.way = way;
    }
  useLayoutEffect(() => {
    // A group that is gone waits in its parking place until now: its views are taken down after this is drawn, and
    // read their scroll as they go.
    const there = new Set(drawn.map((one) => one.key));
    for (const [key, one] of kept.groups) {
      if (there.has(key)) continue;
      one.element.remove();
      kept.groups.delete(key);
    }
    for (const parked of box.current!.querySelectorAll(':scope > .mg-parked')) parked.remove();
    kept.putBack?.();
    kept.putBack = null;
  });
  return null;
}
