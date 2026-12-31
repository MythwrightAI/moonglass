// Where the reader of the messaging template is, and going from there (decision 0232): read from the view's address, so that
// Back closes what was opened and a link goes to the same place; the rules are the core's (`core/messaging.ts`). It holds
// nothing of the app's, only what a reader has in hand: the words not sent yet in each box, and what opened what stands at the
// right. All of it is let go of once nobody is signed in any more.

import type { MoonGlass } from '../../core/app.ts';
import { commentDrafts, type CommentDrafts } from '../../core/comments.ts';
import type { MessageSource } from '../../core/messages.ts';
import type { MessagingOpened, MessagingPlace, MessagingWay } from '../../core/messaging.ts';
import { addressOfMessaging, keyOfWhere, markOf, MESSAGING_ONE, messagingBack, messagingClose, messagingLink, messagingRound, openedOf, placeOfMessaging, sameWhere, whereOf } from '../../core/messaging.ts';
import type { MessagingBoard, MessagingRoom, MessagingSource, MessagingWhere } from '../../core/messagingsource.ts';
import { hrefOf, type KeptWords } from '../../preact/index.ts';
import { pressed } from '../../preact/opener.ts';
import { type Opener, openerAt } from './opener.ts';

export const MESSAGES_VIEW = 'messages';
const STARS_KEY = 'moonglass.messaging.stars';
/** The template's own act on a message, beside the app's. */
export const COPY_LINK = 'messaging-copy-link';

const HOME: MessagingWhere = { at: 'home' };

export class MessagingDesk {
  /** The words not sent yet, by the box they are in: a conversation's, or a thread's. */
  readonly drafts = new Map<string, string>();
  /** And those half written on each thing's comments, by its space. */
  private readonly commented = new Map<string, CommentDrafts>();
  /** The width the view has, as it was last measured. */
  width: number;
  /** One more each time all is let go of, so that nothing drawn before is drawn again. */
  epoch = 0;
  /** While the same message is asked for again: let go of first, and named in the next frame. */
  private hushed = false;
  private last: MessagingWhere = HOME;
  /** The reader has sent from the first screen, and the conversation it begins has not come yet: the sky rushes once for it. */
  sending = false;
  /** Whether the sky behind the app is wanted (the setting Stars), and where that is kept between visits. */
  stars = true;
  private kept: KeptWords | undefined;
  /** What opened each thing opened beside a conversation, by the two of them. */
  private openers = new Map<string, Opener>();
  private heard = new Set<() => void>();
  private wrapped = new WeakMap<MessageSource, MessageSource>();
  readonly app: MoonGlass;
  readonly source: MessagingSource;
  readonly say: (sentence: string) => void;

  constructor(app: MoonGlass, source: MessagingSource, say: (sentence: string) => void) {
    this.app = app;
    this.source = source;
    this.say = say;
    this.width = typeof innerWidth === 'number' ? innerWidth : 1280;
  }

  listen = (one: () => void) => (this.heard.add(one), () => void this.heard.delete(one));

  tell(): void {
    for (const one of [...this.heard]) one();
  }

  /** Takes the Stars choice kept, keeps each one made, and hears one made in another window of the app. */
  keepStars(kept: KeptWords): () => void {
    this.kept = kept;
    this.stars = kept.read(STARS_KEY) !== 'off';
    return (
      kept.listen?.((key, value) => {
        if (key !== STARS_KEY) return;
        this.stars = value !== 'off';
        this.tell();
      }) ?? (() => {})
    );
  }

  setStars(on: boolean): void {
    this.stars = on;
    this.kept?.write(STARS_KEY, on ? 'on' : 'off');
    this.tell();
  }

  get place(): MessagingPlace {
    return placeOfMessaging(this.app.places.addressOf(MESSAGES_VIEW));
  }

  get opened(): MessagingOpened | undefined {
    return openedOf(this.place);
  }

  get phone(): boolean {
    return this.width < MESSAGING_ONE;
  }

  get nobody(): boolean {
    return this.source.closed?.()?.nobody === true;
  }

  /** What stands in the middle: what the address names, else what was read last. */
  get where(): MessagingWhere {
    const where = whereOf(this.place);
    if (where) this.last = where;
    return this.last;
  }

