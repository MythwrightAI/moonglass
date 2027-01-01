// What is read of a `CommentedProse`, in each of its layouts, and of a `CommentedText` kept where it is on the screen as
// a new version comes in. The rule of where a block stands in a new version is `readNow` in `core/commented.ts`.

import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { Paragraphs } from '../core/commented.ts';
import { paragraphsOf, readNow } from '../core/commented.ts';

/** The nearest box round `from` that scrolls up and down, or the page's own. */
function scrollerOf(from: Element): HTMLElement {
  for (let one: Element | null = from; one; one = one.parentElement) {
    if (one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY)) return one as HTMLElement;
  }
  return document.scrollingElement as HTMLElement;
}

/** From where to where on the screen what scrolls is seen. */
const viewOf = (scroller: HTMLElement): { top: number; bottom: number } => (scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect());

/** The browser's own anchoring, off in one box at a time and then as that box had it. */
function anchoring() {
  let off: { box: HTMLElement; was: string } | null = null;
  const giveBack = () => {
    if (off) off.box.style.overflowAnchor = off.was;
    off = null;
  };
  const turnOff = (box: HTMLElement) => {
    if (off?.box === box) return;
    giveBack();
    off = { box, was: box.style.overflowAnchor };
    box.style.overflowAnchor = 'none';
  };
  return { turnOff, giveBack };
}

/** A line of the list after the page. The lines of code an app draws in its page say `data-line` too, and are none. */
const LINE = '.mg-commented-line[data-line]';
/** What may be held where it is: a block of the page, a comment, a folded line, a line of the list. */
const HELD = `.mg-said, p, li, h1, h2, h3, h4, h5, h6, pre, table, .mg-commented-folded, ${LINE}`;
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
  /** Where it is in a thread under its words: that thread's id, and which of what may be held in it this is. */
  thread: string | undefined;
  nth: number;
  /** Where it is a line of the list: its thread's id, then those of the lines after it and, nearest first, before it. */
  lines: string[] | undefined;
  /** The threads whose words were gone already, their lines behind the others. */
  lost: ReadonlySet<string>;
  /** Where it is a block of the page: which. -1 where it is none. */
  at: number;
}

interface Kept {
  scroller: HTMLElement;
  scroll: number;
  /** What the page said when `held` was taken. */
  page: Said;
  /** What is held where it is, the first that is still in the page: any after it stand by should it go. */
  held: Held[];
}

/**
 * What is read kept still. That is what stands first in sight, taken anew after a scroll of the reader's.
 *
 * A new version of the page may leave an element with the words of another, since `Prose` keeps its elements by their
 * place, and the browser's own anchoring holds elements. So a block is held by what it says (`readNow`), and something
 * in a thread or a line of the list by the thread's id, as a thread that follows its words is drawn anew. What already
 * stands where it stood is not moved, so an app that puts the words back itself does not have them moved twice.
 *
 * The layouts differ in one thing (`always`). Under their words (`under`), threads open, fold and arrive among the
 * words, so what is read is held at every change of the page's size, the browser's anchoring is off the whole time, and
 * a scroll made since is the reader's and left as it is. Beside the page (`margin`) and before its list (`list`) the
 * browser holds the page as it does anywhere, and only a new version of the words is held here: its anchoring is off
 * from the moment that is heard until it is drawn, then as it was. The browser may have scrolled for the wrong element
 * before the change is heard, so a scroll that no scroll event has told of yet is not taken for the reader's: one the
 * reader makes in that very frame is lost. At any other change of size the places are only taken anew.
 *
 * Under their words, a line just pressed (`press`: it is brought into sight where it is not), marked words pressed
 * or the words a new comment is begun on (`hold`) are held instead, but only for that change: once it is drawn and laid
 * out, what stands first in sight is held again. Were they held longer, a later change over them would move the page to
 * keep in place a line nobody is reading any more (moonglass-444).
 *
 * The first in sight may go with a change itself (its line resolved, its thread folded, its words taken away), so the
 * first block of the page in sight stands by.
 */
