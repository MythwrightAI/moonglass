// What opened something in the messaging template, to give the keyboard back to once it is closed (moonglass-440). A
// conversation out of sight, or scrolled, may draw its lines anew meanwhile, and an app its board: so beside the element stands
// which message it was in and which thing's card, by which it is found again; and on a board drawn with the kit's `Board`,
// which of its cards (moonglass-456). A card found anew on a board elsewhere than it stood is brought into sight there.

import { typesText } from '../../core/keyboard.ts';

export interface Opener {
  element: HTMLElement;
  /** The line of the conversation it was in, by its key. */
  line?: string;
  /** What was made, where it was on the card of it, and which of the card's presses it was. */
  thing?: string;
  nth: number;
  /** The card of the kit's `Board` it was on, and which of that card's presses. */
  card?: string;
  cardNth: number;
  /** Where it stood in its board's room in the window. */
  stood?: string;
}

const PRESSES = 'button, a[href], [tabindex]';
/** A card's presses, itself first where it is one. */
const pressesIn = (card: Element) => [...(card.matches(PRESSES) ? [card as HTMLElement] : []), ...card.querySelectorAll<HTMLElement>(PRESSES)];

const standsAt = (one: Element, board: Element) => {
  const [at, room] = [one.getBoundingClientRect(), board.getBoundingClientRect()];
  return `${Math.round(at.left - room.left)},${Math.round(at.top - room.top)}`;
};

/** What has the keyboard, as what opens something; undefined where nothing has it. */
export function openerAt(at: Element | null): Opener | undefined {
  if (!(at instanceof HTMLElement) || at === document.body) return undefined;
  const thing = at.closest<HTMLElement>('[data-thing]');
  const board = at.closest('.msg-board');
  const card = board ? at.closest<HTMLElement>('[data-card]') : null;
  return {
    element: at,
    line: at.closest<HTMLElement>('.mg-messages-line')?.dataset.key,
    thing: thing?.dataset.thing,
    nth: thing ? pressesIn(thing).indexOf(at) : -1,
    card: card?.dataset.card,
    cardNth: card ? pressesIn(card).indexOf(at) : -1,
    stood: board ? standsAt(at, board) : undefined,
  };
}

/** Whether it can be given the keyboard: one hidden refuses it, as a message's signs do that nothing points at. */
const seen = (one: HTMLElement) => (typeof one.checkVisibility === 'function' ? one.checkVisibility({ visibilityProperty: true }) : one.getClientRects().length > 0);

/**
 * Where it is now, in the conversation or board in sight: itself, else its card on the board or in its message drawn anew,
 * the kit's card on that board (not by a finger), else the message; null where none is.
 */
export function openerNow({ element, line, thing, nth, card: kitCard, cardNth }: Opener, room: Element | null | undefined, finger: boolean): HTMLElement | null {
  // A box under a finger brings a phone's keyboard up.
  if (element.isConnected && seen(element)) return finger && typesText(element) ? null : element;
  const drawn = room?.querySelector<HTMLElement>(line === undefined ? '.msg-board' : `.mg-messages-line[data-key="${CSS.escape(line)}"]`);
  if (!drawn) return null;
  const pressIn = (selector: string, which: number) => {
    const card = drawn.querySelector(selector);
    const presses = card ? pressesIn(card) : [];
    const press = presses[which] ?? presses[0];
    return press && seen(press) ? press : null;
  };
  const again = thing === undefined ? null : pressIn(`[data-thing="${CSS.escape(thing)}"]`, nth);
  if (again) return again;
  const onBoard = kitCard === undefined || finger ? null : pressIn(`[data-card="${CSS.escape(kitCard)}"]`, cardNth);
  if (onBoard) return onBoard;
  return drawn.matches('.mg-message') ? drawn : null;
}

/**
 * Brings what was given the keyboard into sight in its board's own boxes, and nothing outside the board, where it was found
 * anew and stands elsewhere than it did: one still where it stood scrolls nothing. The kit's board measures its cards as they
 * come into sight, which moves them, so it is looked at for some frames more while it keeps the keyboard.
 */
export function bringBack({ element, stood }: Opener, given: HTMLElement): void {
  const board = given.closest<HTMLElement>('.msg-board');
  if (!board || given === board || given === element || stood === standsAt(given, board)) return;
  const card = given.closest<HTMLElement>('[data-card], [data-thing]') ?? given;
  /** How far to scroll along one way so that the card is in sight, its start where it is the longer. */
  const by = (start: number, end: number, from: number, to: number) => (start < from ? start - from : end > to ? Math.min(end - to, start - from) : 0);
  let frames = 4;
  const look = () => {
    if (document.activeElement !== given) return;
    for (let box = card.parentElement; box; box = box === board ? null : box.parentElement) {
      const [one, room] = [card.getBoundingClientRect(), box.getBoundingClientRect()];
      const [top, left] = [room.top + box.clientTop, room.left + box.clientLeft];
      if (box.scrollHeight > box.clientHeight) box.scrollTop += by(one.top, one.bottom, top, top + box.clientHeight);
      if (box.scrollWidth > box.clientWidth) box.scrollLeft += by(one.left, one.right, left, left + box.clientWidth);
    }
    if (frames-- > 0) requestAnimationFrame(look);
  };
  look();
}