  /** The message or card to be brought into sight and marked. */
  get mark(): string | null {
    return this.hushed ? null : markOf(this.place);
  }

  room(where: MessagingWhere = this.where): MessagingRoom | undefined {
    return where.at === 'room' ? this.source.rooms().find((one) => one.id === where.room) : undefined;
  }

  board(where: MessagingWhere = this.where): MessagingBoard | undefined {
    return where.at === 'board' ? this.boards().find((one) => one.id === where.board) : undefined;
  }

  boards(): readonly MessagingBoard[] {
    return this.source.boards?.() ?? [];
  }

  /** What a conversation or a board is called: `#orders`, the main agent's name. */
  nameOf(where: MessagingWhere): string {
    if (where.at === 'home') return this.source.main().name;
    if (where.at === 'board') return this.board(where)?.name ?? where.board;
    const room = this.room(where);
    return room ? (room.kind === 'channel' ? `#${room.name}` : room.name) : where.room;
  }

  go(place: MessagingPlace): void {
    const mark = markOf(place);
    if (mark !== null && mark === markOf(this.place) && sameWhere(whereOf(place), whereOf(this.place))) {
      this.hushed = true;
      requestAnimationFrame(() => ((this.hushed = false), this.tell()));
    }
    const answer = this.app.places.go(addressOfMessaging(place), 'here', MESSAGES_VIEW);
    if (typeof answer === 'string') this.say(answer);
    this.tell();
  }

  /** Follows a link in words where it is one of the app's; whether it was. */
  follow = (href: string): boolean => {
    const place = messagingLink(href, this.where);
    if (!place) return false;
    const opened = openedOf(place);
    if (opened && sameWhere(whereOf(place), this.where)) this.open(opened);
    else this.go(place);
    return true;
  };

  goSettings(): void {
    if (this.place.at !== 'settings') this.go({ at: 'settings' });
  }

  /** One conversation or board on (`1`) or back in the list, round again at its ends. */
  step(by: 1 | -1): void {
    const round = messagingRound({ rooms: this.source.rooms(), boards: this.boards() });
    const at = round.findIndex((one) => sameWhere(one, this.where));
    this.go(round[(at + by + round.length) % round.length]!);
  }

  open(opened: MessagingOpened): void {
    const now = this.opened;
    if (now?.kind === opened.kind && now.id === opened.id) return;
    // A press does not always give a button the keyboard (Safari, or a card among words just marked): then it is what was pressed.
    const has = document.activeElement;
    const press = pressed()?.element;
    const from = press?.isConnected && (!has || has.contains(press)) ? press : has;
    const at = from?.closest('[data-messaging-opened]') ? undefined : openerAt(from);
    // Opened from what is open, it goes back to what opened that.
    const opener = at ?? (now && this.openers.get(openedKey(this.where, now)));
    const key = openedKey(this.where, opened);
    if (opener) this.openers.set(key, opener);
    else this.openers.delete(key);
    // The message asked for goes on being marked, so that closing this asks for nothing again.
    const mark = markOf(this.place);
    this.go({ ...this.where, opened, ...(mark ? { mark } : {}) });
  }

  private way(way: MessagingWay): void {
    if (way !== 'step' || !this.app.places.step(-1, MESSAGES_VIEW)) this.go(way === 'step' ? this.where : way);
  }

  /** Esc and ×: closes all that is opened, or the settings; whether there was something to close. */
  close(): boolean {
    const { steps, at } = this.app.places.walkOf(MESSAGES_VIEW);
    const way = messagingClose(steps, at);
    if (way) this.way(way);
    return way !== null;
  }

  /** ‹: one step back among what is opened, then to its conversation, then to the list. */
  back(): void {
    const { steps, at } = this.app.places.walkOf(MESSAGES_VIEW);
    this.way(messagingBack(steps, at));
  }

  /** What opened something, by its key (`openedKey`); undefined where nothing here did, as by an address. */
  openerOf(key: string): Opener | undefined {
    return this.openers.get(key);
  }

  /** Nothing is open beside a conversation: whatever is next is opened by something else, or by nothing. */
  allClosed(where: MessagingWhere): void {
    for (const key of [...this.openers.keys()]) if (key.startsWith(openedKey(where))) this.openers.delete(key);
  }

