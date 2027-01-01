// The parts of `CommentedProse layout="under"` (decision 0234): the folded line under the words, what stands in each of
// the page's places, the keyboard and caret kept as a thread moves with its words, and what is read kept still as threads
// open, fold and arrive. The rules of what a line says and where it stands are `core/commented.ts`.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { countSaid, heardSaid, placeOf, readNow } from '../core/commented.ts';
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

/** What may be held where it is: a block of the page, a comment, a folded line. */
const HELD = '.mg-said, p, li, h1, h2, h3, h4, h5, h6, pre, table, .mg-commented-folded';
/** The page's own blocks, which a new version is compared by. */
const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, pre, table';

/** The page's blocks and what each says, the threads in its places left out. */
interface Said {
  blocks: Element[];
  words: string[];
}

function wordsOf(block: Element): string {
  if (!block.querySelector('.mg-prose-place')) return block.textContent!;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let words = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!node.parentElement!.closest('.mg-prose-place')) words += node.nodeValue;
  return words;
}

function saidBy(page: Element): Said {
  const blocks = [...page.querySelectorAll(BLOCKS)].filter((one) => !one.closest('.mg-prose-place, [data-under]'));
  return { blocks, words: blocks.map(wordsOf) };
}

interface Held {
  element: Element;
  top: number;
  /** Where it is in a thread: that thread's id, and which of what may be held in it this is. */
  thread: string | undefined;
  nth: number;
  /** Where it is a block of the page: which. -1 where it is neither. */
  at: number;
}

interface Kept {
  scroller: Element;
  scroll: number;
  /** What the page said when `held` was taken. */
  page: Said;
  /** What is held where it is, the first that is still in the page: any after it stand by should it go. */
  held: Held[];
}

