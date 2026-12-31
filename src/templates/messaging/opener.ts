// What opened something in the messaging template, to give the keyboard back to once it is closed (moonglass-440). A
// conversation out of sight, or scrolled, may draw its lines anew meanwhile, and an app its board: so beside the element stands
// which message it was in and which thing's card, by which it is found again.

import { typesText } from '../../core/keyboard.ts';

export interface Opener {
  element: HTMLElement;
  /** The line of the conversation it was in, by its key. */
  line?: string;
  /** What was made, where it was on the card of it, and which of the card's presses it was. */
  thing?: string;
  nth: number;
}

const PRESSES = 'button, a[href], [tabindex]';
/** A card's presses, itself first where it is one. */
const pressesIn = (card: Element) => [...(card.matches(PRESSES) ? [card as HTMLElement] : []), ...card.querySelectorAll<HTMLElement>(PRESSES)];

/** What has the keyboard, as what opens something; undefined where nothing has it. */
export function openerAt(at: Element | null): Opener | undefined {
  if (!(at instanceof HTMLElement) || at === document.body) return undefined;
  const card = at.closest<HTMLElement>('[data-thing]');
  return { element: at, line: at.closest<HTMLElement>('.mg-messages-line')?.dataset.key, thing: card?.dataset.thing, nth: card ? pressesIn(card).indexOf(at) : -1 };
}

/** Whether it can be given the keyboard: one hidden refuses it, as a message's signs do that nothing points at. */
const seen = (one: HTMLElement) => (typeof one.checkVisibility === 'function' ? one.checkVisibility({ visibilityProperty: true }) : one.getClientRects().length > 0);

/**
 * Where it is now, in the conversation or board in sight: itself, else its card on the board or in its message drawn anew,
 * else the message; null where none is.
 */
export function openerNow({ element, line, thing, nth }: Opener, room: Element | null | undefined, finger: boolean): HTMLElement | null {
  // A box under a finger brings a phone's keyboard up.
  if (element.isConnected && seen(element)) return finger && typesText(element) ? null : element;
  const drawn = room?.querySelector<HTMLElement>(line === undefined ? '.msg-board' : `.mg-messages-line[data-key="${CSS.escape(line)}"]`);
  if (!drawn) return null;
  const card = thing === undefined ? null : drawn.querySelector(`[data-thing="${CSS.escape(thing)}"]`);
  const presses = card ? pressesIn(card) : [];
  const press = presses[nth] ?? presses[0];
  if (press && seen(press)) return press;
  return drawn.matches('.mg-message') ? drawn : null;
}
