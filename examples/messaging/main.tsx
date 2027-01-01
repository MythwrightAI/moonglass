// An app handing the messaging template its own source, settings and kind of thing (decision 0232), so that none of the
// template's sample is left: the allotments, whose lists are plain values here and would be a server's. It has what the sample
// does not: a line of its own among the messages, a card with facts, comments beside a document, older messages fetched a page
// at a time, a count and a person it does not know of, a message that may have arrived, and a way to be signed out. Built into
// dist/examples/messaging/ beside the demo.

import type { CommentSource, Thread } from '../../src/core/comments.ts';
import { holds } from '../../src/core/finding.ts';
import type { Message, MessageSource } from '../../src/core/messages.ts';
import { dayKey, mergeMessages } from '../../src/core/messages.ts';
import { addressOfMessaging, keyOfWhere } from '../../src/core/messaging.ts';
import type { MessagingClosed, MessagingLine, MessagingPress, MessagingQuiet, MessagingSource, MessagingThing, MessagingWhere, MessagingWork } from '../../src/core/messagingsource.ts';
import type { MessagingCode } from '../../src/templates/messaging/code.ts';
import { messaging } from '../../src/templates/messaging/index.tsx';
import { mountTemplate } from '../../src/templates/kit.tsx';
import { shedOf } from './shed.tsx';

/** The time it is played at (`?now=2026-12-30 10:00`), so that its pictures stay the same; the clock's where not said. */
const asked = new URLSearchParams(location.search);
const at = asked.get('now') ?? '';
const NOW = Date.parse(at.replace(' ', 'T')) || Date.now();
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const heard = new Set<() => void>();
const tell = () => [...heard].forEach((one) => one());
const listen = (one: () => void) => (heard.add(one), () => void heard.delete(one));

let closed: MessagingClosed | null = null;
let archived = new Set(['beans']);
let unread: Record<string, number> = { 'with-mina': 1 };
let taken: string | null = null;

const lists = new Map<string, readonly Message[]>([
  [
    'home',
    [
      { id: 'h1', author: 'sol', name: 'Sol', at: NOW - 50 * MINUTE, text: 'What should I do this week?' },
      { id: 'h2', author: 'almanac', name: 'Almanac', kind: 'agent', faceKind: 'agent', at: NOW - 49 * MINUTE, text: 'The frost is over. Somebody has to water on Tuesday: it was asked in [#plots](#/in/plots#p2).' },
      { id: 'h3', author: 'almanac', name: 'Almanac', kind: 'agent', faceKind: 'agent', at: NOW - 20 * MINUTE, text: 'I wrote down what grows where.' },
    ],
  ],
  [
    'room:plots',
    [
      { id: 'p1', author: 'ivo', name: 'Ivo', at: NOW - 40 * MINUTE, text: 'The frost took the last beans. The kale is fine.' },
      { id: 'p2', author: 'mina', name: 'Mina', at: NOW - 12 * MINUTE, text: 'Who waters on Tuesday?' },
    ],
  ],
  ['room:with-mina', [{ id: 'd1', author: 'mina', name: 'Mina', at: NOW - 9 * MINUTE, text: 'Do you still have my spade?' }]],
  ['room:beans', [{ id: 'b1', author: 'ivo', name: 'Ivo', at: NOW - 90 * DAY, text: 'The beans are in. We are done here.' }]],
]);
const NONE: readonly Message[] = [];
/** What a server would still have of the plots, thirty days of it, given a page at a time. */
let older: Message[] = Array.from({ length: 60 }, (_, i) => ({ id: `o${i}`, author: i % 2 ? 'ivo' : 'mina', name: i % 2 ? 'Ivo' : 'Mina', at: NOW - 31 * DAY + (i * DAY) / 2, text: `Note ${i + 1} from the plots: ${i % 3 ? 'nothing new under the net.' : 'the kale grows.'}` }));

