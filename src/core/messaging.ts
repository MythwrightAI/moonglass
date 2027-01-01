// A messaging app (moonglass-430, decision 0232), its rules pure: one main agent a person talks with, whose conversation is
// home; the channels and boards in which the other agents work, the record of what they said and decided; where a person is
// as an address; what is in sight in the room there is, and what Esc and Back do next; and the list's lines. Everything comes
// from the app's `MessagingSource` (`messagingsource.ts`), which answers each change yes, or no with a sentence. The template
// (`src/templates/messaging/`) draws it and keeps no rule of its own.

import { fillPath, matchPath, readAddress, writeAddress } from './address.ts';
import type { Here, MessagingBoard, MessagingMain, MessagingPerson, MessagingPress, MessagingQuiet, MessagingRoom, MessagingSource, MessagingTasks, MessagingWaiting, MessagingWhere, MessagingWork } from './messagingsource.ts';
import type { OutlineNode } from './outline.ts';
import type { ListShows } from './stands.ts';

const ASKED = ['space', 'me', 'main', 'home', 'people', 'rooms', 'waiting', 'work', 'messages', 'thread', 'send', 'made', 'thing', 'listen'] as const;

/** What a source an app hands in lacks, as a sentence; null where it has all it must. */
export function messagingSourceProblem(given: unknown): string | null {
  if (typeof given !== 'object' || given === null) return 'A messaging source is an object with the functions of `MessagingSource`.';
  const lacks = ASKED.filter((name) => typeof (given as Record<string, unknown>)[name] !== 'function');
  if (lacks.length) return `The messaging source has no ${lacks.join(', ')}: each is a function (src/core/messagingsource.ts says what it answers).`;
  // With nobody signed in yet there may be no agent to name.
  if ((given as MessagingSource).closed?.()?.nobody) return null;
  const main = (given as MessagingSource).main() as MessagingMain | null | undefined;
  return main?.id && main.name ? null : 'The messaging source names no main agent: `main()` answers its `id` and its `name`, whose conversation is home.';
}

// ---- Where the reader is ----

/** What is opened at the right: a message's thread, something made, somebody, or who is at work. */
export interface MessagingOpened {
  kind: 'thread' | 'thing' | 'person' | 'work';
  id: string;
}

/**
 * Where the reader is: a conversation or a board, with something opened beside it or not, and the message or card it was
 * asked for (`mark`); the list, a screen of its own on a phone alone; or the settings.
 */
export type MessagingPlace = (MessagingWhere & { opened?: MessagingOpened; mark?: string }) | { at: 'list' } | { at: 'settings'; section?: string };

/** The addresses of a messaging app, as `app.places.routes` takes them. */
export const MESSAGING_PATHS = {
  home: '/',
  list: '/list',
  homeOpened: '/:kind/:id',
  room: '/in/:room',
  roomOpened: '/in/:room/:kind/:id',
  board: '/board/:board',
  boardOpened: '/board/:board/:kind/:id',
  settings: '/settings',
  section: '/settings/:section',
} as const;

const KINDS: readonly string[] = ['thread', 'thing', 'person', 'work'];

/** Where an address is; one nothing is at is home. */
export function placeOfMessaging(address: string): MessagingPlace {
  const { path, at: mark } = readAddress(address);
  if (path === MESSAGING_PATHS.list) return { at: 'list' };
  if (path === MESSAGING_PATHS.settings) return { at: 'settings' };
  const section = matchPath(MESSAGING_PATHS.section, path);
  if (section) return { at: 'settings', section: section.section! };
  const placed = (where: MessagingWhere, kind?: string, id?: string): MessagingPlace => ({
    ...where,
    ...(kind && KINDS.includes(kind) ? { opened: { kind: kind as MessagingOpened['kind'], id: id! } } : {}),
    ...(mark === undefined ? {} : { mark }),
  });
  const room = matchPath(MESSAGING_PATHS.roomOpened, path) ?? matchPath(MESSAGING_PATHS.room, path);
  if (room) return placed({ at: 'room', room: room.room! }, room.kind, room.id);
  const board = matchPath(MESSAGING_PATHS.boardOpened, path) ?? matchPath(MESSAGING_PATHS.board, path);
  if (board) return placed({ at: 'board', board: board.board! }, board.kind, board.id);
  const home = matchPath(MESSAGING_PATHS.homeOpened, path);
  return placed({ at: 'home' }, home?.kind, home?.id);
}

