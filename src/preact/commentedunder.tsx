// The parts of `CommentedProse layout="under"` (decision 0234): the folded line under the words, what stands in each of
// the page's places, the keyboard and caret kept as a thread moves with its words, and what is read kept still as threads
// open, fold and arrive. The rules of what a line says and where it stands are `core/commented.ts`.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { countSaid, heardSaid, placeOf } from '../core/commented.ts';
import type { Thread } from '../core/comments.ts';
import { Presence } from './presence.tsx';
import type { ProsePlaces } from './proseplaces.tsx';

/** The place of the page the words ending in `node` stand over; null where the page has none there. */
export function placeFor(node: Node, root: Element): Element | null {
  const chain: Element[] = [];
  let one = node.parentElement;
  while (one && one !== root && !one.matches('.mg-prose, .mg-prose-sheet')) {
    chain.push(one);
    one = one.parentElement;
  }
  if (!one || !one.matches('.mg-prose, .mg-prose-sheet')) return null;
  const at = chain[placeOf(chain.map((each) => each.tagName))];
  if (!at) return null;
  if (at.tagName === 'LI') return at.querySelector(':scope > .mg-prose-place, :scope > .mg-prose-task-body > .mg-prose-place');
  return at.nextElementSibling?.matches('.mg-prose-place') ? at.nextElementSibling : null;
}

/** What stands in each place of the page: the threads' ids in order, drawn as `draw` says now. */
export class Standing implements ProsePlaces {
  draw: (id: string) => ComponentChildren = () => null;
  private here = new Map<Element, readonly string[]>();
  private heard = new Map<Element, () => void>();
  at = (place: Element): ComponentChildren => this.here.get(place)?.map((id) => this.draw(id)) ?? null;
  listen = (place: Element, again: () => void) => {
    this.heard.set(place, again);
    return () => void this.heard.delete(place);
  };
  /** Every place that has something, or had, is drawn again. */
  set(next: Map<Element, string[]>): void {
    const touched = new Set([...this.here.keys(), ...next.keys()]);
    this.here = next;
    for (const place of touched) this.heard.get(place)?.();
  }
}

/** Which thread's box has the keyboard, and where its caret is. */
export interface Caret {
  id: string;
  start: number;
  end: number;
}

/**
 * The box of a thread the keyboard is in, remembered: a thread that moves with its words is drawn anew, and its box is to
 * have the keyboard again. Forgotten once somebody takes the keyboard elsewhere.
 */
export function useCaret(root: RefObject<HTMLElement | null>, on: boolean): RefObject<Caret | null> {
  const kept = useRef<Caret | null>(null);
  useEffect(() => {
    if (!on) return;
    const note = () => {
      const box = document.activeElement;
      // Nowhere: a box taken out of the page, which is what this is for.
      if (!box || box === document.body) return;
      const id = box.closest<HTMLElement>('[data-under]')?.dataset.under;
      kept.current = id && box instanceof HTMLTextAreaElement && root.current?.contains(box) ? { id, start: box.selectionStart, end: box.selectionEnd } : null;
    };
    // Let go of by a press elsewhere or Esc: the box is still in the page a moment later, and has not the keyboard.
    const left = (event: Event) => {
      const box = event.target as Element;
      setTimeout(() => {
        if (box.isConnected && document.activeElement === document.body) kept.current = null;
      });
    };
    const heard: [string, (event: Event) => void][] = [['focusin', note], ['input', note], ['keyup', note], ['selectionchange', note], ['focusout', left]];
    for (const [name, one] of heard) document.addEventListener(name, one, true);
    return () => heard.forEach(([name, one]) => document.removeEventListener(name, one, true));
  }, [on]);
  return kept;
}

/** The least of a quote worth showing, in ems: about twelve letters. */
const LEAST_QUOTE = 6;

/** Leaves the name out of each line whose quote would have less than about twelve letters beside it. All read after all are written. */
function fit(lines: readonly HTMLElement[]): void {
  for (const line of lines) line.removeAttribute('data-short');
  const short = lines.filter((line) => {
    const quote = line.querySelector('q')!;
    return quote.clientWidth + 0.5 < Math.min(quote.scrollWidth, LEAST_QUOTE * parseFloat(getComputedStyle(quote).fontSize));
  });
  for (const line of short) line.setAttribute('data-short', '');
}