export function useStill(root: RefObject<HTMLElement | null>, page: RefObject<HTMLElement | null>, layout: 'margin' | 'list' | 'under'): { press: (line: Element) => void; hold: (element: Element) => void } {
  const kept = useRef<Kept | null>(null);
  const still = useMemo(() => {
    let always = false;
    const { turnOff, giveBack } = anchoring();
    // What the page says, read again only after its words change.
    let read: Said | null = null;
    const said = () => (read ??= saidBy(page.current!));
    const linesNow = () => [...root.current!.querySelectorAll<HTMLElement>(LINE)];
    const keep = (elements: Element[]) => {
      const now = said();
      const scroller = scrollerOf(root.current!);
      if (always) turnOff(scroller);
      const held = elements.map((element) => {
        const thread = element.closest<HTMLElement>('[data-under]');
        const nth = thread ? [...thread.querySelectorAll(HELD)].indexOf(element) : -1;
        const line = element.matches(LINE) ? (element as HTMLElement).dataset.line : undefined;
        const all = line === undefined ? [] : linesNow();
        const ids = all.map((one) => one.dataset.line!);
        const from = ids.indexOf(line!);
        const lines = line === undefined ? undefined : [...ids.slice(from), ...ids.slice(0, from).reverse()];
        const lost = new Set(all.filter((one) => one.dataset.lost !== undefined).map((one) => one.dataset.line!));
        return { element, top: element.getBoundingClientRect().top, thread: thread?.dataset.under, nth, lines, lost, at: thread || lines ? -1 : now.blocks.indexOf(element) };
      });
      kept.current = { scroller, scroll: scroller.scrollTop, page: now, held };
    };
    /** What was held as it is in the page now; `gone` where it was taken away and this is what came instead. */
    const found = (each: Held, was: Said, now: Said): { element: Element; at: number; gone: boolean } | null => {
      const { element, thread, nth, lines } = each;
      if (lines) {
        // A line whose words have just gone is moved behind the others, where nothing could be scrolled to keep it in
        // its place: it counts as gone, and the next line comes instead.
        for (const id of lines) {
          const line = root.current!.querySelector<HTMLElement>(`${LINE}[data-line="${CSS.escape(id)}"]`);
          if (line && (line.dataset.lost === undefined || each.lost.has(id))) return { element: line, at: -1, gone: id !== lines[0] };
        }
        return null;
      }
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
      const list = root.current!.querySelector('.mg-commented-list');
      const box = at.getBoundingClientRect();
      const view = viewOf(scroller);
      const end = (list ?? at).getBoundingClientRect().bottom;
      const found: Element[] = [];
      for (let y = Math.max(view.top, box.top) + 4; y < Math.min(view.bottom, end, innerHeight); y += 12) {
        // A comment of an open thread, a block of the page or a line of its list. A block with an open thread or a new
        // comment's box in it is not held by its top, since what grows in it would move what is read. The comment held
        // at the foot of the list's view covers what is under it, and is none of these.
        // Looked for past a list's indent, also where a margin has left the page a very narrow column.
        const one = document.elementFromPoint(box.left + Math.min(40, box.width * 0.75), y)?.closest(HELD);
        if (!one || one === found[0] || !(at.contains(one) || list?.contains(one)) || one.querySelector('.mg-commented-opened, [data-under="new"]')) continue;
        // Behind the first, only a block of the page's own or a line stands by: nothing of a thread's.
        const own = !one.closest('[data-under]');
        if (!found.length || own) found.push(one);
        if (found.length > 1) break;
      }
      if (found.length) keep(found);
      // Read past the page's end, beside a margin taller than it, nothing is held.
      else if (!always) kept.current = null;
    };
    let frame = 0;
    // While a change is on its way what is held keeps the places it had, whatever stands elsewhere half way through.
    let holding = false;
    // Preact draws a change before the next frame, and that frame lays it out: at the one after, it is done.
    const untilDrawn = () => {
      holding = true;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(
        () =>
          (frame = requestAnimationFrame(() => {
            restore();
            holding = false;
            if (!always) giveBack();
            pick();
          })),
      );
    };
    const hold = (element: Element) => {
      keep([element.closest(HELD) ?? element]);
      untilDrawn();
    };
    // A line out of sight is brought to the edge by the box that scrolls alone, never the boxes round it.
    const inSight = (element: Element) => {
      const scroller = scrollerOf(root.current!);
      const view = viewOf(scroller);
      const at = element.getBoundingClientRect();
      if (at.top < view.top) scroller.scrollTop += at.top - view.top;
      else if (at.bottom > view.bottom) scroller.scrollTop += at.bottom - view.bottom;
    };
    const restore = () => {
      const one = kept.current;
      if (!one) return pick();
      const now = said();
      // A new version: held by these places until it is drawn whole, its threads moved to their words.
      if (now !== one.page && (now.words.length !== one.page.words.length || now.words.some((words, at) => words !== one.page.words[at]))) {
        turnOff(one.scroller);
        untilDrawn();
      }
      // Any other change beside the page or before its list is the browser's to hold.
      if (!always && !holding) return pick();
      const all = one.held.map((each) => ({ each, is: found(each, one.page, now) }));
      const there = all.find((each) => each.is);
      if (!there) return pick();
      // One that came in the place of what was taken away is not put out of sight above.
      const over = viewOf(one.scroller).top;
      const wanted = (each: Held, gone: boolean) => (gone ? Math.max(each.top, over) : each.top);
      const top = there.is!.element.getBoundingClientRect().top;
      const want = wanted(there.each, there.is!.gone);
      // Under their words, only what moved by the page's own layout: a scroll since is left as it is. Where it stands as
      // it stood, an app has put it back itself, and that scroll is not to be undone by moving it again.
      const scrolledBy = always ? one.scroller.scrollTop - one.scroll : 0;
      const back = Math.abs(scrolledBy) > 0.5 && Math.abs(top - want) <= 1;
      const since = back ? 0 : scrolledBy;
      const moved = back ? 0 : top + since - want;
      if (Math.abs(moved) > 0.5) one.scroller.scrollTop += moved;
      if (holding) {
        // The places held move with a scroll made since, so that a pass after this one does not undo it.
        one.held = all.map(({ each, is }) => (is ? { ...each, element: is.element, at: is.at, lines: each.lines?.slice(each.lines.indexOf((is.element as HTMLElement).dataset.line!)), top: wanted(each, is.gone) - since } : { ...each, top: each.top - since }));
        one.page = now;
        one.scroll = one.scroller.scrollTop;
        return;
      }
      // Where the first has gone, what is first in sight now is taken.
      if (there.each !== one.held[0]) return pick();
      keep(all.flatMap(({ is }) => (is ? [is.element] : [])));
    };
    /** The page's words may have changed; what changes in a place, or outside the page, is no word of it. */
    const changed = (records: MutationRecord[]) => {
      const word = (one: MutationRecord) => page.current!.contains(one.target) && !(one.target instanceof Element ? one.target : one.target.parentElement)?.closest('.mg-prose-place');
      if (records.some(word)) read = null;
      restore();
    };
    const scrolled = () => {
      const one = kept.current;
      if (!one || Math.abs(one.scroller.scrollTop - one.scroll) > 0.5) pick();
    };
    const press = (line: Element) => (inSight(line), hold(line));
    const start = (under: boolean) => {
      always = under;
    };
    // Turned on again the page is drawn anew: nothing of before is held or known.
    const stop = () => {
      cancelAnimationFrame(frame);
      holding = false;
      read = kept.current = null;
      giveBack();
    };
    return { press, hold, restore, changed, scrolled, start, stop };
  }, []);
  useEffect(() => {
    const under = layout === 'under';
    still.start(under);
    const sized = new ResizeObserver(still.restore);
    sized.observe(page.current!);
    // Beside the page and before its list, the places are taken anew as anything round the page grows too, and the
    // list after the page is drawn anew with a new version.
    if (!under) for (let one: Element | null = root.current; one; one = one.parentElement) sized.observe(one);
    const changed = new MutationObserver(still.changed);
    changed.observe(under ? page.current! : root.current!, { childList: true, subtree: true, characterData: true });
    document.addEventListener('scroll', still.scrolled, { capture: true, passive: true });
    return () => {
      sized.disconnect();
      changed.disconnect();
      document.removeEventListener('scroll', still.scrolled, true);
      still.stop();
    };
  }, [layout]);
  return still;
}

