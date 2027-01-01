// The messaging template's sample (moonglass-430): a `MessagingSource` played in the page from the template's options, so that
// it can be tried before there is a server. The main agent answers the first words and says what it `made`, a message at a
// time; then the others are at work in their channels. An answer to its question, a message or a reply is answered in a line.
// Nothing here is a model: the words are the options'. An app hands the template a source of its own, and none of this is used.

import type { CommentSource, Thread } from '../../core/comments.ts';
import type { DoingStep } from '../../core/doing.ts';
import { holds } from '../../core/finding.ts';
import type { Message, MessageSource } from '../../core/messages.ts';
import { dayKey, messageTime } from '../../core/messages.ts';
import { addressOfMessaging, keyOfWhere } from '../../core/messaging.ts';
import type { MessagingBoard, MessagingFound, MessagingPerson, MessagingRoom, MessagingSent, MessagingSource, MessagingThing, MessagingWaiting, MessagingWhere, MessagingWork } from '../../core/messagingsource.ts';
import type { MessagingOptions, SampleChannel, SamplePerson } from './info.ts';

/** Does something later; the page's own timer unless a test gives one. */
export type After = (ms: number, then: () => void) => void;

const ME = 'me';
const HOME: MessagingWhere = { at: 'home' };
const idOf = (name: string): string => name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'one';

/** Of what the options gave, the ones with a name of their own, each name once. */
function named<T extends { name: string }>(given: readonly T[], taken: readonly string[] = [ME]): T[] {
  const seen = new Set<string>(taken);
  return given.filter((one) => {
    const id = typeof one?.name === 'string' && one.name.trim() ? idOf(one.name) : null;
    return id !== null && !seen.has(id) && Boolean(seen.add(id));
  });
}

/** What the main agent says with each thing it makes, where the options say nothing. */
const SAID: Record<string, string> = {
  document: 'I wrote down what I understood. Change anything that is wrong.',
  tasks: 'This is the work, in the order I would do it.',
  joined: 'I asked somebody to read along.',
  question: 'One thing I cannot guess:',
};
const DOES: Record<string, string> = { document: 'Writing the plan', tasks: 'Putting the work in order', joined: 'Asking somebody to read along', question: 'Reading it once more' };

/** The sample and its hands: `stop` lets go of what it was still to say. */
export interface SampleMessaging extends MessagingSource {
  /** The sample always knows. */
  waiting(): readonly MessagingWaiting[];
  stop(): void;
}