/** Lines whose words changed, fitted together: one by one, each would have the page laid out again. */
const waiting = new Set<HTMLElement>();
function fitSoon(line: HTMLElement): void {
  if (!waiting.size) queueMicrotask(() => (fit([...waiting].filter((one) => one.isConnected)), waiting.clear()));
  waiting.add(line);
}

let widths: ResizeObserver | null = null;
const fitted = () => (widths ??= new ResizeObserver((heard) => fit(heard.map((one) => one.target as HTMLElement))));

function FoldedLine({ thread, me, open, onPress }: { thread: Thread; me: string; open: boolean; onPress: (line: HTMLElement) => void }) {
  const line = useRef<HTMLButtonElement>(null);
  const { count, who } = countSaid(thread.said, me);
  useLayoutEffect(() => {
    const one = line.current!;
    fitted().observe(one);
    return () => fitted().unobserve(one);
  }, []);
  useLayoutEffect(() => fitSoon(line.current!), [count, who, thread.anchor.quote, thread.resolved]);
  return (
    <button ref={line} type="button" class="mg-commented-line mg-commented-folded" aria-expanded={open} aria-label={heardSaid(thread.anchor.quote, thread.said, me, thread.resolved)} onClick={() => onPress(line.current!)}>
      {thread.resolved && <span class="mg-commented-was">Resolved:</span>}
      <q>{thread.anchor.quote}</q>
      <span class="mg-commented-count">
        {count}
        <span class="mg-commented-who">{who}</span>
      </span>
    </button>
  );
}

export interface UnderProps {
  id: string;
  /** Its thread; none for a new comment being written, which has no line. */
  thread: Thread | null;
  me: string;
  open: boolean;
  caret: RefObject<Caret | null>;
  onPress: (line: HTMLElement) => void;
  /** Told a new comment's box is drawn, once, so that it may be brought into sight. */
  onShown?: (one: HTMLElement) => void;
  children: ComponentChildren;
}

/** A thread under its words: its line and, open, what was said. */
export function Under({ id, thread, me, open, caret, onPress, onShown, children }: UnderProps) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => onShown?.(root.current!), []);
  // Moved with its words, the box that had the keyboard has it again, its caret where it stood.
  useLayoutEffect(() => {
    const kept = caret.current;
    const has = document.activeElement;
    if (kept?.id !== id || (has && has !== document.body && !(has.closest('[data-under]') && has.closest('[data-under]') !== root.current && has.closest('[data-under]')!.getAttribute('data-under') === id))) return;
    const box = root.current!.querySelector('textarea');
    if (!box) return;
    const { start, end } = kept;
    box.focus({ preventScroll: true });
    box.setSelectionRange(start, end);
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !thread || !open) return;
    // With words in the box, Esc lets the box go as it does anywhere.
    if (event.target instanceof HTMLTextAreaElement && event.target.value !== '') return;
    // Heard on the way down, before the box takes the key to let itself go.
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    const line = root.current!.querySelector<HTMLElement>('.mg-commented-folded')!;
    onPress(line);
    line.focus({ preventScroll: true });
  };
  return (
    <div ref={root} class="mg-commented-under" data-under={id} onKeyDownCapture={onKeyDown}>
      {thread && <FoldedLine thread={thread} me={me} open={open} onPress={onPress} />}
      {/* It comes softly and goes at once: one still leaving would hold what is under it down and let it jump after. */}
      {thread ? (
        <Presence show={open} kind="slide-down" distance="6px" duration={{ leave: 0 }}>
          <div class="mg-commented-opened">{children}</div>
        </Presence>
      ) : (
        children
      )}
    </div>
  );
}

/** The nearest box round `from` that scrolls up and down, or the page's own. */
function scrollerOf(from: Element): Element {
  for (let one: Element | null = from; one; one = one.parentElement) {
    if (one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY)) return one;
  }
  return document.scrollingElement!;
}

interface Kept {
  scroller: Element;
  scroll: number;
  /** What is held where it is, the first that is still in the page: any after it stand by should it go. */
  held: { element: Element; top: number }[];
}

/**
 * What is read kept still as the page grows or shrinks over it. That is what stands first in sight, taken anew after a
 * scroll of the reader's. A line just pressed (`press`: it is brought into sight where it is not), marked words pressed
 * or the words a new comment is begun on (`hold`) are held instead, but only for that change: once it is drawn and laid
 * out, what stands first in sight is held again. Were they held longer, a later change over them would move the page to
 * keep in place a line nobody is reading any more (moonglass-444).
 *
 * The first in sight may go with a change itself (its line resolved, its thread folded), so the first block of the page
 * in sight stands by. The browser's own anchoring is turned off meanwhile, so that only one of the two moves the page.
 */
