// A list of messages, as a channel draws one (decision 0082), its rules pure: messages merged by id as they come, in
// the order they were said; one carrying on from the one before it (the same author within minutes, the same day) drawn
// without its name; a line for each day and one before the first message since the person last read; and messages
// of their own heights laid out by arithmetic from what each measured, so a list of thousands draws only those in sight
// and stays where it was as older ones come above it. The messages and what may be done with them are the app's (a
// `MessageSource`), each change answered yes, or no with a sentence.

import type { Answer } from './windowed.ts';

import type { SomeoneKind } from './avatar.ts';
import type { SaysStands } from './stands.ts';

/** A message: who said it, when (milliseconds), its words in Markdown, and how far it has come. */
export interface Message {
  id: string;
  /** Who said it, by an id of the app's: messages are carried on by the same author. */
  author: string;
  /** Their name, as it is shown. */
  name: string;
  /** Their picture, an address the page may load; their initials where none. */
  picture?: string;
  at: number;
  text: string;
  /** On its way: drawn faint, saying so where its time would be. */
  sending?: boolean;
  /** Refused, with the sentence why: drawn in the error ink under its words. */
  refused?: string;
  /** Whether it arrived is not known (no answer came), with the sentence that says so: neither sent nor refused, so in the quiet ink (0232). */
  unsure?: string;
  /** How many replies its thread holds. */
  replies?: number;
  /** A quiet word after the name: `agent`, `bot`. */
  kind?: string;
  /** What its author is, told by the ground of their face (moonglass-193); as a person's where not said. */
  faceKind?: SomeoneKind;
  /** The ink of the name, a colour the app says by who said it (`var(--mg-info)` for a bot); the words' ink where none. */
  nameInk?: string;
  /** A quiet line under it across the list, a rule after its words: how many replies follow it in a thread (gap 191). */
  after?: string;
}

/** What a message list is fed by: the messages it has, those older fetched on asking, and what may be done with one. */
export interface MessageSource extends SaysStands {
  messages(): readonly Message[];
  listen?(heard: () => void): () => void;
  /** Fetches older messages as the list nears its top; it says whether more are left with `hasOlder`. */
  older?(): void | Promise<void>;
  hasOlder?(): boolean;
  /** Does an action of the app's to a message (`actions`): yes, or no with the sentence why. */
  act?(id: string, action: string): Answer | Promise<Answer>;
}

/** Messages carried on within this long of the one before, by the same author, are drawn as one. */
export const CARRIED_MS = 5 * 60_000;

