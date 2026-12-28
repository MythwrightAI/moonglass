// The sentence an outline says a move or a change was refused with, held in sight over its lines (moonglass-404).
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

const SCROLLS = /auto|scroll/;
/** The most of a strip over the sentence: less than the room every line above it leaves, so that at the top of the list it hides none. */
const STRIP = 4;

/** The box round an element that would hold what sticks in it, or the page. */
function holderOf(element: Element): Element {
  for (let up = element.parentElement; up; up = up.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(up).overflowY)) return up;
  return document.scrollingElement!;
}

const moves = (box: Element) => box.scrollHeight > box.clientHeight;

/**
 * Stands the sentence at the top of what scrolls, under a head that stays there, and after a refusal by the keys scrolls
 * the line with the keyboard clear of it. Returns what puts the panel back as it was.
 */
function stand(said: HTMLElement, tree: HTMLElement, byKeys: boolean): () => void {
  const panel = said.parentElement!;
  // A panel grown to its lines in a box that scrolls moves nothing itself, yet would hold the sentence to itself.
  const grown = SCROLLS.test(getComputedStyle(panel).overflowY) && !moves(panel) && panel.scrollWidth <= panel.clientWidth && moves(holderOf(panel));
  if (grown) panel.style.overflow = 'visible';
  const holder = holderOf(said);
  const head = panel.querySelector<HTMLElement>(':scope > .mg-outline-head');
  const headStyle = head && getComputedStyle(head);
  const under = headStyle?.position === 'sticky' ? (parseFloat(headStyle.top) || 0) + head!.offsetHeight : 0;
  // It sticks inside the box's padding, where a strip of a line would show over it: a small one is covered, and in a box
  // with more it sticks that much higher.
  const padding = !under && moves(holder) ? parseFloat(getComputedStyle(holder).paddingTop) || 0 : 0;
  const strip = Math.min(padding, STRIP);
  said.style.top = `${under + strip - padding}px`;
  said.style.setProperty('--mg-outline-said-over', `${strip}px`);
  // A tree that scrolls by itself has the sentence over it and never on it.
  const line = byKeys && !SCROLLS.test(getComputedStyle(tree).overflowY) && tree.contains(document.activeElement) ? document.activeElement!.closest('.mg-outline-line') : null;
  if (line) {
    const [at, over] = [line.getBoundingClientRect(), said.getBoundingClientRect()];
    if (at.top < over.bottom && at.bottom > over.top) holder.scrollBy({ top: Math.floor(at.top - over.bottom), behavior: 'instant' });
  }
  return () => {
    if (grown) panel.style.overflow = '';
  };
}

export function OutlineSaid({ said, carrying, tree, byKeys, onPress, onPointed }: {
  said: { why: string };
  /** A line is being carried: the sentence is not drawn, lest a drop land on a line hidden under it, but keeps its room
      so that no line moves under the pointer. */
  carrying: boolean;
  tree: RefObject<HTMLUListElement | null>;
  /** Whether the last thing done in the tree was by a key: nothing scrolls under a pointer. */
  byKeys: RefObject<boolean>;
  onPress: () => void;
  onPointed: (on: boolean) => void;
}) {
  const sentence = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => stand(sentence.current!, tree.current!, byKeys.current!), [said]);
  return (
    // A press puts it away and reaches no line; the keyboard stays where it was.
    <p ref={sentence} class="mg-outline-said" role="alert" data-carried={carrying || undefined} onMouseDown={(event) => event.preventDefault()} onClick={onPress} onPointerEnter={() => onPointed(true)} onPointerLeave={() => onPointed(false)}>
      {said.why}
    </p>
  );
}
