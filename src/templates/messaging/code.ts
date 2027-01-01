// What an app hands the messaging template by code (`mountTemplate`'s `code`, decision 0232), checked as it comes: what does
// not fit is said in a sentence and left out, and a source that cannot be used leaves the page empty with that sentence.

import type { ComponentChildren } from 'preact';
import type { DialogSection } from '../../core/dialog.ts';
import type { MessagingOpened } from '../../core/messaging.ts';
import { messagingSourceProblem } from '../../core/messaging.ts';
import type { MessageSource } from '../../core/messages.ts';
import type { MessagingSource, MessagingThing } from '../../core/messagingsource.ts';
import type { Answer } from '../../core/windowed.ts';

/** What a kind's drawing may do: open something beside the conversation, go where a link goes, say a sentence, press an act. */
export interface MessagingHands {
  open(opened: MessagingOpened): void;
  /** Goes to an address of the app (`#/in/orders#m4`); whether it was one. */
  follow(href: string): boolean;
  say(sentence: string): void;
  answer(thing: string, act: string): Answer | Promise<Answer>;
}

/**
 * How a kind of thing is drawn, registered by its name: the template's own (`kinds.tsx`) in the same way as an app's. With no
 * `card` of its own a kind has the small card, its title and facts; with no `opened`, nothing opens. A thing that is a board
 * of the list (`MessagingBoard`) stands in the middle, drawn by `board`.
 */
export interface MessagingDrawn<T extends MessagingThing = MessagingThing> {
  /** The small card's sign, a `Glyph`'s name. */
  glyph?: string;
  /** The quiet words of the small card; the thing's own `says` where not given. */
  says?: (thing: T) => string | undefined;
  /** The whole card in the message, in place of the small one. */
  card?: (thing: T, hands: MessagingHands) => ComponentChildren;
  /** What pressing the small card opens, where that is not the thing itself (somebody who joined: the person). */
  opens?: (thing: T) => MessagingOpened;
  /** What stands at the right once it is opened. */
  opened?: (thing: T, hands: MessagingHands) => ComponentChildren;
  /**
   * What stands in the middle where the thing is a board of the list; `opened` where not given, and with neither its `says`,
   * else its title. `mark` is the card the address asks for (`#/board/<board>#<card>`), for the drawing to bring into
   * sight, or null. Each card that opens something carries `data-thing` with that thing's id, on itself or round its
   * press, so that the keyboard comes back to it once that is closed. A card of the kit's `Board` needs none for this.
   */
  board?: (thing: T, hands: MessagingHands, at: { mark: string | null }) => ComponentChildren;
  /** What stands at the foot of what is opened and of the board, always in sight; the thing's acts where not given. */
  foot?: (thing: T, hands: MessagingHands) => ComponentChildren;
}

export interface MessagingCode {
  /** Where the main agent, the channels, messages and things come from, in place of the sample. */
  source?: MessagingSource;
  /** The settings' sections after Look, in their order; one with a template section's id stands in its place. */
  sections?: readonly DialogSection[];
  /** The app's own kinds of thing, by their kind (`app:invoice`). */
  things?: Readonly<Record<string, MessagingDrawn>>;
}

/** In place of a source that cannot be used: a page that holds nothing and says why, never the sample's words for the app's. */
function unusable(says: string): MessagingSource {
  const none: readonly never[] = [];
  const nothing: MessageSource = { messages: () => none };
  const closed = { says, nobody: true };
  return {
    space: () => ({ id: '', name: '' }),
    closed: () => closed,
    me: () => '',
    main: () => ({ id: '', name: '' }),
    home: () => nothing,
    people: () => none,
    rooms: () => none,
    waiting: () => none,
    work: () => none,
    messages: () => nothing,
    thread: () => nothing,
    send: () => says,
    made: () => none,
    thing: () => null,
    listen: () => () => {},
  };
}

export function messagingCodeOf(given: unknown): MessagingCode & { problems: string[] } {
  if (given === undefined || given === null) return { problems: [] };
  if (typeof given !== 'object') return { problems: ['What the app hands the messaging template is an object with `source`, `sections` or `things`.'] };
  const { source, sections, things } = given as MessagingCode;
  const problems: string[] = [];
  const read: MessagingCode = {};
  if (source !== undefined) {
    const problem = messagingSourceProblem(source);
    if (problem) problems.push(problem);
    read.source = problem ? unusable(problem) : source;
  }
  if (sections !== undefined) {
    const list = Array.isArray(sections) ? (sections as readonly DialogSection[]) : [];
    const whole = list.filter((one) => typeof one?.id === 'string' && typeof one.title === 'string' && (typeof one.body === 'function' || Array.isArray(one.panels)));
    if (!Array.isArray(sections) || whole.length < list.length) problems.push('A settings section has an `id`, a `title` and a `body`: the ones without were left out.');
    read.sections = whole;
  }
  if (things !== undefined) {
    if (typeof things === 'object' && things !== null) read.things = things;
    else problems.push('`things` says how each kind of the app is drawn, by its kind.');
  }
  return { ...read, problems };
}