const listOf = (where: MessagingWhere) => lists.get(keyOfWhere(where)) ?? NONE;
const add = (where: MessagingWhere, message: Message) => void lists.set(keyOfWhere(where), [...listOf(where), message]);
const sources = new Map<string, MessageSource>();
const sourceOf = (where: MessagingWhere): MessageSource => {
  const key = keyOfWhere(where);
  const had = sources.get(key);
  if (had) return had;
  const made: MessageSource = { messages: () => listOf(where), listen, stands: () => 'here' };
  if (key === 'room:plots')
    Object.assign(made, {
      hasOlder: () => older.length > 0,
      older: async () => {
        await new Promise((done) => setTimeout(done, 60));
        const page = older.slice(-20);
        older = older.slice(0, -20);
        lists.set(key, mergeMessages(listOf(where), page));
        tell();
      },
    } satisfies Partial<MessageSource>);
  sources.set(key, made);
  return made;
};
const threads = new Map<string, MessageSource>();
const threadOf = (where: MessagingWhere, id: string): MessageSource => {
  const key = `${keyOfWhere(where)}/${id}`;
  const had = threads.get(key);
  if (had) return had;
  let root: Message | undefined;
  let list = NONE;
  const made: MessageSource = {
    messages: () => {
      const now = listOf(where).find((one) => one.id === id);
      if (now !== root) list = (root = now) ? [now!] : NONE;
      return list;
    },
    listen,
    stands: () => 'here',
  };
  threads.set(key, made);
  return made;
};

const rota = (): MessagingThing => ({
  kind: 'app:rota',
  id: 'rota',
  title: 'Rota for spring',
  says: 'Two days a week',
  facts: [
    { name: 'Tuesday', value: taken === 'take' ? 'Sol' : 'Nobody yet' },
    { name: 'Friday', value: 'Ivo' },
  ],
  acts: [
    { id: 'take', label: 'Take Tuesday' },
    { id: 'leave', label: 'Not me' },
  ],
  answered: taken,
  by: taken && 'sol',
});
const beds: MessagingThing = { kind: 'document', id: 'beds', title: 'What grows where', text: '# Beds\n\nKale by the gate, beans along the fence.\n\nThe net stays on until April.' };
// `?own` puts a board of the app's own kind in the list, the shed (shed.tsx).
const shed = asked.has('own') ? shedOf(tell, listen) : null;
const thingOf = (id: string): MessagingThing | null => (id === 'rota' ? rota() : id === 'beds' ? beds : told && id === 'digging' ? digging : far && id === 'seeds' ? seeds : (shed?.thing(id) ?? null));

let notes: Thread[] = [{ id: 'n1', anchor: { start: 0, end: 0, quote: 'The net stays on until April.', under: ['Beds'] }, resolved: false, said: [{ id: 'n1a', who: 'Mina', text: 'The pigeons say May.', at: '10:12' }] }];
let noted = 0;
// `moonglassDemo.comments.hold()` keeps what is said on a comment waiting until `answer` lets it go by hand: taken, or
// refused in the sentence it is given.
let holding = false;
let held: ((why?: string) => void)[] = [];
const answered = (take: () => void): true | Promise<true | string> => {
  if (!holding) return (take(), true);
  return new Promise((done) => held.push((why) => (why ? done(why) : (take(), done(true)))));
};
const comments: CommentSource = {
  threads: () => notes,
  start: (anchor, text) => answered(() => ((noted += 1), (notes = [...notes, { id: `m${noted}`, anchor, resolved: false, said: [{ id: `m${noted}a`, who: 'Sol', text, at: '12:00' }] }]), tell())),
  reply: (thread, text) => answered(() => ((noted += 1), (notes = notes.map((one) => (one.id === thread ? { ...one, said: [...one.said, { id: `m${noted}a`, who: 'Sol', text, at: '12:00' }] } : one))), tell())),
  resolve: (thread, resolved) => ((notes = notes.map((one) => (one.id === thread ? { ...one, resolved } : one))), tell(), true),
  listen,
};
// `moonglassDemo.own(words)` puts one in after everything said, with the rota's card under its words.
let ownLines: readonly MessagingLine[] = [{ id: 'frost', at: NOW - 30 * MINUTE, says: 'Last night was above zero for the first time since November.' }];
const NO_LINES: readonly MessagingLine[] = [];

// `?quiet=two` begins it on the first screen, nothing said yet, as after a refusal, with so many things to press in the line
// under the box: none, empty, one, listed (one, in a list), two, long. What was pressed is said in the line's second sentence.
let quiet = asked.get('quiet');
if (quiet !== null) lists.set('home', []);
let did = '';
let times = 0;
const press = (label: string): MessagingPress => ({ label, run: () => ((times += 1), (did = `${label}: pressed, ${times} in all.`), tell()) });
const another = press('Ask somebody else');
const why = press('See why');
const long = press('Read everything the almanac answered when it was asked, word for word, from the first line to the last');
const PRESSES: Record<string, MessagingQuiet['press']> = { empty: [], one: another, listed: [another], two: [another, why], long: [another, long, why] };

