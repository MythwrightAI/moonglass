// A list of messages (decision 0082), as a channel draws one: each message its author's picture, name, a quiet word,
// its time and its words by `Prose` (compact, with the app's marks); one carrying on from the one before drawn without
// its name; a line for each day and one before what is new since the person last read. It draws only the lines in
// sight, each as tall as it measured, and keeps what is being read where it was as older messages come above it
// (fetched as the list nears its top) or a line changes height; at its foot it follows what comes, but for one taller
// than its room, which is seen from its top (decision 0238). ↑ and ↓ go from
// message to message, Home and End to the ends, Enter opens a message's thread (beside the list, the app's), and the
// app's actions on a message answer yes, or no with a sentence said under it, or open something of the app's at their own
// button. `look="channel"` draws it as Mythwright's classic client draws a channel. The rules are `core/messages.ts`.

import { roomHeight, useWindowHeight } from './windowheight.ts';
import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Entry, Message, MessageSource, OwnLine } from '../core/messages.ts';
import type { HadMessages } from '../core/messages.ts';
import { stillAtFoot, entriesOf, ownCame, messagesBelow,topsInSight, newMessages, readMessages, READ_MS, keptAt, laidOut, messagesInSight, messageStep, messageTime, heldLine, lineAt, linesCome, seenFromTop } from '../core/messages.ts';
import { isKnown, linesToFill, listShows } from '../core/stands.ts';
import { presenceProps, usePresence } from './presence.tsx';
import { Avatar } from './avatar.tsx';
import { Popover } from './fields.tsx';
import { IconButton } from './head.tsx';
import { hearWriting, heldByItsBox, keepPlace } from './keptplace.ts';
import { ListStanding } from './liststanding.tsx';
import type { ProseLink, ProseMark } from './prose.tsx';
import { Prose } from './prose.tsx';
import { useHeard } from './workbench.tsx';

/** What may be done with a message, shown as it is pointed at or has the keyboard; done by the source's `act`. */
export interface MessageAction {
  id: string;
  label: string;
  icon: ComponentChildren | string;
  /** Something kept on or off (saved, pinned): its drawing filled while it is on. */
  on?: boolean;
  /**
   * What it opens at its own button in place of being done: an emoji picker, say. The message's tools stay in sight while
   * it is open; `close` closes it and gives the button the keyboard back, as Esc does.
   */
  opens?: (close: () => void, message: Message) => ComponentChildren;
}

/** What an action opened, drawn only while it is open or leaving. */
const Opened = ({ draw }: { draw: () => ComponentChildren }) => <>{draw()}</>;