/** Where on the screen a letter of the text drawn in `box` is, found by counting through its words, marked or not. */
function lettersOf(box: Element): (at: number) => DOMRect {
  const pieces: { node: Text; from: number }[] = [];
  let from = 0;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    pieces.push({ node, from });
    from += node.length;
  }
  const range = document.createRange();
  return (at) => {
    const one = pieces.findLast((each) => each.from <= at)!;
    range.setStart(one.node, at - one.from);
    range.setEnd(one.node, at - one.from + 1);
    return range.getBoundingClientRect();
  };
}

/**
 * The same for a plain `text` drawn in `words`, which has no element for a paragraph (moonglass-459). What is read is the
 * first paragraph in sight, held by its first letter, also where that is above the view.
 *
 * The part is given its text, so it knows of a new version before it draws it: only then is it read where things stand,
 * and a scroll costs nothing and is never lost, one made in that very frame neither. What is read is put back at once as
 * the version is drawn, and the browser's anchoring is off until the frame is laid out. By then an app may have put the
 * words back itself by how much taller its page is, which moved them twice: that is taken back. Any other scroll an app
 * makes as it draws a version is meant, and left. Below the text's end, beside a taller margin, nothing is held.
 *
 * Called after the layout effect that places the threads, since that one sets how tall the margin is.
 */