// `?about` says more of the plots, of home and of a board than a phone's head has room for; `?named` gives the plots and Mina
// names of 60 letters.
const LONG_NAME = 'a-long-name-'.repeat(5);
const told = asked.has('about');
let about = told ? 'Nobody in this channel answers what is written here. Your cofounder is written to at home.' : 'What grows, and what does not';
const digging: MessagingThing = { kind: 'tasks', id: 'digging', title: 'Digging', columns: [{ id: 'next', name: 'Next' }], tasks: [{ id: 'g1', title: 'Turn the bed by the gate', column: 'next' }] };

// `?long` has forty messages before the others in home, a card and a link far up among them, and Ivo at work in the plots.
// `moonglassDemo.anew('h3')` takes a message away and gives it back, so that its line is drawn anew.
const far = asked.has('long');
const seeds: MessagingThing = { kind: 'document', id: 'seeds', title: 'Seeds kept from last year', text: '# Seeds\n\nBeans, kale and two kinds of squash.' };
const talk = (_: unknown, i: number): Message => ({ id: `k${i + 1}`, author: 'almanac', name: 'Almanac', kind: 'agent', faceKind: 'agent', at: NOW - (200 - i) * MINUTE, text: i === 8 ? 'Before that, read [where the beds are](#/thing/beds).' : `Line ${i + 1} of a long talk about the year.` });
if (far) lists.set('home', [...Array.from({ length: 40 }, talk), ...listOf({ at: 'home' })]);
const atWork: readonly MessagingWork[] = [{ agent: 'ivo', where: { at: 'room', room: 'plots' }, steps: [{ id: 'dig', text: 'Digging the last bed', state: 'doing' }] }];
const NO_WORK: readonly MessagingWork[] = [];
const anew = async (id: string) => {
  const all = listOf({ at: 'home' });
  for (const some of [all.filter((one) => one.id !== id), all]) {
    lists.set('home', some);
    tell();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }
};

// `?untold` begins with it not known how many things wait on the reader, and `moonglassDemo.waits(null)` says so later;
// `waits(1)` and `waits(0)` say one thing and none.
let waits: number | null | undefined = asked.has('untold') ? null : undefined;
const ROTA_WAITS = [{ id: 'rota', says: 'Who waters on Tuesday', message: 'h2' }];