export function addressOfMessaging(place: MessagingPlace): string {
  if (place.at === 'list') return MESSAGING_PATHS.list;
  if (place.at === 'settings') return (place.section && fillPath(MESSAGING_PATHS.section, { section: place.section })) || MESSAGING_PATHS.settings;
  const { opened, mark } = place;
  const values: Record<string, string> = { ...opened };
  let path: string = opened ? MESSAGING_PATHS.homeOpened : MESSAGING_PATHS.home;
  if (place.at === 'room') {
    values.room = place.room;
    path = opened ? MESSAGING_PATHS.roomOpened : MESSAGING_PATHS.room;
  } else if (place.at === 'board') {
    values.board = place.board;
    path = opened ? MESSAGING_PATHS.boardOpened : MESSAGING_PATHS.board;
  }
  return writeAddress({ path: fillPath(path, values) ?? '/', query: {}, ...(mark ? { at: mark } : {}) });
}

/** The conversation or board of a place, without what is opened beside it; null for the list and the settings. */
export function whereOf(place: MessagingPlace): MessagingWhere | null {
  if (place.at === 'home') return { at: 'home' };
  if (place.at === 'room') return { at: 'room', room: place.room };
  return place.at === 'board' ? { at: 'board', board: place.board } : null;
}

/** One key for a conversation or a board, told apart from every other. */
export const keyOfWhere = (where: MessagingWhere): string => (where.at === 'home' ? 'home' : where.at === 'room' ? `room:${where.room}` : `board:${where.board}`);

export const sameWhere = (a: MessagingWhere | null, b: MessagingWhere | null): boolean => (a && b ? keyOfWhere(a) === keyOfWhere(b) : a === b);

/** What is opened beside a conversation or a board; nothing in the list and the settings. */
export const openedOf = (place: MessagingPlace): MessagingOpened | undefined => ('opened' in place ? place.opened : undefined);

/** The message or card a place asks for. */
export const markOf = (place: MessagingPlace): string | null => ('mark' in place && place.mark ? place.mark : null);

// ---- What is in sight ----

/** Under the first a messaging app is one screen at a time; under the second the list gives way to what is opened. */
export const MESSAGING_ONE = 680;
export const MESSAGING_THREE = 1040;

/**
 * What the app is at: still read, where nothing is said of it yet; the first screen, one box, only where it is known that
 * home holds nothing (or nobody is signed in); or the app. An address that names something else opens that.
 */
export type MessagingStage = 'reading' | 'first' | 'app';

export function messagingStage(home: ListShows['shows'], place: MessagingPlace, nobody = false): MessagingStage {
  if (nobody) return 'first';
  if (place.at === 'room' || place.at === 'board') return 'app';
  return home === 'empty' ? 'first' : home === 'reading' ? 'reading' : 'app';
}

export interface MessagingScreens {
  /** How many of them stand side by side at the most. */
  fits: 'one' | 'two' | 'three';
  list: boolean;
  /** The conversation or the board in the middle. */
  middle: boolean;
  opened: boolean;
  settings: boolean;
}

/** What is in sight in a window `width` wide. */
export function messagingScreens(width: number, place: MessagingPlace, stage: MessagingStage = 'app'): MessagingScreens {
  const fits = width < MESSAGING_ONE ? 'one' : width < MESSAGING_THREE ? 'two' : 'three';
  const none = { fits, list: false, middle: false, opened: false, settings: false } as const;
  if (place.at === 'settings') return { ...none, settings: true };
  if (stage !== 'app') return { ...none, middle: true };
  const opened = openedOf(place) !== undefined;
  if (fits === 'one') return { ...none, list: place.at === 'list', middle: place.at !== 'list' && !opened, opened };
  return { ...none, list: fits === 'three' || !opened, middle: true, opened };
}

/** What a way back does: a step back along the walk, so that Back does not open again what was closed; or a place gone to. */
export type MessagingWay = 'step' | MessagingPlace;

/**
 * What Esc and × do: close all that is opened to the conversation it was opened from, or the settings to what was before
 * them; null where there is nothing to close. `steps` are the addresses walked, the one shown at `at`.
 */
export function messagingClose(steps: readonly string[], at: number): MessagingWay | null {
  const place = placeOfMessaging(steps[at] ?? '/');
  if (place.at === 'settings') {
    const before = steps.slice(0, at).reverse().map(placeOfMessaging);
    return before[0] && before[0].at !== 'settings' ? 'step' : (before.find((one) => one.at !== 'settings') ?? { at: 'home' });
  }
  if (!openedOf(place)) return null;
  const where = whereOf(place)!;
  const before = at > 0 ? placeOfMessaging(steps[at - 1]!) : null;
  return before && !openedOf(before) && sameWhere(whereOf(before), where) ? 'step' : where;
}