export function sampleMessaging(options: MessagingOptions, after?: After): SampleMessaging {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const pace = Math.max(0, options.pace);
  const later: After = (ms, then) => {
    if (pace === 0) return then();
    if (after) return after(ms * pace, then);
    const timer = setTimeout(() => (timers.delete(timer), then()), ms * pace);
    timers.add(timer);
  };

  const began = Date.parse(options.now.replace(' ', 'T'));
  const fixed = Number.isNaN(began) ? null : began;
  // Played at a set time, each thing said is a few seconds after the one before.
  let ticks = 0;
  const clock = () => (fixed === null ? Date.now() : fixed + (ticks += 1) * 1000);

  const person = (kind: 'person' | 'agent') => (one: SamplePerson): MessagingPerson => ({
    id: idOf(one.name),
    name: one.name.trim(),
    kind,
    here: one.here ?? 'here',
    says: one.says,
  });
  const lead = person('agent')({ ...options.main, name: options.main?.name?.trim() || 'Agent' });
  const agents = named(options.agents, [ME, lead.id]).map(person('agent'));
  const friends = named(options.people, [ME, lead.id, ...agents.map((one) => one.id)]).map(person('person'));
  let people: MessagingPerson[] = [{ id: ME, name: 'You', kind: 'person', here: 'here' }, lead, ...agents, ...friends];
  const byName = (name: string | null | undefined): string | null => people.find((one) => one.id === idOf(name ?? ''))?.id ?? null;
  const isAgent = (id: string) => people.some((one) => one.id === id && one.kind === 'agent');

  let said = 0;
  const messageOf = (author: string, text: string, at: number, more: Partial<Message> = {}): Message => {
    const who = people.find((one) => one.id === author);
    said += 1;
    return { id: `m${said}`, author, name: who?.name ?? author, at, text, ...(isAgent(author) ? { kind: 'agent', faceKind: 'agent' as const } : {}), ...more };
  };

  // Until the first words there is nothing: no channel, no board, nobody at work.
  let rooms: MessagingRoom[] = [];
  let boards: MessagingBoard[] = [];
  let things = new Map<string, MessagingThing>();
  let work: MessagingWork[] = [];
  let mainDoes: DoingStep[] = [];
  let homeUnread = 0;
  let homeRead = 0;
  const messages = new Map<string, readonly Message[]>();
  const cards = new Map<string, string[]>();
  const replies = new Map<string, readonly Message[]>();
  const NONE: readonly Message[] = [];
  const said_ = (where: MessagingWhere) => messages.get(keyOfWhere(where)) ?? NONE;

  const heard = new Set<() => void>();
  const tell = () => {
    for (const one of [...heard]) one();
  };
  const listen = (one: () => void) => (heard.add(one), () => void heard.delete(one));

  const say = (where: MessagingWhere, message: Message) => void messages.set(keyOfWhere(where), [...said_(where), message]);
  const change = (where: MessagingWhere, id: string, to: Partial<Message>) => void messages.set(keyOfWhere(where), said_(where).map((one) => (one.id === id ? { ...one, ...to } : one)));
  const roomSet = (id: string, to: Partial<MessagingRoom>) => void (rooms = rooms.map((one) => (one.id === id ? { ...one, ...to } : one)));
  let reading: string | null = 'home';
  const heardFrom = (where: MessagingWhere, message: Message) => {
    say(where, message);
    if (reading === keyOfWhere(where)) return;
    if (where.at === 'home') homeUnread += 1;
    else if (where.at === 'room') roomSet(where.room, { unread: (rooms.find((one) => one.id === where.room)?.unread ?? 0) + 1 });
  };
  const standing = (who: string, here: MessagingPerson['here']) => void (people = people.map((one) => (one.id === who ? { ...one, here } : one)));

  /** The main agent at work: each step a while, then `then`. */
  const does = (steps: readonly { text: string; ms: number; then?: () => void }[], then?: () => void) => {
    standing(lead.id, 'working');
    const at = (nth: number) => {
      if (nth >= steps.length) {
        mainDoes = [];
        standing(lead.id, 'here');
        then?.();
        return tell();
      }
      mainDoes = steps.map((one, i) => ({ id: String(i), text: one.text, state: i < nth ? 'done' : i === nth ? 'doing' : 'waiting' }));
      tell();
      later(steps[nth]!.ms, () => (steps[nth]!.then?.(), at(nth + 1)));
    };
    at(0);
  };

  const given: SampleChannel[] = named(options.channels, []);
  const roomOfName = (name: string | undefined): MessagingWhere | undefined => (given.some((one) => idOf(one.name) === idOf(name ?? '')) ? { at: 'room', room: idOf(name!) } : undefined);
  /** The channels as the work begins: what was said in them so far, and how much of it is new. */
  const openChannels = () => {
    rooms = given.map((one): MessagingRoom => {
      const id = idOf(one.name);
      const lines = Array.isArray(one.said) ? one.said : [];
      const list = lines.map((line) => messageOf(byName(line.from) ?? lead.id, String(line.text), clock(), line.id ? { id: line.id } : {}));
      messages.set(keyOfWhere({ at: 'room', room: id }), list);
      const unread = Math.min(list.length, Math.max(0, one.unread ?? 0));
      const members = one.members?.map(byName).filter((who): who is string => who !== null) ?? agents.map((who) => who.id);
      return { id, name: one.name.trim(), kind: 'channel', about: one.about, members: [...new Set([ME, ...members])], unread, lastRead: unread ? list[list.length - unread]!.at - 1 : clock(), archived: one.archived };
    });
    rooms.push(...friends.map((one): MessagingRoom => ({ id: `with-${one.id}`, name: one.name, kind: 'direct', person: one.id, unread: 0, lastRead: clock() })));
    people = people.map((one) => {
      const names = rooms.filter((room) => room.kind === 'channel' && room.members?.includes(one.id)).map((room) => `#${room.name}`);
      return one.id === ME || !names.length ? one : { ...one, facts: [{ name: 'Works in', value: names.join(', ') }] };
    });
  };
  const beginWork = () => {
    const at = clock();
    work = options.work.flatMap((one): MessagingWork[] => {
      const agent = byName(one?.who);
      if (!agent || !Array.isArray(one.steps)) return [];
      standing(agent, 'working');
      return [{ agent, where: roomOfName(one.in), steps: one.steps.map((text, i) => ({ id: String(i), text: String(text), state: i ? 'waiting' : 'doing', since: i ? null : at })) }];
    });
  };

  /** A thing is made: a message in home with its card, and a board in the list where it is one. */
  const make = ({ said: words, ...thing }: MessagingThing & { said?: string }) => {
    let own = thing as MessagingThing;
    if (own.kind === 'joined') own = { ...own, person: byName(own.person) ?? own.person };
    else if (own.kind === 'tasks') {
      own = { ...own, tasks: own.tasks.map((one) => ({ ...one, who: byName(one.who) })) };
      boards = [...boards, { id: own.id, name: own.title, unread: 0 }];
    }
    things = new Map(things).set(own.id, own);
    const message = messageOf(lead.id, words ?? SAID[own.kind] ?? own.title, clock());
    cards.set(message.id, [own.id]);
    heardFrom(HOME, message);
  };

  let begun = false;
  const begin = (text: string) => {
    begun = true;
    const mine = messageOf(ME, text, clock(), { sending: true });
    say(HOME, mine);
    openChannels();
    later(260, () => {
      change(HOME, mine.id, { sending: false });
      const made = options.made.filter((one) => typeof one?.id === 'string' && typeof one.kind === 'string');
      does(
        [
          { text: 'Reading what you wrote', ms: 1200, then: () => heardFrom(HOME, messageOf(lead.id, options.answer, clock())) },
          ...made.map((one) => ({ text: DOES[one.kind] ?? `Making ${one.title}`, ms: 1700, then: () => make(one) })),
        ],
        beginWork,
      );
    });
    tell();
  };

  const answers = ['Yes. I pass it on, and tell you here when it is done.', 'Good to know. I change it.', 'I read it. I put it in the plan.'];
  let answered = 0;
  const answer = () => answers[(answered += 1) % answers.length]!;
  /** Who answers there: the main agent at home, else the first agent of the channel, or the person themself. */
  const speaksIn = (where: MessagingWhere): string | null => {
    if (where.at === 'home') return lead.id;
    const room = where.at === 'room' ? rooms.find((one) => one.id === where.room) : undefined;
    return room?.members?.find(isAgent) ?? null;
  };
  const send = ({ where, thread, text }: MessagingSent): true | string => {
    if (where.at === 'board' || (where.at === 'room' && !rooms.some((one) => one.id === where.room))) return 'That channel is not here any more: choose another in the list.';
    if (!begun) return begin(text), true;
    const mine = messageOf(ME, text, clock(), { sending: true });
    const speaks = speaksIn(where);
    if (thread) {
      const put = (list: readonly Message[]) => (replies.set(thread, list), change(where, thread, { replies: list.length }));
      put([...(replies.get(thread) ?? []), mine]);
      later(260, () => {
        put((replies.get(thread) ?? []).map((one) => (one.id === mine.id ? { ...one, sending: false } : one)));
        tell();
        if (speaks) later(1400, () => (put([...(replies.get(thread) ?? []), messageOf(speaks, answer(), clock())]), tell()));
      });
    } else {
      say(where, mine);
      later(260, () => {
        change(where, mine.id, { sending: false });
        const reply = () => speaks && heardFrom(where, messageOf(speaks, answer(), clock()));
        if (where.at === 'home' && !mainDoes.length) does([{ text: 'Reading what you wrote', ms: 1400 }], reply);
        else later(1400, () => (reply(), tell()));
        tell();
      });
    }
    tell();
    return true;
  };

  const sources = new Map<string, MessageSource>();
  const sourceOf = (key: string, list: () => readonly Message[]): MessageSource => {
    const had = sources.get(key);
    if (had) return had;
    const made: MessageSource = { messages: list, listen, stands: () => 'here' };
    sources.set(key, made);
    return made;
  };
  // The message a thread is about, over its replies: the same list until one of them changes, as a message list expects.
  const threads = new Map<string, { of: Message; from: readonly Message[]; list: readonly Message[] }>();
  const threadOf = (where: MessagingWhere, id: string): readonly Message[] => {
    const root = said_(where).find((one) => one.id === id);
    if (!root) return NONE;
    const from = replies.get(id) ?? NONE;
    const had = threads.get(id);
    if (had?.of === root && had.from === from) return had.list;
    const { replies: count, ...of } = root;
    const list = [count ? { ...of, after: count === 1 ? '1 reply' : `${count} replies` } : of, ...from];
    threads.set(id, { of: root, from, list });
    return list;
  };

  // What is said beside a document's words, kept in the page.
  let notes = new Map<string, readonly Thread[]>();
  const commented = new Map<string, CommentSource>();
  const commentsOf = (thing: string): CommentSource => {
    const had = commented.get(thing);
    if (had) return had;
    const put = (change: (threads: readonly Thread[]) => readonly Thread[]): true => ((notes = new Map(notes).set(thing, change(notes.get(thing) ?? []))), tell(), true);
    const by = (text: string) => ((said += 1), { id: `n${said}`, who: 'You', text, at: messageTime(clock()) });
    const made: CommentSource = {
      threads: () => notes.get(thing) ?? [],
      start: (anchor, text) => put((all) => [...all, { id: `t${said + 1}`, anchor, resolved: false, said: [by(text)] }]),
      reply: (thread, text) => put((all) => all.map((one) => (one.id === thread ? { ...one, said: [...one.said, by(text)] } : one))),
      resolve: (thread, resolved) => put((all) => all.map((one) => (one.id === thread ? { ...one, resolved } : one))),
      listen,
    };
    commented.set(thing, made);
    return made;
  };

  const find: NonNullable<MessagingSource['find']> = (asked) => {
    const found: MessagingFound[] = [];
    const conversations: [MessagingWhere, string][] = [[HOME, lead.name], ...rooms.map((one): [MessagingWhere, string] => [{ at: 'room', room: one.id }, one.kind === 'channel' ? `#${one.name}` : one.name])];
    for (const [where, name] of conversations) for (const one of said_(where)) if (holds(`${one.name} ${one.text}`, asked)) found.push({ id: `${keyOfWhere(where)}/${one.id}`, kind: 'message', title: one.name, said: one.text, where: name, to: addressOfMessaging({ ...where, mark: one.id }) });
    for (const one of things.values()) {
      if (one.kind === 'document' && holds(`${one.title} ${one.text}`, asked)) found.push({ id: one.id, kind: 'document', title: one.title, said: one.says, to: addressOfMessaging({ ...HOME, opened: { kind: 'thing', id: one.id } }) });
      if (one.kind === 'tasks') for (const task of one.tasks) if (holds(task.title, asked)) found.push({ id: `${one.id}/${task.id}`, kind: 'card', title: task.title, where: one.title, to: addressOfMessaging({ at: 'board', board: one.id, mark: task.id }) });
    }
    for (const one of rooms) if (one.kind === 'channel' && holds(`${one.name} ${one.about ?? ''}`, asked)) found.push({ id: `room/${one.id}`, kind: 'channel', title: `#${one.name}`, said: one.about, to: addressOfMessaging({ at: 'room', room: one.id }) });
    for (const one of boards) if (holds(one.name, asked)) found.push({ id: `board/${one.id}`, kind: 'board', title: one.name, to: addressOfMessaging({ at: 'board', board: one.id }) });
    for (const one of people) if (one.id !== ME && begun && holds(one.name, asked)) found.push({ id: `person/${one.id}`, kind: 'person', title: one.name, said: one.says, to: addressOfMessaging({ ...HOME, opened: { kind: 'person', id: one.id } }) });
    return found;
  };

  const source: SampleMessaging = {
    stands: () => 'here',
    space: () => ({ id: idOf(options.space), name: options.space || 'My space' }),
    spaces: () => [options.space || 'My space', ...options.spaces.filter((one) => typeof one === 'string')].map((name) => ({ id: idOf(name), name })),
    me: () => ME,
    main: () => ({ id: lead.id, name: lead.name, says: lead.says, unread: homeUnread, lastRead: homeRead }),
    home: () => sourceOf('home', () => said_(HOME)),
    people: () => people,
    rooms: () => rooms,
    boards: () => boards,
    waiting: () =>
      [...things.values()]
        .filter((one) => one.kind === 'question' && !one.answered)
        .flatMap((one) => {
          const message = [...cards].find(([, made]) => made.includes(one.id))?.[0];
          return message ? [{ id: one.id, says: one.title, message }] : [];
        }),
    work: () => (mainDoes.length ? [{ agent: lead.id, steps: mainDoes }, ...work] : work),
    messages: (room) => sourceOf(`in ${room}`, () => said_({ at: 'room', room })),
    thread: (where, message) => sourceOf(`of ${keyOfWhere(where)} ${message}`, () => threadOf(where, message)),
    noFiles: 'This is a sample, and it keeps no files. Write it in words.',
    send,
    made: (message) => (cards.get(message.id) ?? []).map((id) => things.get(id)).filter((one): one is MessagingThing => one !== undefined),
    thing: (id) => things.get(id) ?? null,
    answer: (thing, act) => {
      const asked = things.get(thing);
      if (!asked) return 'That is not here any more.';
      if (asked.answered) return 'That was answered already.';
      const chosen = asked.acts?.find((one) => one.id === act);
      if (!chosen) return 'That is not one of its answers.';
      things = new Map(things).set(thing, { ...asked, answered: act, by: ME });
      does([{ text: 'Passing your answer on', ms: 1500 }], () => heardFrom(HOME, messageOf(lead.id, `“${chosen.label}” it is. I told the others, and they go on.`, clock())));
      tell();
      return true;
    },
    comments: (thing) => (things.get(thing)?.kind === 'document' ? commentsOf(thing) : null),
    find,
    day: (where, day) => said_(where).find((one) => dayKey(one.at) >= day)?.id ?? null,
    archive: (where, on) => {
      if (where.at === 'room') roomSet(where.room, { archived: on });
      else if (where.at === 'board') boards = boards.map((one) => (one.id === where.board ? { ...one, archived: on } : one));
      tell();
      return true;
    },
    read: (where) => {
      reading = where && keyOfWhere(where);
      if (where?.at === 'home') {
        homeRead = said_(HOME).at(-1)?.at ?? 0;
        if (!homeUnread) return;
        homeUnread = 0;
        return tell();
      }
      if (where?.at !== 'room' || !rooms.find((one) => one.id === where.room)?.unread) return;
      roomSet(where.room, { unread: 0, lastRead: said_(where).at(-1)?.at ?? clock() });
      tell();
    },
    listen,
    stop: () => {
      for (const one of timers) clearTimeout(one);
      timers.clear();
    },
  };
  if (!options.first) begin(options.words);
  return source;
}