export function useStillText(root: RefObject<HTMLElement | null>, words: RefObject<HTMLElement | null>, text: string): void {
  const still = useMemo(() => {
    const { turnOff, giveBack } = anchoring();
    let drawn: string | null = null;
    /** What is read as a new version is about to be drawn: which paragraph, where its first letter stands, how tall all is. */
    let read: { scroller: HTMLElement; said: Paragraphs; at: number; top: number; tall: number } | null = null;
    /** What was put back, until the frame is laid out: where its first letter is in the text and is to stand. */
    let held: { scroller: HTMLElement; letter: number; top: number; scroll: number; grown: number } | null = null;
    let watch: ResizeObserver | null = null;
    const laidOut = () => {
      if (!held) return;
      const { scroller, letter, top, scroll, grown } = held;
      const since = scroller.scrollTop - scroll;
      const meant = Math.abs(since - grown) <= 1 ? 0 : since;
      const off = lettersOf(words.current!)(letter).top + meant - top;
      if (Math.abs(off) > 0.5) scroller.scrollTop += off;
      held = null;
      giveBack();
    };
    const sightOf = (scroller: HTMLElement) => {
      const view = viewOf(scroller);
      return { top: Math.max(view.top, 0), bottom: Math.min(view.bottom, innerHeight) };
    };
    const before = (next: string) => {
      if (drawn === null || next === drawn || !words.current) return;
      read = held = null;
      const scroller = scrollerOf(root.current!);
      const sight = sightOf(scroller);
      const said = paragraphsOf(drawn);
      const letter = lettersOf(words.current);
      // By halves, as a text may have thousands: the first whose last line is in sight, by half of its height or more.
      let at = 0;
      for (let end = said.words.length; at < end; ) {
        const half = (at + end) >> 1;
        const last = letter(said.last[half]!);
        if (last.top + last.height / 2 > sight.top) end = half;
        else at = half + 1;
      }
      const top = at < said.words.length ? letter(said.first[at]!).top : Infinity;
      if (top >= sight.bottom) return giveBack();
      read = { scroller, said, at, top, tall: scroller.scrollHeight };
      turnOff(scroller);
    };
    const after = (now: string) => {
      drawn = now;
      if (!read) return;
      const said = paragraphsOf(now);
      const to = readNow(read.said.words, said.words, read.at);
      if (to.at < 0) return giveBack();
      // A text that fitted its box until now scrolls there from this version on.
      const scroller = read.scroller === document.scrollingElement ? scrollerOf(root.current!) : read.scroller;
      turnOff(scroller);
      // One that came in the place of what was taken away is not put out of sight above.
      const top = to.gone ? Math.max(read.top, sightOf(scroller).top) : read.top;
      const letter = said.first[to.at]!;
      const off = lettersOf(words.current!)(letter).top - top;
      if (Math.abs(off) > 0.5) scroller.scrollTop += off;
      held = { scroller, letter, top, scroll: scroller.scrollTop, grown: scroller.scrollHeight - read.tall };
      read = null;
      // Watched anew, it is told of once the frame is laid out, whether its size has changed or not.
      watch!.unobserve(words.current!);
      watch!.observe(words.current!);
    };
    const start = () => {
      watch = new ResizeObserver(laidOut);
      return () => {
        watch!.disconnect();
        read = held = null;
        giveBack();
      };
    };
    return { before, after, start };
  }, []);
  still.before(text);
  useLayoutEffect(still.start, []);
  useLayoutEffect(() => still.after(text), [text]);
}