export interface MessageListProps {
  source: MessageSource;
  label: string;
  /** Now, for the days' lines (Today, Yesterday); the clock's where not given. */
  now?: number;
  /** When the person last read the list: the new line stands before the first message said since by someone else. */
  lastRead?: number | null;
  /** Unread ids the app knows about another way. Give these alone or together with lastRead. */
  news?: readonly string[];
  /** Label the opening count above the first unread message. When more is true the count is a lower bound. */
  newSaid?: (count: number, more: boolean) => string;
  /** Label a jump to the next unread message with the number still below the window. */
  below?: (count: number) => string;
  /** Open on the first unread message unless reveal names another. */
  opensAt?: 'new';
  /** Use this to record reads in the app after message tops stay in sight for 2.5 seconds. */
  onRead?: (ids: string[]) => void;
  /**
   * The person's own author id, whose messages are never new to them, and one of which come brings the list to its foot
   * (moonglass-406). A faint one (`sending`) is known as theirs without it; a list whose app shows none, a thread's too,
   * wants it.
   */
  me?: string | null;
  /** The app's marks in the words (mentions, a card's link). */
  marks?: readonly ProseMark[];
  /**
   * Links the app draws in a message's words, as `Prose links` draws them (gap 310): a card for `@[words](address)` with
   * the site's icon and the headline the app has, a library's mark; null for Prose's own link.
   */
  links?: (link: ProseLink, drawn: ComponentChildren) => ComponentChildren | null;
  resolveImage?: (src: string, alt: string) => string | null;
  /** Told a link in a message is followed, before the page follows it; true where the app went there itself (gap 94). */
  onLink?: (href: string, event: MouseEvent) => boolean | void;
  /** What may be done with a message: the same for each, or what the app says for this one. */
  actions?: readonly MessageAction[] | ((message: Message) => readonly MessageAction[]);
  /** Opens a message's thread (Enter, its replies' count, or Reply while it has none); without it there are no threads. */
  onThread?: (message: Message) => void;
  /** The message whose thread is open, marked in the list. */
  threadOf?: string | null;
  /** The open thread, drawn beside the list. */
  thread?: ComponentChildren;
  /** Said where there are no messages. */
  empty?: ComponentChildren;
  /**
   * The app's own content under a message's words (choices answered in place, attachments, offers, reactions): drawn
   * in the message's line and measured with it, so the list stays laid out exactly as it changes height.
   */
  parts?: (message: Message) => ComponentChildren;
  /**
   * One quiet line of the app's between who said a message and its words (who pinned it, moonglass-191): its signs 11 px, its words
   * faint; measured with the message as `parts` is, and no room at all where it gives nothing.
   */
  over?: (message: Message) => ComponentChildren;
  /**
   * Lines of the app's own among the messages, each at its time and drawn by `ownLine` (decision 0232): what happened, a
   * card. None is a message: nobody said it, it is never unread, and the arrows go past it. Give the same list until one changes.
   * One added near the end that is taller than the list is seen from its top, as a message is; `ownLine` has its full height
   * as it is first drawn for that.
   */
  own?: readonly OwnLine[];
  ownLine?: (id: string) => ComponentChildren;
  /** The message a link or a search asked for, marked until another is (decision 0232). */
  marked?: string | null;
  /** The app's own initials for an author, or how it makes them from a name; the kit's `initialsOf` by default. */
  initials?: string | ((name: string) => string);
  /**
   * A message to bring into sight and give the keyboard, as an address's `#` or an inbox line opening it would. One
   * older than what is had is fetched for, older pages asked until it comes or there are none.
   */
  reveal?: string | null;
  /**
   * A message's time in words, where the app writes it its own way (the reader's clock and zone, `7:23 PM MST`):
   * beside the name, beside a carried message and in what is read out. The kit's `messageTime` by default.
   */
  time?: (at: number) => string;
  /**
   * `channel` (moonglass-202): as Mythwright's classic client draws a channel and a thread. Even room between messages, one
   * person's or two people's; faces 30 px; what may be done with a message beside its name; Today said only where an earlier
   * day stands over it; its tables as wide as the message with no uprights, its code in one quiet box and one ink.
   */
  look?: 'channel';
}

/** A line's height before it is measured: a day's line, the new line, a message with or without its name. */
const GUESS = { day: 34, own: 34, new: 26, older: 30, headed: 58, carried: 28 };
/** How near the top the list asks for older messages. */
const NEAR_TOP = 320;

type Line = Entry | { kind: 'older'; key: string };

/**
 * A channel's messages: long, followed at its foot, days and new ones marked, older ones fetched, each with its
 * acts. A message or a line of the app's own that comes taller than the list to somebody reading at its end is seen
 * from its top (one's own is not, nor one that grows tall later).
 * @panel
 * @also chat, conversation, messages between people, channel, thread, talk, timeline of events, newest last, log book,
 *   feed, who said what and when, unread count, next unread message
 */