/**
 * What is read kept still as the page grows or shrinks over it. That is what stands first in sight, taken anew after a
 * scroll of the reader's.
 *
 * A new version of the page may leave an element with the words of another, since `Prose` keeps its elements by their
 * place. So a block is held by what it says (`readNow`), and something in a thread by the thread's id, as a thread that
 * follows its words is drawn anew. What already stands where it stood is not moved, so an app that puts the words back
 * itself does not have them moved twice.
 *
 * A line just pressed (`press`: it is brought into sight where it is not), marked words pressed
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
    // What the page says, read again only after its words change.
    let read: Said | null = null;
    const said = () => (read ??= saidBy(page.current!));
    const keep = (elements: Element[]) => {
      const now = said();
      const scroller = scrollerOf(root.current!) as HTMLElement;
      if (off?.box !== scroller) {
        giveBack();
        off = { box: scroller, was: scroller.style.overflowAnchor };
        scroller.style.overflowAnchor = 'none';
      }
      const held = elements.map((element) => {
        const thread = element.closest<HTMLElement>('[data-under]');
        const nth = thread ? [...thread.querySelectorAll(HELD)].indexOf(element) : -1;
        return { element, top: element.getBoundingClientRect().top, thread: thread?.dataset.under, nth, at: thread ? -1 : now.blocks.indexOf(element) };
      });
      kept.current = { scroller, scroll: scroller.scrollTop, page: now, held };
    };
    /** What was held as it is in the page now; `gone` where a new version took it and this is what came instead. */
    const found = (each: Held, was: Said, now: Said): { element: Element; at: number; gone: boolean } | null => {
      const { element, thread, nth } = each;
      if (thread !== undefined) {
        const same = element.isConnected && element.closest<HTMLElement>('[data-under]')?.dataset.under === thread;
        const one = same ? element : page.current!.querySelector(`[data-under="${CSS.escape(thread)}"]`)?.querySelectorAll(HELD)[nth];
        return one ? { element: one, at: -1, gone: false } : null;
      }
      if (each.at < 0) return element.isConnected ? { element, at: -1, gone: false } : null;
      const to = was === now ? { at: each.at, gone: false } : readNow(was.words, now.words, each.at);
      return to.at < 0 ? null : { element: now.blocks[to.at]!, ...to };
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
        const one = document.elementFromPoint(box.left + Math.min(40, box.width / 2), y)?.closest(HELD);
        if (!one || one === found[0] || !at.contains(one) || one.querySelector('.mg-commented-opened, [data-under="new"]')) continue;
        // Behind the first, only a block of the page's own stands by: nothing of a thread's.
        const own = !one.closest('[data-under]');
        if (!found.length || own) found.push(one);
        if (found.length > 1) break;
      }
      if (found.length) keep(found);
    };
    let frame = 0;
    // While a change is on its way what is held keeps the places it had, whatever stands elsewhere half way through.
    let holding = false;
    // Preact draws a change before the next frame, and that frame lays it out: at the one after, it is done.
    const untilDrawn = () => {
      holding = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (restore(), (holding = false), pick()))));
    };
    const hold = (element: Element) => {
      keep([element.closest(HELD) ?? element]);
      untilDrawn();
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
      if (!one) return pick();
      const now = said();
      // A new version: held by these places until it is drawn whole, its threads moved to their words.
      if (now !== one.page && (now.words.length !== one.page.words.length || now.words.some((words, at) => words !== one.page.words[at]))) untilDrawn();
      const all = one.held.map((each) => ({ each, is: found(each, one.page, now) }));
      const there = all.find((each) => each.is);
      if (!there) return pick();
      // One that came in the place of what was taken away is not put out of sight above.
      const over = one.scroller === document.scrollingElement ? 0 : one.scroller.getBoundingClientRect().top;
      const wanted = (each: Held, gone: boolean) => (gone ? Math.max(each.top, over) : each.top);
      const top = there.is!.element.getBoundingClientRect().top;
      const want = wanted(there.each, there.is!.gone);
      // Only what moved by the page's own layout: a scroll since is left as it is. Where it stands as it stood, an app
      // has put it back itself, and that scroll is not to be undone by moving it again.
      const scrolledBy = one.scroller.scrollTop - one.scroll;
      const back = Math.abs(scrolledBy) > 0.5 && Math.abs(top - want) <= 1;
      const since = back ? 0 : scrolledBy;
      const moved = back ? 0 : top + since - want;
      if (Math.abs(moved) > 0.5) one.scroller.scrollTop += moved;
      if (holding) {
        // The places held move with a scroll made since, so that a pass after this one does not undo it.
        one.held = all.map(({ each, is }) => (is ? { ...each, element: is.element, at: is.at, top: wanted(each, is.gone) - since } : { ...each, top: each.top - since }));
        one.page = now;
        one.scroll = one.scroller.scrollTop;
        return;
      }
      // Where the first has gone, what is first in sight now is taken.
      if (there.each !== one.held[0]) return pick();
      keep(all.flatMap(({ is }) => (is ? [is.element] : [])));
    };
    /** The page's words may have changed; what changes in a place is no word of it. */
    const changed = (records: MutationRecord[]) => {
      if (!records.every((one) => (one.target instanceof Element ? one.target : one.target.parentElement)?.closest('.mg-prose-place'))) read = null;
      restore();
    };
    const scrolled = () => {
      const one = kept.current;
      if (!one || Math.abs(one.scroller.scrollTop - one.scroll) > 0.5) pick();
    };
    const press = (line: Element) => (inSight(line), hold(line));
    // Turned on again, in the under layout once more, the page is drawn anew: nothing of before is held or known.
    const stop = () => {
      cancelAnimationFrame(frame);
      holding = false;
      read = kept.current = null;
      giveBack();
    };
    return { press, hold, restore, changed, scrolled, stop };
  }, []);
  useEffect(() => {
    if (!on) return;
    const sized = new ResizeObserver(still.restore);
    sized.observe(page.current!);
    const changed = new MutationObserver(still.changed);
    changed.observe(page.current!, { childList: true, subtree: true, characterData: true });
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
