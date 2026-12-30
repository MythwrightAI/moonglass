// The elements of the dock's groups, kept and moved (decision 0218). A group drawn at its place in the tree is made anew
// when a split comes where it stood, and the keyboard, the caret, every scroll and a page in a frame are lost. So each
// group has one element of its own, its `section.mg-group`, drawn into by a portal. The tree of splits and parts leaves
// its place empty, and the element is put there: the page holds the same elements in each other as ever.
//
// Before Preact takes anything out (`Parking`), an element that goes to another place is moved out of its way; once the
// tree is drawn, and before anything is drawn into the element (`Placing`), it is put where it belongs. `moveBefore` keeps the keyboard, a frame's page and what runs; the
// marked words and the scroll of a box of one's own it does not keep, and where a browser has none of it, neither the
// keyboard nor any scroll: all are put back by hand. The browser's undo is not kept by any move.
//
// A group folded, or put away for want of room, is hidden and not taken down (decision 0220): folded, its body stays in
// it beside the strip; put away, its element stands in the dock's place of rest (`.mg-resting`, hidden and inert) until
// the drawer that shows it over the middle has a slot for it. A drawer that has been open stays on the page as it shuts
// (decision 0221), and the element stays in its slot, unmoved. A scroll that being hidden loses is noted and put back,
// unless somebody has moved it since, or the list it is in keeps its own place (`data-own-place` on its box).

import { Component } from 'preact';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { Drawn } from '../core/dockways.ts';

/** One group's element, and the way it was last put (none until it is). */
export interface KeptGroup {
  element: HTMLElement;
  way?: string;
  /** The views drawn in it, which stay drawn while it is hidden. */
  built: Set<string>;
  /** Its views as they were last drawn, and whether it was in sight then. */
  drawn?: { seen: boolean; which: string; views: ComponentChildren };
  /** The scrolls it had as it was last about to be hidden or moved, put back once it is in sight. */
  scrolls?: Scrolled;
  /** Those being put back while it slides open, until somebody moves something in it. */
  late?: { scrolls: Scrolled; end: () => void };
  /** The split whose drawer had no slot for it yet as it was placed. */
  awaits?: string;
}

/** A dock's elements, by group, and what is to be put back once they stand again. */
export interface Kept {
  groups: Map<string, KeptGroup>;
  putBack: (() => void) | null;
}

export const noneKept = (): Kept => ({ groups: new Map(), putBack: null });

/** A group drawn, its element made the first time. */
export function keptGroup(kept: Kept, { key, group }: Drawn): KeptGroup {
  let one = kept.groups.get(key);
  if (!one) {
    const element = document.createElement('section');
    element.className = 'mg-group';
    element.dataset.group = group.id;
    kept.groups.set(key, (one = { element, built: new Set() }));
  }
  return one;
}

/** Whether a group's element stands in the dock's place of rest. */
const atRest = (element: Element) => element.parentElement?.classList.contains('mg-resting') === true;

/**
 * The drawer of its own dock a group put away stands in, if it stands in one. A dock drawn inside a panel of another is
 * hidden with that panel and told nothing: drawn while the outer drawer is shut, it would stay empty as that opens again.
 */
const drawerOf = (element: Element) => {
  const drawer = element.closest<HTMLElement>('.mg-viewdrawer');
  return drawer?.closest('.mg-workbench') === element.closest('.mg-workbench') ? drawer : null;
};

/** Whether a group put away is out of sight: at rest, or in a drawer that is shut (decision 0221). */
export const rests = (element: Element) => atRest(element) || drawerOf(element)?.hidden === true;

/** Whether its drawer is going or gone: what is noted of it then is not to be put back yet. */
const shutting = (element: Element) => drawerOf(element)?.matches('[hidden], [data-presence="leaving"]') === true;

/** The body of a group's element, where it can be seen. */
const bodyInSight = (element: HTMLElement) => Boolean(element.querySelector(':scope > .mg-body')?.getClientRects().length);

const noteScrolls = (one: KeptGroup) => {
  // Hidden again before they were all put back: what stands now was read halfway.
  if (one.late) one.scrolls = one.late.scrolls;
  // A list that keeps its own place is left to itself.
  else if (bodyInSight(one.element)) one.scrolls = scrollsIn([one.element]).filter(([at]) => !at.hasAttribute('data-own-place'));
};

/** What a person does in a panel: from then on the places in it are theirs. */
const HANDS = ['wheel', 'pointerdown', 'touchstart', 'keydown', 'beforeinput'];