/** The messages had and those come, once each by id (one come replacing one had), in the order they were said. */
export function mergeMessages(had: readonly Message[], came: readonly Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const one of had) byId.set(one.id, one);
  for (const one of came) byId.set(one.id, one);
  return [...byId.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** What `ownCame` keeps of the messages had: whether each was on its way, the faint ones the server's own has yet to come for, and who said the faint ones. */
export interface HadMessages {
  sending: ReadonlyMap<string, boolean>;
  awaited: ReadonlySet<string>;
  faintBy: ReadonlySet<string>;
}

/**
 * Whether a new message of the person's own has come (moonglass-406): one `sending`, or by `me`, not had before and standing
 * after the first message had that is still there, so that older ones come above are not new. None is new where nothing had
 * is left: the first messages, or another conversation. One not `sending` that comes for a faint one, as an app puts the
 * server's id in its own id's place, is that message and no new one. `had` is what the last answer gave, or null.
 * `own` names every new one that is theirs, that server's one too: where no `me` is given, by the author of a faint one.
 */
export function ownCame(had: HadMessages | null, messages: readonly Message[], me?: string | null): { came: boolean; own: ReadonlySet<string>; had: HadMessages } {
  const first = had ? messages.findIndex((one) => had.sending.has(one.id)) : -1;
  const kept = first >= 0 ? had : null;
  const awaited = new Set(kept?.awaited);
  const sending = new Map<string, boolean>();
  const news: { one: Message; at: number }[] = [];
  messages.forEach((one, at) => {
    const faint = Boolean(one.sending);
    sending.set(one.id, faint);
    const was = kept?.sending.get(one.id);
    if (kept && was === undefined) news.push({ one, at });
    else if (faint && !was) awaited.add(one.id);
    else if (!faint && was) awaited.delete(one.id);
  });
  const faintBy = new Set(kept?.faintBy);
  for (const one of messages) if (one.sending) faintBy.add(one.author);
  const own = new Set(news.filter(({ one }) => one.sending || (me != null && one.author === me) || faintBy.has(one.author)).map(({ one }) => one.id));
  let came = false;
  for (const { one, at } of news) {
    if (one.sending) awaited.add(one.id);
    if (at < first || !(one.sending || (me != null && one.author === me))) continue;
    const [waiting] = awaited;
    if (!one.sending && waiting !== undefined) awaited.delete(waiting);
    else came = true;
  }
  return { came, own, had: { sending, awaited, faintBy } };
}

/**
 * The messages and the app's own lines come to a list read at its foot, by their keys (moonglass-457, decision 0238):
 * those not `had` at the last drawing, standing under the first of the lines that were in `sight` and is still there, so
 * that an older page or a line put in far up is none, and not `mine`. Null is nothing had, and none is new then; an empty
 * `had` is a list known to be empty, and all that come are.
 */
export function linesCome(had: ReadonlySet<string> | null, sight: readonly string[], lines: readonly Entry[], mine: ReadonlySet<string>): string[] {
  if (!had) return [];
  const from = had.size ? lines.findIndex((one) => one.key === sight.find((key) => lines.some((line) => line.key === key))) : 0;
  if (from < 0) return [];
  return lines.slice(from).filter((one) => (one.kind === 'own' || (one.kind === 'message' && !mine.has(one.key))) && !had.has(one.key)).map((one) => one.key);
}

/** Of lines come, in their order, the one to be seen from its top: the first that measured taller than the room, or none. */
export function seenFromTop(come: readonly string[], height: (key: string) => number | undefined, room: number): string | null {
  return come.find((key) => (height(key) ?? 0) > room) ?? null;
}

/** The local day a moment falls on, as a key: `2026-12-13`. */
export function dayKey(at: number): string {
  const day = new Date(at);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

/** What a day's line says: Today, Yesterday, else the weekday and the date, with the year where it is not this one. */
export function daySaid(at: number, now: number): string {
  const key = dayKey(at);
  if (key === dayKey(now)) return 'Today';
  const before = new Date(now);
  before.setDate(before.getDate() - 1);
  if (key === dayKey(before.getTime())) return 'Yesterday';
  const day = new Date(at);
  const said = day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return day.getFullYear() === new Date(now).getFullYear() ? said : `${said} ${day.getFullYear()}`;
}

/** Whether `message` carries on from `before`: the same author, said within `CARRIED_MS`, on the same day, neither refused. */
export function carriesOn(before: Message | undefined, message: Message, within = CARRIED_MS): boolean {
  return Boolean(before) && before!.author === message.author && message.at - before!.at >= 0 && message.at - before!.at < within && dayKey(before!.at) === dayKey(message.at) && !before!.refused;
}

/** A line of the app's own at its place in time, which is no message (decision 0232): nobody said it, and it is never unread. */
export interface OwnLine {
  id: string;
  at: number;
}

/** One line of the list: a day's line, the line before what is new, a line of the app's own, or a message (`carried` where it carries on). */
export type Entry = { kind: 'day'; key: string; said: string } | { kind: 'new'; key: string } | { kind: 'own'; key: string; id: string } | { kind: 'message'; key: string; message: Message; carried: boolean };

/**
 * The list's lines: a day's line before each day's first message, the new line before the first message said after
 * `lastRead` (a moment) by someone other than `me`, and each message; one after either line never carries on. With
 * `today: 'between'`, Today is said only where an earlier day's messages stand over it. The app's `own` lines stand among
 * them by their time, before a message said in the same moment, and no message carries on over one.
 */
export function entriesOf(messages: readonly Message[], options: { now: number; firstNew?: string | null; lastRead?: number | null; me?: string | null; within?: number; today?: 'always' | 'between'; own?: readonly OwnLine[] }): Entry[] {
  const out: Entry[] = [];
  let before: Message | undefined;
  let last: number | undefined;
  let newSaid = false;
  const first = options.firstNew === undefined ? newMessages(messages, options.lastRead, options.me)[0] : options.firstNew;
  // A day's line before the first of that day; whether this is the first.
  const begins = (at: number): boolean => {
    const key = dayKey(at);
    if (last !== undefined && dayKey(last) === key) return false;
    const plain = last === undefined && options.today === 'between' && key === dayKey(options.now);
    if (!plain) out.push({ kind: 'day', key: `day:${key}`, said: daySaid(at, options.now) });
    return true;
  };
  const own = [...(options.own ?? [])].sort((a, b) => a.at - b.at);
  let nth = 0;
  const putOwn = (until: number) => {
    for (; nth < own.length && own[nth]!.at <= until; nth += 1) {
      const { id, at } = own[nth]!;
      begins(at);
      out.push({ kind: 'own', key: `own:${id}`, id });
      last = at;
      before = undefined;
    }
  };
  for (const message of messages) {
    putOwn(message.at);
    let broken = begins(message.at);
    if (!newSaid && message.id === first) {
      out.push({ kind: 'new', key: 'new' });
      newSaid = true;
      broken = true;
    }
    out.push({ kind: 'message', key: message.id, message, carried: !broken && carriesOn(before, message, options.within) });
    before = message;
    last = message.at;
  }
  putOwn(Number.POSITIVE_INFINITY);
  return out;
}

/** Lines of their own heights, one under another: where each stands and how tall all are. */
export interface LaidLines {
  tops: number[];
  height: number;
}

/** Lines laid one under another from each one's height (measured, else guessed). */
export function laidOut(heights: readonly number[]): LaidLines {
  const tops: number[] = [];
  let at = 0;
  for (const one of heights) {
    tops.push(at);
    at += one;
  }
  return { tops, height: at };
}

/** The line standing at `y` (the last where past the end, the first where above), found by halves. */
export function lineAt(laid: LaidLines, y: number): number {
  const { tops } = laid;
  if (!tops.length || y <= 0) return 0;
  let low = 0;
  let high = tops.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (tops[mid]! <= y) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** The lines to draw of a list scrolled to `top`, `height` tall, `over` more either way: from `first` to `last`. */
export function messagesInSight(laid: LaidLines, top: number, height: number, over = 6): { first: number; last: number } {
  const count = laid.tops.length;
  if (!count) return { first: 0, last: 0 };
  const first = Math.max(0, lineAt(laid, top) - over);
  const last = Math.min(count, lineAt(laid, top + height) + 1 + over);
  return { first, last: Math.max(first, last) };
}

/**
 * The line a list scrolled to `top` holds to (moonglass-410): the first whose top is in sight that is one of the app's
 * own (`own`: a message, a line of a log), since a line that names a day or says something is loading moves up over the
 * older ones as they come, or goes. Where none of the app's own stands there or under it, the first line in sight. The
 * list's top may then be over the line held, and its offset less than nothing.
 */
export function heldLine(laid: LaidLines, top: number, own: (at: number) => boolean): number {
  let first = lineAt(laid, top);
  if (laid.tops[first]! < top && first + 1 < laid.tops.length) first += 1;
  for (let at = first; at < laid.tops.length; at += 1) if (own(at)) return at;
  return first;
}

/**
 * Where a list goes so that what the person was reading stays put as lines come or change above it: the line that was
 * at the top (`anchor`, its key, `offset` pixels above the top) at the same place again. Null where it is gone.
 */
export function keptAt(keys: readonly string[], laid: LaidLines, anchor: { key: string; offset: number } | null): number | null {
  if (!anchor) return null;
  const at = keys.indexOf(anchor.key);
  return at < 0 ? null : Math.max(0, laid.tops[at]! + anchor.offset);
}

/** Whether a list scrolled to `top` stands at its foot, within `slack` pixels: there it follows what comes. */
export function atFoot(top: number, height: number, whole: number, slack = 24): boolean {
  return top + height >= whole - slack;
}

/**
 * Whether a list scrolled to `top` is still at its foot (moonglass-413), asked against `laid`, the height it was last
 * laid out with, which is where it put itself. What a line has grown to since (a picture come) the list has not gone
 * along with yet, and asked of that it would seem to be read above. Whoever scrolled up is above `laid` too.
 */
export function stillAtFoot(top: number, height: number, laid: number, slack?: number): boolean {
  return atFoot(top, height, laid, slack);
}

/**
 * Where a list goes as its box comes to another height (moonglass-216): to its foot where it was following, `following` as
 * it was before the box changed, since asked of the smaller box it would be no; else to `kept`, what was read while it was
 * last in sight, or nowhere. A box of no height is out of sight, and changes nothing.
 */
export function resizedTo(box: { height: number; whole: number }, following: boolean, kept: number | null): number | null {
  if (box.height <= 0) return null;
  return following ? Math.max(0, box.whole - box.height) : kept;
}

/** The message the arrows go to from the one at `at` among the messages' places, or null where it stays. */
export function messageStep(count: number, at: number | null, key: string): number | null {
  if (!count) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (at === null) return key === 'ArrowUp' || key === 'ArrowDown' ? count - 1 : null;
  if (key === 'ArrowUp') return at > 0 ? at - 1 : null;
  if (key === 'ArrowDown') return at < count - 1 ? at + 1 : null;
  return null;
}

/** A message's time as it is shown beside its name: hours and minutes, on the person's clock. */
export function messageTime(at: number): string {
  return new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Explicit and time-based unread messages, in list order. The source has already merged ids. */
export function newMessages(messages: readonly Message[], lastRead?: number | null, me?: string | null, news?: readonly string[]): string[] {
  const named = new Set(news);
  return messages.filter((one) => !one.sending && one.author !== me && (named.has(one.id) || (lastRead != null && one.at > lastRead))).map((one) => one.id);
}

export const READ_MS = 2500;

/** Only uninterrupted visits are kept in since. */
export function readMessages(since: ReadonlyMap<string, number>, now: number): string[] {
  return [...since].filter(([, start]) => now - start >= READ_MS).map(([id]) => id);
}

/** A sliver at the foot still counts as below. Tops include lines outside the drawn window. */
export function messagesBelow(tops: ReadonlyMap<string, number>, foot: number): string[] {
  return [...tops].filter(([, top]) => top >= foot - 8).map(([id]) => id);
}

/** A browser can round the scroll position past a message top at fractional scale. */
export function topsInSight(tops: ReadonlyMap<string, number>, start: number, end: number): string[] {
  return [...tops].filter(([, top]) => top >= start - 1 && top < end).map(([id]) => id);
}