/** Whether ‹ goes back to something else that was open, and not to the conversation. */
export function openedBefore(steps: readonly string[], at: number): boolean {
  if (at < 1) return false;
  const [place, before] = [placeOfMessaging(steps[at] ?? '/'), placeOfMessaging(steps[at - 1]!)];
  return Boolean(openedOf(place) && openedOf(before) && sameWhere(whereOf(before), whereOf(place)));
}

/**
 * What ‹ does: from what was opened from something open, back to that; from what is opened, to its conversation; from a
 * conversation to the list, and from a section of the settings to their list, each a screen of its own on a phone.
 */
export function messagingBack(steps: readonly string[], at: number): MessagingWay {
  if (openedBefore(steps, at)) return 'step';
  const place = placeOfMessaging(steps[at] ?? '/');
  const before = at > 0 ? placeOfMessaging(steps[at - 1]!) : null;
  if (place.at === 'settings' && place.section) return before?.at === 'settings' && !before.section ? 'step' : { at: 'settings' };
  return messagingClose(steps, at) ?? (before?.at === 'list' ? 'step' : { at: 'list' });
}

/**
 * Where a link in a message's or a document's words goes, where it is one of the app's (`#/in/orders#m4`, `#/thing/plan`):
 * something named alone opens beside the conversation being read. Null for any other link.
 */
export function messagingLink(href: string, now: MessagingWhere): MessagingPlace | null {
  if (!href.startsWith('#/')) return null;
  const place = placeOfMessaging(href.slice(1));
  return place.at === 'home' && place.opened ? { ...now, opened: place.opened } : place;
}

// ---- Words ----

const SAID: Record<Here, string> = { here: 'here', working: 'working', away: 'away', off: 'not here' };

/** Whether somebody is there, in a word; where the app does not know, that. */
export function hereSaid(here: Here | undefined): string {
  return here ? SAID[here] : 'not known whether here';
}

/** How many are unread, as it is read out: nothing where none is, and not known said as that. */
export function unreadSaid(unread: number | null | undefined): string {
  return unread === null ? 'how many are unread is not known' : unread ? `${unread} unread` : '';
}

/** How many things wait on the reader, as it is read out: nothing where none does, and not known said as that. */
export const waitsSaid = (count: number | null): string =>
  count === null ? 'how many wait on you is not known' : count ? `${count} ${count === 1 ? 'thing waits' : 'things wait'} on you` : '';

/** What may be pressed in the line under the first screen's box, in the app's order: one alone is a list of one. */
export const pressesOf = ({ press }: Pick<MessagingQuiet, 'press'>): readonly MessagingPress[] => (!press ? [] : 'run' in press ? [press] : press);

/** Those at work beside the main agent. */
export const othersAtWork = (work: readonly MessagingWork[], main: string): MessagingWork[] => work.filter((one) => one.agent !== main && one.steps.length > 0);

/** How many of the others are at work, said over home's box; null where nobody is. */
export function atWorkSaid(work: readonly MessagingWork[], main: string): string | null {
  const count = othersAtWork(work, main).length;
  return count ? `${count} at work` : null;
}

/** What a box says while it is empty: whom one writes to there. */
export function hintOf(where: MessagingWhere, { main, rooms, people, me }: { main: MessagingMain; rooms: readonly MessagingRoom[]; people: readonly MessagingPerson[]; me: string }): string {
  if (where.at !== 'room') return `Write to ${main.name}`;
  const room = rooms.find((one) => one.id === where.room);
  if (!room) return 'Write a message';
  if (room.kind === 'direct') return `Write to ${room.name}`;
  const others = (room.members ?? []).filter((id) => id !== me).flatMap((id) => people.find((one) => one.id === id)?.name ?? []);
  if (others.length === 0) return `Write in #${room.name}`;
  return others.length > 2 ? `Write to the ${others.length} in #${room.name}` : `Write to ${others.join(' and ')} in #${room.name}`;
}

/** How a list of tasks stands: `5 tasks, 2 done`. */
export function tasksSaid({ columns, tasks }: Pick<MessagingTasks, 'columns' | 'tasks'>): string {
  if (!tasks.length) return 'No tasks yet';
  const ends = new Set(columns.filter((one) => one.done).map((one) => one.id));
  const done = tasks.filter((one) => ends.has(one.column)).length;
  return `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}${done ? `, ${done} done` : ''}`;
}

// ---- The list ----

/** The groups of the list: what is on record, the direct messages, what was put away. */
export const MESSAGING_GROUPS = { record: 'group:record', direct: 'group:direct', archive: 'group:archive' } as const;