export function useStill(root: RefObject<HTMLElement | null>, page: RefObject<HTMLElement | null>, on: boolean): { press: (line: Element) => void; hold: (element: Element) => void } {
  const kept = useRef<Kept | null>(null);
  const still = useMemo(() => {
    // The one box whose anchoring is off now, and what it said before.
    let off: { box: HTMLElement; was: string } | null = null;
    const giveBack = () => {
      if (off) off.box.style.overflowAnchor = off.was;
      off = null;
    };
    const keep = (elements: Element[]) => {
      const scroller = scrollerOf(root.current!) as HTMLElement;
      if (off?.box !== scroller) {
        giveBack();
        off = { box: scroller, was: scroller.style.overflowAnchor };
        scroller.style.overflowAnchor = 'none';
      }
      kept.current = { scroller, scroll: scroller.scrollTop, held: elements.map((element) => ({ element, top: element.getBoundingClientRect().top })) };
    };
    const pick = () => {
      const at = page.current;
      if (!at) return;
      const scroller = scrollerOf(root.current!);
      const box = at.getBoundingClientRect();
      const view = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
      const found: Element[] = [];
      for (let y = Math.max(view.top, box.top) + 4; y < Math.min(view.bottom, box.bottom, innerHeight); y += 12) {
        // A comment of an open thread, or a block of the page. One with an open thread or a new comment's box in it is not
        // held by its top, since what grows in it would move what is read.
        const one = document.elementFromPoint(box.left + Math.min(40, box.width / 2), y)?.closest('.mg-said, p, li, h1, h2, h3, h4, h5, h6, pre, table, .mg-commented-folded');
        if (!one || one === found[0] || !at.contains(one) || one.querySelector('.mg-commented-opened, [data-under="new"]')) continue;
        // Behind the first, only a block of the page's own stands by: nothing of a thread's.
        const own = !one.closest('[data-under]');
        if (!found.length || own) found.push(one);
        if (found.length > 1) break;
      }
      if (found.length) keep(found);
    };
    let frame = 0;
    // Preact draws a change before the next frame, and that frame lays it out: at the one after, it is done.
    const hold = (element: Element) => {
      keep([element]);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (restore(), pick()))));
    };
    // A line out of sight is brought to the edge by the box that scrolls alone, never the boxes round it.
    const inSight = (element: Element) => {
      const scroller = scrollerOf(root.current!);
      const view = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
      const at = element.getBoundingClientRect();
      if (at.top < view.top) scroller.scrollTop += at.top - view.top;
      else if (at.bottom > view.bottom) scroller.scrollTop += at.bottom - view.bottom;
    };
    const restore = () => {
      const one = kept.current;
      const there = one?.held.find((each) => each.element.isConnected);
      if (!one || !there) return pick();
      // Only what moved by the page's own layout: a scroll since is left as it is.
      const moved = there.element.getBoundingClientRect().top + (one.scroller.scrollTop - one.scroll) - there.top;
      if (Math.abs(moved) > 0.5) one.scroller.scrollTop += moved;
      // Where the first has gone, what is first in sight now is taken.
      if (there !== one.held[0]) return pick();
      keep(one.held.filter((each) => each.element.isConnected).map((each) => each.element));
    };
    const scrolled = () => {
      const one = kept.current;
      if (!one || Math.abs(one.scroller.scrollTop - one.scroll) > 0.5) pick();
    };
    const press = (line: Element) => (inSight(line), hold(line));
    const stop = () => {
      cancelAnimationFrame(frame);
      giveBack();
    };
    return { press, hold, restore, scrolled, stop };
  }, []);
  useEffect(() => {
    if (!on) return;
    const sized = new ResizeObserver(still.restore);
    sized.observe(page.current!);
    const changed = new MutationObserver(still.restore);
    changed.observe(page.current!, { childList: true, subtree: true });
    document.addEventListener('scroll', still.scrolled, { capture: true, passive: true });
    return () => {
      sized.disconnect();
      changed.disconnect();
      document.removeEventListener('scroll', still.scrolled, true);
      still.stop();
    };
  }, [on]);
  return still;
}