export function MessageList(props: MessageListProps) {
  const { source, label, lastRead, me, marks, links, resolveImage, onLink, actions = [], onThread, threadOf, thread, empty, parts, over, own, ownLine, marked, initials, reveal, time = messageTime, look } = props;
  const actionsOf = (message: Message) => (typeof actions === 'function' ? actions(message) : actions);
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const messages = source.messages();
  const now = props.now ?? Date.now();
  const today = look === 'channel' ? 'between' : 'always';
  const track = Boolean(props.newSaid || props.below || props.opensAt || props.news || props.onRead);
  const unread = useMemo(() => newMessages(messages, lastRead, me, props.news), [messages, lastRead, me, props.news]);
  // Only earlier pages can extend the opening count. Later arrivals still feed the jump button.
  const opening = useRef<{ id: string | null; count: number; more: boolean } | null>(null);
  if (track && !opening.current && isKnown(listShows(messages.length, source.stands?.()))) {
    const id = unread[0] ?? null;
    opening.current = { id, count: unread.length, more: id !== null && id === messages[0]?.id && !!source.hasOlder?.() };
  } else if (opening.current?.more) {
    const was = opening.current;
    const boundary = messages.findIndex(one => one.id === was.id);
    const pending = new Set(unread);
    const earlier = messages.slice(0, Math.max(0, boundary)).filter(one => pending.has(one.id));
    const id = earlier[0]?.id ?? was.id;
    opening.current = { id, count: was.count + earlier.length, more: id === messages[0]?.id && !!source.hasOlder?.() };
  }
  const firstNew = track ? opening.current?.id ?? null : unread[0] ?? null;
  const words = opening.current?.count ? props.newSaid?.(opening.current.count, opening.current.more) : undefined;
  const entries = useMemo(() => entriesOf(messages, { now, firstNew, today, own }), [messages, now, firstNew, today, own]);
  const [positioned, setPositioned] = useState(false);
  const centring = useRef<string | null>(null);
  const [announcement, announce] = useState('');
  const [fetching, setFetching] = useState(false);
  const lines: Line[] = fetching ? [{ kind: 'older', key: 'older' }, ...entries] : entries;
  const keys = lines.map((one) => one.key);
  // What stays put is a message, so a line above it changing height or going moves nothing read.
  const isMessage = (at: number) => lines[at]?.kind === 'message' || lines[at]?.kind === 'own';

  // Each line's height as it measured; a guess until it has.
  const heights = useRef(new Map<string, number>());
  const [, remeasured] = useState(0);
  const guess = (line: Line) => (line.kind === 'message' ? (line.carried ? GUESS.carried : GUESS.headed) : GUESS[line.kind]);
  const laid = laidOut(lines.map((one) => heights.current.get(one.key) ?? guess(one)));

  const root = useRef<HTMLDivElement>(null);
  useWindowHeight(root);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 600 });
  // At the foot, it follows what comes; else the line at the top stays where it is.
  const following = useRef(true);
  const anchor = useRef<{ key: string; offset: number } | null>(null);
  const shown = useRef({ keys, laid, isMessage });
  shown.current = { keys, laid, isMessage };

  const [chosen, setChosen] = useState<string | null>(null);
  const moving = useRef<string | null>(null);
  const [refused, setRefused] = useState<ReadonlyMap<string, string>>(() => new Map());
  const placed = messages.map((one) => one.id);
  // A message asked to be revealed, until it is (or cannot be): taken up as `reveal` changes, never again for the same.
  const revealing = useRef<string | null>(null);
  const revealed = useRef<string | null | undefined>(undefined);
  if (reveal !== revealed.current) {
    revealed.current = reveal;
    revealing.current = reveal ?? null;
  }

  // Asked once at a time, whichever drawing's listener asks.
  const asking = useRef(false);
  const askOlder = () => {
    if (asking.current || !source.older || !source.hasOlder?.()) return;
    // Where the app says its first messages are still read, or could not be, there is nothing yet to be older than.
    if (source.stands && !isKnown(listShows(messages.length, source.stands()))) return;
    asking.current = true;
    setFetching(true);
    Promise.resolve()
      .then(() => source.older!())
      .catch(() => {})
      .then(() => {
        asking.current = false;
        setFetching(false);
      });
  };

  const tall = useRef<number | null>(null);
  // Lines come while it followed, until it is decided which is seen from its top (moonglass-457): each with the height it
  // first measured, null until then. One grown since (a picture come) is followed at the foot as ever.
  const come = useRef(new Map<string, number | null>());
  // Where a line taller than the room by too little to be told from the foot was put at the top: held there until moved.
  const stood = useRef<{ top: number; height: number } | null>(null);
  // The messages and own lines in sight when it last stood at its foot.
  const inSight = useRef<string[]>([]);
  const read = () => {
    const el = box.current;
    // Out of sight it measures nothing: what is known stands until it is seen again.
    if (!el || !roomHeight(el)) return;
    const { keys: now, laid: was, isMessage: own } = shown.current;
    if (stood.current && Math.abs(el.scrollTop - stood.current.top) > 0.5) stood.current = null;
    following.current = !stood.current && stillAtFoot(el.scrollTop, roomHeight(el), was.height);
    let at = heldLine(was, el.scrollTop, own);
    // A provisional divider and day heading can move above the next page.
    if (opening.current?.more && opening.current.id) at = Math.max(at, now.indexOf(opening.current.id));
    anchor.current = now[at] === undefined ? null : { key: now[at]!, offset: el.scrollTop - was.tops[at]! };
    setView((one) => (one.top === el.scrollTop && one.height === roomHeight(el) ? one : { top: el.scrollTop, height: roomHeight(el) }));
    if (el.scrollTop < NEAR_TOP) askOlder();
  };

  const reading = useRef(read);
  reading.current = read;
  // Its box another height: at the foot it stays there, and only then is it read.
  const resized = () => {
    const el = box.current;
    if (el && keepPlace(el, tall, shown.current.laid.height, following.current, () => keptAt(shown.current.keys, shown.current.laid, anchor.current))) {
      read();
      // What came while it was out of sight is drawn and measured now.
      if (come.current.size) remeasured((n) => n + 1);
    }
  };
  const observeRead = useRef<(() => void) | null>(null);
  const resizing = useRef(resized);
  resizing.current = resized;
  // A line that changes height on its own (an app's part answered, a picture come) is measured again as it does.
  const lineWatch = useRef<ResizeObserver | null>(null);
  const watched = useRef(new Set<Element>());
  if (!lineWatch.current && typeof ResizeObserver !== 'undefined')
    lineWatch.current = new ResizeObserver((changed) => {
      for (const one of changed) {
        const key = (one.target as HTMLElement).dataset.key;
        const tall = Math.round(one.target.getBoundingClientRect().height);
        if (key !== undefined && heights.current.has(key) && heights.current.get(key) !== tall) {
          remeasured((n) => n + 1);
          return;
        }
      }
    });
  useLayoutEffect(() => {
    const el = box.current!;
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
          // A box under it measured as it is written in scrolls it, and nobody did.
          if (!heldByItsBox(el, tall, shown.current.laid.height, following.current)) reading.current();
        });
    };
    const watch = new ResizeObserver(() => {
      resizing.current();
      observeRead.current?.();
    });
    watch.observe(el);
    hearWriting();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      watch.disconnect();
      lineWatch.current?.disconnect();
      el.removeEventListener('scroll', onScroll);
      if (waiting !== null) cancelAnimationFrame(waiting);
    };
  }, []);

  // What was had at the last drawing, to tell a new message of one's own (moonglass-406) and the lines come.
  const last = useRef<{ source: MessageSource; messages: readonly Message[]; own: readonly OwnLine[] | undefined; known: boolean; had: HadMessages; lines: ReadonlySet<string> | null } | null>(null);

  // LaidLines out: at the foot it stays there; else what was at the top goes back where it was. Then each line drawn is
  // measured, and laid out again where one came to another height. A line come to the foot that measured taller than the
  // room is put at the top instead (moonglass-457, decision 0238).
  useLayoutEffect(() => {
    // One's own message come brings the list to its foot, wherever it was held, and it follows from there; the keyboard
    // stays where it is. Told out of sight too, so that it is at its foot once seen again.
    let sent = false;
    let came: string[] = [];
    // An empty list is one had only once the app says it is here.
    const known = messages.length > 0 || source.stands?.() === 'here';
    const was = last.current?.source === source ? last.current : null;
    if (!was) {
      come.current.clear();
      stood.current = null;
    }
    if (!was || was.messages !== messages || was.own !== own || was.known !== known) {
      const told = ownCame(was?.had ?? null, messages, me);
      came = linesCome(was?.lines ?? null, inSight.current, entries, told.own);
      const had = known ? new Set(entries.filter((one) => one.kind === 'message' || one.kind === 'own').map((one) => one.key)) : null;
      last.current = { source, messages, own, known, had: told.had, lines: had };
      sent = told.came;
    }
    if (sent) {
      following.current = true;
      stood.current = null;
      centring.current = null;
      revealing.current = null;
      if (!positioned) setPositioned(true);
    }
    const placing = !positioned && !sent;
    const el = box.current;
    // Held less than the foot's slack above it: as good as at the foot, so the next that comes is followed.
    const held = stood.current;
    if (came.length && held && el && (!roomHeight(el) || (Math.abs(el.scrollTop - held.top) <= 0.5 && stillAtFoot(el.scrollTop, roomHeight(el), held.height)))) {
      following.current = true;
      stood.current = null;
    }
    if (following.current) for (const key of came) come.current.set(key, null);
    // Out of sight every line measures nothing: drawn anew there, what was measured stands, and it is laid out as it is seen.
    if (!el || !roomHeight(el)) return;
    const foot = Math.max(0, laid.height - roomHeight(el));
    // Keep the target itself anchored until the estimates around it have settled.
    if (placing && messages.length) {
      if (words) announce(words);
      if (props.opensAt === 'new' && !reveal && firstNew) {
        anchor.current = { key: firstNew, offset: -Math.min(140, roomHeight(el) / 4) };
        following.current = false;
        setChosen(firstNew);
      } else setPositioned(true);
    }
    const target = centring.current;
    if (target && keys.includes(target)) {
      const height = heights.current.get(target) ?? GUESS.headed;
      anchor.current = { key: target, offset: -Math.max(0, (roomHeight(el) - height) / 2) };
      following.current = false;
    }
    if (following.current) {
      if (Math.abs(el.scrollTop - foot) > 0.5) el.scrollTop = foot;
    } else {
      const to = keptAt(keys, laid, anchor.current);
      if (to !== null && Math.abs(el.scrollTop - to) > 0.5) el.scrollTop = to;
    }
    let changed = false;
    // Fitting the composer can retire lines during resize delivery. Stop observing them
    // before their removal reports a zero height in the same round.
    for (const line of watched.current) if (!el.contains(line)) {
      lineWatch.current?.unobserve(line);
      watched.current.delete(line);
    }
    for (const line of el.querySelectorAll<HTMLElement>('.mg-messages-line')) {
      if (!watched.current.has(line)) {
        watched.current.add(line);
        lineWatch.current?.observe(line);
      }
      const key = line.dataset.key!;
      // In whole pixels, so every line stands on a whole pixel and its words are drawn the same each time.
      const tall = Math.round(line.getBoundingClientRect().height);
      if (come.current.get(key) === null) come.current.set(key, tall);
      if ((heights.current.get(key) ?? -1) !== tall) {
        heights.current.set(key, tall);
        changed = true;
      }
    }
    if ((target || (placing && props.opensAt === 'new' && !reveal && firstNew)) && !changed && view.top === el.scrollTop && messages.length) {
      centring.current = null;
      setPositioned(true);
      read();
    }
    // Asked only while it follows, and nothing else asks for a place: a message revealed, the unread ones opened at.
    if (!following.current || centring.current !== null || revealing.current !== null) come.current.clear();
    if (come.current.size && !changed && view.top === el.scrollTop) {
      // Drawn at its foot and all measured: decided once.
      const key = seenFromTop(keys.filter((one) => come.current.has(one)), (one) => come.current.get(one) ?? undefined, roomHeight(el));
      come.current.clear();
      if (key !== null) {
        anchor.current = { key, offset: 0 };
        following.current = false;
        el.scrollTop = laid.tops[keys.indexOf(key)]!;
        stood.current = stillAtFoot(el.scrollTop, roomHeight(el), laid.height) ? { top: el.scrollTop, height: laid.height } : null;
      }
    }
    if (following.current && !come.current.size) {
      const first = lineAt(laid, laid.height - roomHeight(el));
      inSight.current = keys.filter((_, at) => at >= first && isMessage(at));
    }
    if (changed) remeasured((n) => n + 1);
    else if (view.top !== el.scrollTop) setView({ top: el.scrollTop, height: roomHeight(el) });
    // A message asked for: brought into sight once it is had, else older pages asked for until it is or none are left.
    const sought = revealing.current;
    if (sought) {
      if (placed.includes(sought)) {
        revealing.current = null;
        goTo(sought);
      } else if (source.older && source.hasOlder?.()) askOlder();
      else if (!asking.current) revealing.current = null;
    }
    // A list shorter than its room asks for older messages to fill it.
    if (!changed && laid.height <= roomHeight(el)) askOlder();
  });

  // Older messages come above the one with the keyboard, and it goes out of what is drawn and comes again: the keyboard, gone with
  // it in that drawing, is owed to it, unless it is somewhere else by then.
  const at = typeof document === 'undefined' ? null : document.activeElement;
  const keyed = Boolean(at?.classList.contains('mg-message') && box.current?.contains(at));
  const owed = useRef(false);
  useLayoutEffect(() => {
    const free = !document.activeElement || document.activeElement === document.body;
    if (!free) owed.current = false;
    else if (keyed) owed.current = true;
  });
  // The message the keyboard went to, given it once it is drawn.
  useLayoutEffect(() => {
    // One gone to is chosen in the next drawing: until then the one before is not given the keyboard in its place.
    if (!chosen || (moving.current === null ? !owed.current : moving.current !== chosen)) return;
    const line = box.current?.querySelector<HTMLElement>(`.mg-message[data-key="${CSS.escape(chosen)}"]`);
    if (!line) return;
    moving.current = null;
    owed.current = false;
    line.focus({ preventScroll: true });
  });

  const goTo = (id: string, centre = false) => {
    const el = box.current!;
    const at = keys.indexOf(id);
    if (at < 0) return;
    const top = laid.tops[at]!;
    const bottom = top + (heights.current.get(id) ?? GUESS.headed);
    following.current = false;
    stood.current = null;
    come.current.clear();
    if (centre) el.scrollTop = top - Math.max(0, (roomHeight(el) - (bottom - top)) / 2);
    else if (top < el.scrollTop) el.scrollTop = top;
    else if (bottom > el.scrollTop + roomHeight(el)) el.scrollTop = Math.min(top, bottom - roomHeight(el));
    // The message now at the top is what stays put.
    const now = heldLine(laid, el.scrollTop, isMessage);
    anchor.current = { key: keys[now]!, offset: el.scrollTop - laid.tops[now]! };
    if (el.scrollTop + roomHeight(el) >= laid.height - 1) following.current = true;
    centring.current = centre ? id : null;
    moving.current = id;
    setChosen(id);
    setView({ top: el.scrollTop, height: roomHeight(el) });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (!target.classList.contains('mg-message') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && onThread) {
      const message = messages.find((one) => one.id === target.dataset.key);
      if (message && !message.sending) {
        event.preventDefault();
        onThread(message);
      }
      return;
    }
    const at = placed.indexOf(target.dataset.key ?? '');
    const to = messageStep(placed.length, at < 0 ? null : at, event.key);
    if (to === null) return;
    event.preventDefault();
    goTo(placed[to]!);
  };

  const act = async (message: Message, action: string) => {
    if (!source.act) return;
    let answer: unknown;
    try {
      answer = await source.act(message.id, action);
    } catch (failed) {
      answer = failed instanceof Error ? failed.message : 'That was not done: try it again in a moment.';
    }
    const why = typeof answer === 'string' && answer.trim() ? answer : answer === false ? 'That was not done.' : null;
    setRefused((was) => {
      const next = new Map(was);
      if (why) next.set(message.id, why);
      else next.delete(message.id);
      return next;
    });
  };

  // What an action opened, at its own button; as it leaves it is drawn as it was.
  const [opened, setOpened] = useState<{ message: string; action: string; button: HTMLElement } | null>(null);
  const leaving = useRef(opened);
  if (opened) leaving.current = opened;
  const shut = () => {
    // While its tools are still in sight: one not seen takes no keyboard.
    opened?.button.focus({ preventScroll: true });
    setOpened(null);
  };
  const drawOpened = () => {
    const of = leaving.current;
    const message = of && messages.find((one) => one.id === of.message);
    return message ? actionsOf(message).find((one) => one.id === of.action)?.opens?.(shut, message) : null;
  };
  // Its message gone, or scrolled out of what is drawn: it has nothing to stand at.
  useLayoutEffect(() => {
    if (opened && !opened.button.isConnected) setOpened(null);
  });

  // The keyboard's way in: the chosen message, else the newest.
  const stop = chosen && placed.includes(chosen) ? chosen : (placed.at(-1) ?? null);
  const sight = messagesInSight(laid, view.top, view.height);
  const drawn = lines.slice(sight.first, sight.last);
  const shows = listShows(messages.length + (own?.length ?? 0), source.stands?.());

  const seen = useRef(new Set<string>());
  const since = useRef(new Map<string, number>());
  const [, refresh] = useState(0);
  const tops = new Map<string, number>();
  if ((props.below || props.onRead) && shows.shows === 'lines') {
    const pending = new Set(unread);
    keys.forEach((id, i) => {
      if (pending.has(id) && !seen.current.has(id)) tops.set(id, laid.tops[i]!);
    });
  }
  // One clock for the nearest deadline. Recheck the actual viewport on expiry and
  // discard interrupted visits, including a hidden document or a folded view.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !tops.size) {
      since.current.clear();
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observe = () => {
      clearTimeout(timer);
      const now = performance.now();
      const visible = new Map<string, number>();
      const start = el.scrollTop;
      const end = start + roomHeight(el);
      if (!document.hidden && end > start) {
        for (const id of topsInSight(tops, start, end)) {
          visible.set(id, since.current.get(id) ?? now);
        }
      }
      since.current = visible;
      const read = readMessages(visible, now);
      if (read.length) {
        for (const id of read) seen.current.add(id);
        refresh((n) => n + 1);
        props.onRead?.(read);
      } else if (visible.size) timer = setTimeout(observe, Math.ceil(Math.min(...visible.values()) + READ_MS - now));
    };
    observeRead.current = observe;
    document.addEventListener('visibilitychange', observe);
    el.addEventListener('scroll', observe, { passive: true });
    observe();
    return () => {
      observeRead.current = null;
      document.removeEventListener('visibilitychange', observe);
      el.removeEventListener('scroll', observe);
      clearTimeout(timer);
    };
  });
  const further = props.below && positioned && !following.current ? messagesBelow(tops, view.top + view.height) : [];
  const line = (one: Line, at: number) => {
    const style = { top: `${laid.tops[at]}px` };
    if (one.kind === 'older') {
      return (
        <div key={one.key} class="mg-messages-line mg-messages-older" data-key={one.key} style={style} role="status">
          Loading earlier messages…
        </div>
      );
    }
    if (one.kind === 'day') {
      return (
        <div key={one.key} class="mg-messages-line mg-messages-day" data-key={one.key} style={style} role="separator" aria-label={one.said}>
          <span>{one.said}</span>
        </div>
      );
    }
    if (one.kind === 'own') {
      return (
        <div key={one.key} class="mg-messages-line mg-messages-own" data-key={one.key} style={style} role="listitem">
          {ownLine?.(one.id)}
        </div>
      );
    }
    if (one.kind === 'new') {
      return (
        <div key={one.key} class={`mg-messages-line mg-messages-new${words ? ' counted' : ''}`} data-key={one.key} style={style} role="separator" aria-label={words || 'New since you last read'}>
          <span>{words || 'New'}</span>
        </div>
      );
    }
    const { message, carried } = one;
    const why = refused.get(message.id) ?? message.refused;
    const acts = message.sending ? [] : actionsOf(message);
    // Reply comes first, and only while there are no replies: their count opens them.
    const asks = !message.sending && onThread && !message.replies ? onThread : null;
    const isOpen = opened?.message === message.id;
    const tools = (acts.length > 0 || asks) && (
      <span class="mg-message-actions" data-open={isOpen || undefined}>
        {asks && <IconButton label="Reply in a thread" icon="thread" onPress={() => asks(message)} />}
        {acts.map((action) => {
          const here = isOpen && opened.action === action.id;
          return (
            <IconButton
              key={action.id}
              label={action.label}
              icon={action.icon}
              on={action.on}
              open={action.opens ? here : undefined}
              onPress={(event) => (action.opens ? setOpened(here ? null : { message: message.id, action: action.id, button: event.currentTarget as HTMLElement }) : void act(message, action.id))}
            />
          );
        })}
      </span>
    );
    const beside = look === 'channel' && !carried;
    const first = over?.(message);
    return (
      <div
        key={one.key}
        class={`mg-messages-line mg-message${carried ? ' is-carried' : ''}${message.sending ? ' is-sending' : ''}${threadOf === message.id ? ' is-threaded' : ''}${isOpen ? ' is-open' : ''}${marked === message.id ? ' is-marked' : ''}`}
        data-key={one.key}
        style={style}
        role="listitem"
        tabIndex={message.id === stop ? 0 : -1}
        aria-busy={message.sending || undefined}
        aria-label={carried ? undefined : `${message.name}, ${time(message.at)}`}
        onFocus={(event) => event.target === event.currentTarget && setChosen(message.id)}
      >
        <span class="mg-message-side">{carried ? <span class="mg-message-time-side">{time(message.at)}</span> : <Avatar who={{ id: message.author, name: message.name, picture: message.picture, kind: message.faceKind }} size="medium" initials={initials} />}</span>
        <div class="mg-message-main">
          {!carried && (
            <div class="mg-message-head">
              <span class="mg-message-name" style={message.nameInk ? { color: message.nameInk } : undefined}>
                {message.name}
              </span>
              {message.kind && <span class="mg-message-quiet">{message.kind}</span>}
              <span class="mg-message-quiet">{message.sending ? 'Sending…' : time(message.at)}</span>
              {beside && tools}
            </div>
          )}
          {first !== null && first !== undefined && first !== false && <div class="mg-message-over">{first}</div>}
          <div class="mg-message-words">
            <Prose source={message.text} compact marks={marks} links={links} resolveImage={resolveImage} onLink={onLink} id={`m-${message.id}`} />
          </div>
          {parts && <div class="mg-message-parts">{parts(message)}</div>}
          {why && (
            <p class="mg-message-refused" role="alert">
              {why}
            </p>
          )}
          {message.unsure && !why && (
            <p class="mg-message-unsure" role="status">
              {message.unsure}
            </p>
          )}
          {onThread && (message.replies ?? 0) > 0 && (
            <button type="button" class="mg-message-replies" tabIndex={-1} onClick={() => onThread(message)}>
              {message.replies === 1 ? '1 reply' : `${message.replies} replies`}
            </button>
          )}
        </div>
        {message.after && <p class="mg-message-after">{message.after}</p>}
        {!beside && tools}
      </div>
    );
  };

  return (
    <div ref={root} class={`mg-messages${thread ? ' has-thread' : ''}`}>
      <div class="mg-messages-list" ref={box} data-own-place data-look={look} role="list" aria-label={label} onKeyDown={onKeyDown}>
        {shows.shows === 'empty' && !fetching ? (
          <p class="mg-messages-empty">{empty ?? 'No messages yet.'}</p>
        ) : shows.shows !== 'lines' && !fetching ? (
          <ListStanding label={label} shows={shows} shape="messages" tall={GUESS.headed} count={linesToFill(view.height, GUESS.headed)} again={source.again && (() => source.again!())} />
        ) : (
          <div class="mg-messages-space" style={{ height: `${laid.height}px` }}>
            {drawn.map((one, k) => line(one, sight.first + k))}
          </div>
        )}
        {props.below && <UnreadButton words={further.length ? props.below(further.length) : null} go={() => further[0] && goTo(further[0], true)} />}
      </div>
      {props.newSaid && <span role="status" class="mg-messages-announcement">{announcement}</span>}
      {thread && <aside class="mg-messages-thread">{thread}</aside>}
      {/* On the page's body, so nothing round the list holds it; the app's contexts reach it. */}
      {leaving.current &&
        createPortal(
          <Popover open={opened !== null} anchor={() => leaving.current?.button ?? null} close={() => setOpened(null)} label="What was opened from the message" role="presentation" class="mg-message-pop">
            <div onKeyDown={(event) => event.key === 'Escape' && !event.defaultPrevented && (event.preventDefault(), event.stopPropagation(), shut())}>
              <Opened draw={drawOpened} />
            </div>
          </Popover>,
          document.body,
        )}
    </div>
  );
}


// Keep the button's animation frames independent of the list's scroll anchoring.
function UnreadButton({ words, go }: { words: string | null; go: () => void }) {
  const button = usePresence(words !== null, { kind: 'fade' });
  const caption = useRef('');
  if (words !== null) caption.current = words;
  if (!button.rendered) return null;
  return (
    <div {...presenceProps(button, 'mg-messages-below')}>
      <button type="button" class="mg-control mg-button" onClick={go}>{caption.current}</button>
    </div>
  );
}