const counted = (unread: number): number | string => (unread > 99 ? '99+' : unread);

export interface MessagingListed {
  main: MessagingMain;
  rooms: readonly MessagingRoom[];
  boards: readonly MessagingBoard[];
  people: readonly MessagingPerson[];
  /** Null where the app does not know, which is not none. */
  waiting: readonly MessagingWaiting[] | null;
}

const roomAt = (one: MessagingRoom): MessagingWhere => ({ at: 'room', room: one.id });
const boardAt = (one: MessagingBoard): MessagingWhere => ({ at: 'board', board: one.id });

/** Every conversation and board in the list's order, home first; those put away last. */
export function messagingRound({ rooms, boards }: Pick<MessagingListed, 'rooms' | 'boards'>): MessagingWhere[] {
  const shown = rooms.filter((one) => !one.archived);
  return [
    { at: 'home' },
    ...shown.filter((one) => one.kind === 'channel').map(roomAt),
    ...boards.filter((one) => !one.archived).map(boardAt),
    ...shown.filter((one) => one.kind === 'direct').map(roomAt),
    ...rooms.filter((one) => one.archived).map(roomAt),
    ...boards.filter((one) => one.archived).map(boardAt),
  ];
}

/**
 * The list at the left: home first and apart; one group with the channels and the boards, always there; the direct
 * messages and the archive, left out where they hold nothing. Counts are quiet, one not known a `?` (what waits on the
 * person too), and only what is known to wait on the person marks home's line (the template draws the mark); a message
 * from a person is strong, since a person waits. Each is read out.
 */
export function messagingLines({ main, rooms, boards, people, waiting }: MessagingListed): OutlineNode[] {
  const line = (where: MessagingWhere, name: string, unread: number | null | undefined, said = '', strong = false): OutlineNode => {
    const node: OutlineNode = { id: keyOfWhere(where), name, strong, note: [said, unreadSaid(unread)].filter(Boolean).join(', ') };
    if (unread) node.count = counted(unread);
    else if (unread === null) node.count = '?';
    return node;
  };
  const roomLine = (one: MessagingRoom): OutlineNode => {
    if (one.kind === 'channel') return line(roomAt(one), one.name, one.unread);
    const person = people.find((who) => who.id === one.person);
    return line(roomAt(one), one.name, one.unread, hereSaid(person?.here), Boolean(one.unread) && (person?.kind ?? 'person') === 'person');
  };
  const boardLine = (one: MessagingBoard) => line(boardAt(one), one.name, one.unread, 'board');
  const group = (id: string, name: string, children: OutlineNode[]): OutlineNode => ({ id, name, line: 'section', children });
  const count = waiting && waiting.length;
  // What is unread in home gives way to what waits, and to not knowing what does.
  const home = line({ at: 'home' }, main.name, count === 0 ? main.unread : 0, waitsSaid(count), true);
  if (count === null) home.count = '?';
  const channels = rooms.filter((one) => one.kind === 'channel' && !one.archived).map(roomLine);
  const listed = boards.filter((one) => !one.archived).map(boardLine);
  const record = channels.length && listed.length ? 'Channels and boards' : listed.length ? 'Boards' : 'Channels';
  const groups = [
    group(MESSAGING_GROUPS.record, record, [...channels, ...listed]),
    group(MESSAGING_GROUPS.direct, 'Direct messages', rooms.filter((one) => one.kind === 'direct' && !one.archived).map(roomLine)),
    group(MESSAGING_GROUPS.archive, 'Archive', [...rooms.filter((one) => one.archived).map(roomLine), ...boards.filter((one) => one.archived).map(boardLine)]),
  ];
  return [home, ...groups.filter((one) => one.children!.length > 0)];
}

/** The next conversation or board with something unread, down the list from the one being read and round again; null where there is none. */
export function nextUnread(listed: Pick<MessagingListed, 'main' | 'rooms' | 'boards'>, now: MessagingWhere): MessagingWhere | null {
  const unread = (where: MessagingWhere): number => {
    if (where.at === 'home') return listed.main.unread ?? 0;
    if (where.at === 'room') return listed.rooms.find((one) => one.id === where.room)?.unread ?? 0;
    return listed.boards.find((one) => one.id === where.board)?.unread ?? 0;
  };
  const round = messagingRound(listed);
  const at = round.findIndex((one) => sameWhere(one, now));
  return [...round.slice(at + 1), ...round.slice(0, Math.max(0, at))].find((one) => unread(one) > 0) ?? null;
}