let sent = 0;
const source: MessagingSource = {
  stands: () => 'here',
  space: () => ({ id: 'allotments', name: 'Allotments' }),
  closed: () => closed,
  me: () => 'sol',
  main: () => (closed ? { id: '', name: '' } : { id: 'almanac', name: 'Almanac', says: told ? 'Knows what to do when, and asks the others only what the weather does not tell' : 'Knows what to do when' }),
  quiet: () => (closed ? null : quiet === null ? { says: 'Almanac answers.', then: 'It knows the weather until Sunday.' } : { says: 'Almanac cannot answer now.', press: PRESSES[quiet], then: did || 'It knows the weather until Sunday.' }),
  home: () => sourceOf({ at: 'home' }),
  people: () => [
    { id: 'sol', name: 'Sol', here: 'here' },
    { id: 'almanac', name: 'Almanac', kind: 'agent', here: 'here', says: 'Knows what to do when' },
    { id: 'ivo', name: 'Ivo', says: 'Plot 4' },
    { id: 'mina', name: 'Mina', here: 'off', says: 'Plot 9', facts: [{ name: 'Waters', value: 'On Friday' }] },
  ],
  rooms: () => [
    { id: 'plots', name: asked.has('named') ? LONG_NAME : 'plots', kind: 'channel', about, members: ['sol', 'ivo', 'mina'], unread: null, archived: archived.has('plots') },
    { id: 'beans', name: 'beans', kind: 'channel', about: 'The beans of this year', members: ['sol', 'ivo'], archived: archived.has('beans') },
    { id: 'with-mina', name: asked.has('named') ? LONG_NAME : 'Mina', kind: 'direct', person: 'mina', unread: unread['with-mina'] ?? 0, lastRead: NOW - 60 * MINUTE },
  ],
  boards: () => [
    ...(told ? [{ id: 'digging', name: 'Digging', about: 'What is still to be dug before the frost comes back, and who has said yes to it' }] : []),
    ...(shed && !closed ? [{ id: 'shed', name: 'The shed', about: 'What hangs there' }] : []),
  ],
  waiting: () => (waits === null ? null : (waits ?? (taken ? 0 : 1)) ? ROTA_WAITS : []),
  work: () => (far ? atWork : NO_WORK),
  messages: (room) => sourceOf({ at: 'room', room }),
  thread: threadOf,
  lines: (where) => (where.at === 'home' ? ownLines : NO_LINES),
  noFiles: 'Pictures go on the board by the gate.',
  send: ({ where, text }) => {
    if (text.includes('gate')) return 'The gate is shut until spring: nothing can be said of it before then.';
    sent += 1;
    add(where, { id: `s${sent}`, author: 'sol', name: 'Sol', at: NOW + sent * 1000, text, ...(text.includes('storm') ? { unsure: 'This may have arrived: the line broke as it was sent. Look here again before you say it twice.' } : {}) });
    tell();
    return true;
  },
  made: (message) => (message.id === 'h1' && shed ? [shed.way] : message.id === 'h2' ? [rota()] : message.id === 'h3' ? [beds] : message.id === 'k6' ? [seeds] : []),
  thing: thingOf,
  answer: (thing, act) => {
    if (thing === 'shed' && shed) return shed.answer(act);
    if (act === 'leave') return 'Somebody has to say yes first: ask Mina.';
    taken = act;
    tell();
    return true;
  },
  comments: (thing) => (thing === 'beds' ? comments : null),
  find: (asked) => [
    ...([{ at: 'home' }, { at: 'room', room: 'plots' }, { at: 'room', room: 'beans' }] as MessagingWhere[]).flatMap((where) =>
      listOf(where)
        .filter((one) => holds(one.text, asked))
        .map((one) => ({ id: one.id, title: one.name, said: one.text, kind: 'message' as const, where: where.at === 'room' ? `#${where.room}` : 'Almanac', to: addressOfMessaging({ ...where, mark: one.id }) })),
    ),
    ...(shed?.cards() ?? []).filter((one) => holds(one.name, asked)).map((one) => ({ id: one.id, title: one.name, kind: 'card' as const, where: 'The shed', to: addressOfMessaging({ at: 'board', board: 'shed', mark: one.id }) })),
  ],
  day: (where, day) => [...(where.at === 'room' && where.room === 'plots' ? older : []), ...listOf(where)].find((one) => dayKey(one.at) >= day)?.id ?? null,
  archive: (where, on) => {
    if (where.at !== 'room') return 'Only a channel is put away here.';
    archived = new Set(on ? [...archived, where.room] : [...archived].filter((one) => one !== where.room));
    tell();
    return true;
  },
  read: (where) => {
    if (where?.at !== 'room' || !unread[where.room]) return;
    unread = { ...unread, [where.room]: 0 };
    tell();
  },
  listen,
};

const code: MessagingCode = {
  source,
  sections: [{ id: 'shed', title: 'Keys to the shed', body: () => <p>Ivo has one. The other hangs by the gate.</p> }],
  things: {
    ...shed?.things,
    'app:rota': {
      glyph: 'calendar',
      opened: (thing, hands) => (
        <p>
          {thing.says}. What grows is in{' '}
          <button type="button" class="mg-button link" onClick={() => hands.open({ kind: 'thing', id: 'beds' })}>
            What grows where
          </button>
        </p>
      ),
    },
  },
};

const signed = (out: boolean) => {
  closed = out ? { says: 'Nobody is signed in here.', press: { label: 'Sign in', run: () => signed(false) }, nobody: true } : null;
  tell();
};
// `?out` begins with nobody signed in, as an app mostly does.
if (asked.has('out')) signed(true);

// `?nosky` leaves the empty space behind it out.
const handle = mountTemplate(messaging, document.getElementById('root')!, { code, options: { label: '', now: at, ...(asked.has('nosky') ? { backdrop: 'none' as const } : {}) }, keep: false });
(window as unknown as Record<string, unknown>).moonglassDemo = { app: handle.app, signOut: () => signed(true), anew, own: (says: string) => ((ownLines = [...ownLines, { id: 'card', at: NOW + 60 * MINUTE, says, made: [rota()] }]), tell()), comments: { hold: () => (holding = true), answer: (why?: string) => ((holding = false), held.splice(0).forEach((one) => one(why))) }, shed: shed?.check, waits: (count: number | null) => ((waits = count), tell()), quiet: (what: string) => ((quiet = what), tell()), about: (words: string) => ((about = words), tell()) };