  /** A conversation's messages with the template's own act beside the app's: a link to one, copied. */
  messagesOf(where: MessagingWhere, source: MessageSource): MessageSource {
    const had = this.wrapped.get(source);
    if (had) return had;
    const made: MessageSource = {
      messages: () => source.messages(),
      ...(source.listen ? { listen: (heard) => source.listen!(heard) } : {}),
      ...(source.older ? { older: () => source.older!() } : {}),
      ...(source.hasOlder ? { hasOlder: () => source.hasOlder!() } : {}),
      ...(source.stands ? { stands: () => source.stands!() } : {}),
      ...(source.again ? { again: () => source.again!() } : {}),
      act: (id, action) => (action === COPY_LINK ? this.copyLink({ ...where, mark: id }) : (source.act?.(id, action) ?? 'Nothing here can do that yet.')),
    };
    this.wrapped.set(source, made);
    return made;
  }

  /** Whether a day to go to is being asked for, over the conversation in the middle. */
  asksDay = false;

  askDay(asks: boolean): void {
    if (this.asksDay === asks) return;
    this.asksDay = asks;
    this.tell();
  }

  /** To the first message of a day or after it, which older pages are fetched for where it is not had yet. */
  async goDay(where: MessagingWhere, day: string): Promise<void> {
    try {
      const mark = await this.source.day?.(where, day);
      if (mark) this.go({ ...where, mark });
      else this.say('Nothing was said on that day or after it.');
    } catch (error) {
      this.say(`That day was not found: ${(error as Error).message}`);
    }
  }

  /** Puts a finished channel or board in the archive, or takes it out: still read, and still found. */
  async archive(where: MessagingWhere, on: boolean): Promise<void> {
    let said: unknown;
    try {
      said = await this.source.archive?.(where, on);
    } catch (error) {
      said = (error as Error).message;
    }
    if (typeof said === 'string') this.say(said);
    else if (said === false) this.say('That was not done. Try again in a moment.');
    else this.say(on ? 'It is in the archive now, at the foot of the list.' : 'It is back in the list.');
  }

  archived(where: MessagingWhere): boolean {
    return (this.room(where) ?? this.board(where))?.archived === true;
  }

  /** Copies the address of a place, which opens it again later; a sentence where the browser does not let it. */
  async copyLink(place: MessagingPlace): Promise<true | string> {
    try {
      await navigator.clipboard.writeText(new URL(hrefOf(addressOfMessaging(place)), location.href).href);
      this.say('The link is copied.');
      return true;
    } catch {
      return 'The link was not copied: the browser does not let this page copy.';
    }
  }

  /** Where what is half written on a thing's comments is kept while it is closed. */
  commentDrafts(thing: string): CommentDrafts {
    const key = `${this.source.space().id}/${thing}`;
    const had = this.commented.get(key);
    if (had) return had;
    const made = commentDrafts();
    this.commented.set(key, made);
    return made;
  }

  /** Nobody is signed in any more: everything a reader had in hand is let go of at once, and nothing is behind Back here. */
  empty(): void {
    this.drafts.clear();
    // New stores in place of the old: an answer still on its way, or a box still leaving, writes to what nobody reads.
    this.commented.clear();
    // What a notice says may be the app's.
    for (const one of this.app.toasts.list) this.app.toasts.dismiss(one.id);
    this.begin();
  }

  /** Begun again at home, for another space: what was opened, read and marked is let go of, the words not sent kept with theirs. */
  begin(): void {
    this.openers.clear();
    this.asksDay = false;
    this.last = HOME;
    this.hushed = false;
    this.sending = false;
    this.wrapped = new WeakMap();
    this.epoch += 1;
    this.app.places.restart(MESSAGES_VIEW, addressOfMessaging(HOME));
    this.tell();
  }
}

/** One key for something opened beside a conversation; without it, what each of that conversation's begins with. */
export const openedKey = (where: MessagingWhere, opened?: MessagingOpened): string => `${keyOfWhere(where)}/${opened ? `${opened.kind}/${opened.id}` : ''}`;

/** The box some words are in: a space's conversation, or a thread in it. */
export const draftKey = (space: string, where: MessagingWhere, thread = ''): string => `${space}/${keyOfWhere(where)}/${thread}`;