/**
 * Puts the places back in a panel shown again: at once, then what is drawn a frame later (a windowed list's rows), and
 * again once it has slid open (decision 0044), since at the strip's width the text is laid out otherwise. What is put
 * back late is only what nobody has moved since.
 */
function scrollBackUntilTouched(one: KeptGroup, scrolls: Scrolled): void {
  one.late?.end();
  const end = () => {
    for (const type of HANDS) one.element.removeEventListener(type, end, true);
    if (one.late === late) one.late = undefined;
  };
  const late = { scrolls, end };
  one.late = late;
  for (const type of HANDS) one.element.addEventListener(type, end, { capture: true, passive: true });
  const again = () => {
    if (one.late === late && bodyInSight(one.element)) scrollBack(scrolls);
  };
  scrollBack(scrolls);
  const frame = new Promise<void>((done) => requestAnimationFrame(() => done(again())));
  const sliding = one.element.closest('.mg-part')?.getAnimations() ?? [];
  void Promise.allSettled([frame, ...sliding.map((each) => each.finished)]).then(() => {
    again();
    end();
  });
}

/** The keyboard does not stay in what has been hidden. */
function letGo(element: HTMLElement): void {
  const at = document.activeElement;
  if (at instanceof HTMLElement && element.contains(at) && (rests(element) || at.closest('.mg-body[hidden]'))) at.blur();
}

/** The dock's own place for what is at rest, or the slot a drawer of this dock holds for a split's part, if it has one. */
const restIn = (box: HTMLElement) => box.querySelector<HTMLElement>(':scope > .mg-resting')!;
const slotIn = (box: HTMLElement, split: string) =>
  [...box.querySelectorAll<HTMLElement>(`[data-away-slot="${CSS.escape(split)}"]`)].find((one) => one.closest('.mg-workbench') === box);

/** A drawer is going, with its slot: what stands there goes to rest first. */
export function restFrom(kept: Kept, box: HTMLElement, slot: HTMLElement): void {
  for (const one of kept.groups.values()) {
    if (!slot.contains(one.element)) continue;
    noteScrolls(one);
    put(restIn(box), one.element);
    letGo(one.element);
  }
}

const wayOf = (one: Drawn) => (one.away === undefined ? one.way : `@${one.away}/${one.way}`);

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
  /** The split whose panel is shown over the middle, or none. */
  shown?: string | null;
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
    const { kept, drawn, box, shown } = this.props;
    const next = new Map(drawn.map((one) => [one.key, one]));
    const changes = (key: string, one: KeptGroup) => {
      const to = next.get(key);
      return one.way !== undefined && (!to || wayOf(to) !== one.way);
    };
    // Before anything is hidden or moved, while its scrolls can still be read: also as the drawer it stands in shuts.
    const closing = (to: Drawn | undefined) => to?.away !== undefined && to.away !== shown;
    if (box.current) for (const [key, one] of kept.groups) if (next.get(key)?.group.folded || closing(next.get(key)) || changes(key, one)) noteScrolls(one);
    // What is at rest stands outside the tree already.
    const moving = [...kept.groups].filter(([key, one]) => changes(key, one) && !atRest(one.element)).map(([, one]) => one.element);
    if (!box.current || !moving.length) return null;
    kept.putBack = noted(moving);
    // Parked at the size it has, so nothing in it is laid out anew, nor a scroll cut short, while it waits.
    const sizes = moving.map((element) => [element, element.offsetWidth, element.offsetHeight] as const);
    for (const [element, width, height] of sizes) {
      const parked = document.createElement('div');
      parked.className = 'mg-parked';
      // What had no size, in a shut drawer, is parked unseen.
      parked.style.cssText = `position:absolute;left:-100000px;top:0;display:${width || height ? 'grid' : 'none'};width:${width}px;height:${height}px`;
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
    for (const each of drawn) {
      const one = kept.groups.get(each.key)!;
      // A part put away stands in its drawer's slot while there is one, else at rest.
      const slot = each.away === undefined ? dock : slotIn(dock, each.away);
      one.awaits = slot ? undefined : each.away;
      const into = slot ? placeAt(slot, each.way) : restIn(dock);
      if (one.element.parentNode !== into) put(into, one.element);
      one.way = wayOf(each);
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
    for (const one of kept.groups.values()) {
      letGo(one.element);
      const scrolls = one.scrolls;
      if (!scrolls || shutting(one.element) || !bodyInSight(one.element)) continue;
      one.scrolls = undefined;
      scrollBackUntilTouched(one, scrolls);
    }
  });
  return null;
}
