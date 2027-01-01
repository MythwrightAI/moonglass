// The messaging template's rules (moonglass-430, decision 0232).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MessagingPlace } from '../src/core/messaging.ts';
import type { MessagingBoard, MessagingRoom, MessagingWhere } from '../src/core/messagingsource.ts';
import { addressOfMessaging, atWorkSaid, hereSaid, hintOf, messagingBack, messagingClose, messagingLines, messagingLink, messagingRound, messagingScreens, messagingSourceProblem, messagingStage, nextUnread, openedBefore, placeOfMessaging, pressesOf, tasksSaid, unreadSaid, waitsSaid } from '../src/core/messaging.ts';

const main = { id: 'builder', name: 'Builder' };
const rooms: MessagingRoom[] = [
  { id: 'orders', name: 'orders', kind: 'channel', members: ['me', 'clerk', 'packer'] },
  { id: 'pages', name: 'pages', kind: 'channel', unread: 2 },
  { id: 'dm-ana', name: 'Ana', kind: 'direct', person: 'ana', unread: 1 },
  { id: 'dm-clerk', name: 'Clerk', kind: 'direct', person: 'clerk', unread: 3 },
  { id: 'old', name: 'old', kind: 'channel', archived: true },
];
const boards: MessagingBoard[] = [{ id: 'work', name: 'The work', unread: null }];
const people = [
  { id: 'me', name: 'You' },
  { id: 'ana', name: 'Ana', here: 'away' as const },
  { id: 'clerk', name: 'Clerk', kind: 'agent' as const },
  { id: 'packer', name: 'Packer', kind: 'agent' as const, here: 'working' as const },
];
const home: MessagingWhere = { at: 'home' };
const orders: MessagingWhere = { at: 'room', room: 'orders' };
const plan = { kind: 'thing' as const, id: 'plan' };

test('a place is written as an address and read back the same, whatever is in its names', () => {
  const places: MessagingPlace[] = [
    home,
    { at: 'list' },
    { ...home, opened: plan },
    { ...home, opened: { kind: 'work', id: 'now' } },
    { ...home, mark: 'm 4' },
    { at: 'room', room: 'a/b c', opened: { kind: 'thread', id: 'm 1' }, mark: 'm9' },
    { at: 'board', board: 'work', mark: 'w2' },
    { at: 'board', board: 'work', opened: { kind: 'person', id: 'ana' } },
    { at: 'settings' },
    { at: 'settings', section: 'people' },
  ];
  for (const place of places) assert.deepEqual(placeOfMessaging(addressOfMessaging(place)), place);
  assert.equal(addressOfMessaging(home), '/', 'home is where every start begins');
  assert.deepEqual(placeOfMessaging('/nowhere/at/all'), home, 'an address nothing is at is home');
});

test('the first screen comes only where home is known to hold nothing, and never while it is read', () => {
  assert.equal(messagingStage('reading', home), 'reading');
  assert.equal(messagingStage('empty', home), 'first');
  assert.equal(messagingStage('lines', home), 'app');
  assert.equal(messagingStage('failed', home), 'app', 'what could not be read says why in its place');
  assert.equal(messagingStage('reading', orders), 'app', 'an address that names something else opens that');
  assert.equal(messagingStage('lines', orders, true), 'first', 'with nobody signed in there is nothing else');
});

test('the line under the first screen’s box takes one press, or several in their order, and an empty list is none', () => {
  const one = { label: 'Ask somebody else', run: () => {} };
  const two = { label: 'See why', run: () => {} };
  assert.deepEqual(pressesOf({}), []);
  assert.deepEqual(pressesOf({ press: [] }), []);
  assert.deepEqual(pressesOf({ press: one }), [one]);
  assert.deepEqual(pressesOf({ press: [one] }), [one]);
  assert.deepEqual(pressesOf({ press: [two, one] }), [two, one]);
});

test('where there is room the list, the middle and what is opened stand side by side, and the list gives way first', () => {
  const sight = (width: number, place: MessagingPlace) => {
    const { fits, ...one } = messagingScreens(width, place);
    return [fits, ...Object.entries(one).filter(([, on]) => on).map(([name]) => name)].join(' ');
  };
  const opened = { ...home, opened: plan };
  assert.equal(sight(1280, home), 'three list middle');
  assert.equal(sight(1280, opened), 'three list middle opened');
  assert.equal(sight(1280, { at: 'list' }), 'three list middle');
  assert.equal(sight(800, home), 'two list middle');
  assert.equal(sight(800, opened), 'two middle opened');
  assert.equal(sight(400, home), 'one middle', 'a phone opens at home');
  assert.equal(sight(400, { at: 'list' }), 'one list');
  assert.equal(sight(400, opened), 'one opened');
  assert.equal(sight(400, { at: 'settings' }), 'one settings');
  assert.deepEqual(messagingScreens(1280, home, 'first'), { fits: 'three', list: false, middle: true, opened: false, settings: false });
});

test('Esc closes everything opened to its conversation, a step back where that was the step before', () => {
  assert.equal(messagingClose(['/', '/thing/plan'], 1), 'step');
  assert.equal(messagingClose(['/#m4', '/thing/plan'], 1), 'step');
  assert.deepEqual(messagingClose(['/', '/thing/plan', '/person/ana'], 2), home);
  assert.deepEqual(messagingClose(['/in/orders/thread/m1'], 0), orders, 'opened by its address');
  assert.equal(messagingClose(['/', '/in/orders'], 1), null, 'a conversation is not closed');
  assert.equal(messagingClose(['/in/orders', '/settings'], 1), 'step');
  assert.deepEqual(messagingClose(['/in/orders', '/settings', '/settings/people'], 2), orders);
  assert.deepEqual(messagingClose(['/settings'], 0), home);
});

test('‹ goes one step back among what is opened, then to its conversation, then to the list', () => {
  const steps = ['/', '/thing/plan', '/person/ana'];
  assert.equal(messagingBack(steps, 2), 'step');
  assert.equal(openedBefore(steps, 2), true);
  assert.equal(messagingBack(steps, 1), 'step');
  assert.equal(openedBefore(steps, 1), false);
  assert.deepEqual(messagingBack(steps, 0), { at: 'list' });
  assert.equal(messagingBack(['/list', '/in/orders'], 1), 'step');
  assert.deepEqual(messagingBack(['/', '/settings/people'], 1), { at: 'settings' });
  assert.equal(openedBefore(['/in/orders/thing/plan', '/thing/plan'], 1), false, 'what was open elsewhere is not behind it');
});

test('a link in words goes to a message where it was said, and something named alone opens beside what is read', () => {
  assert.deepEqual(messagingLink('#/in/orders#o2', home), { ...orders, mark: 'o2' });
  assert.deepEqual(messagingLink('#/thing/plan', orders), { ...orders, opened: plan });
  assert.equal(messagingLink('https://example.com', home), null);
});

test('home stands first and apart, then channels and boards in one group, then what else there is', () => {
  const lines = messagingLines({ main, rooms, boards, people, waiting: [] });
  assert.deepEqual(
    lines.map((one) => [one.name, one.children?.map((child) => child.name)]),
    [
      ['Builder', undefined],
      ['Channels and boards', ['orders', 'pages', 'The work']],
      ['Direct messages', ['Ana', 'Clerk']],
      ['Archive', ['old']],
    ],
  );
  const few = messagingLines({ main, rooms: rooms.slice(0, 2), boards: [], people, waiting: [] });
  assert.deepEqual(few.map((one) => one.name), ['Builder', 'Channels'], 'no heading for what is not there');
  const round = messagingRound({ rooms, boards }).map((one) => (one.at === 'room' ? one.room : one.at === 'board' ? one.board : one.at));
  assert.deepEqual(round, ['home', 'orders', 'pages', 'work', 'dm-ana', 'dm-clerk', 'old']);
});

test('a channel’s count is quiet, a person’s message is marked, and what waits is said on home', () => {
  const waiting = [{ id: 'sold', says: 'Which?', message: 'm4' }];
  const [first, record, direct] = messagingLines({ main: { ...main, unread: 4 }, rooms, boards, people, waiting });
  assert.deepEqual([first!.note, first!.count], ['1 thing waits on you', undefined]);
  assert.deepEqual(record!.children!.map((one) => [one.strong, one.count, one.note]), [
    [false, undefined, ''],
    [false, 2, '2 unread'],
    [false, '?', 'board, how many are unread is not known'],
  ]);
  assert.deepEqual(direct!.children!.map((one) => [one.strong, one.count, one.note]), [
    [true, 1, 'away, 1 unread'],
    [false, 3, 'not known whether here, 3 unread'],
  ]);
  assert.equal(messagingLines({ main: { ...main, unread: 140 }, rooms: [], boards: [], people, waiting: [] })[0]!.count, '99+');
});

test('where it is not known what waits, home says that alone, and never that nothing waits', () => {
  const homeOf = (unread: number | null | undefined, waiting: [] | null) => messagingLines({ main: { ...main, unread }, rooms: [], boards: [], people, waiting })[0]!;
  for (const unread of [undefined, 0, 3, null]) assert.deepEqual([homeOf(unread, null).count, homeOf(unread, null).note], ['?', 'how many wait on you is not known'], `with ${unread} unread`);
  assert.deepEqual([homeOf(3, []).count, homeOf(3, []).note], [3, '3 unread'], 'none waiting is as before');
  assert.equal(waitsSaid(null), 'how many wait on you is not known');
  assert.deepEqual([waitsSaid(0), waitsSaid(1), waitsSaid(2)], ['', '1 thing waits on you', '2 things wait on you']);
});

test('the next with something unread does not go by what is not known to wait', () => {
  const listed = { main: { ...main, unread: 0 }, rooms, boards, waiting: null };
  assert.deepEqual(nextUnread(listed, { at: 'room', room: 'dm-clerk' }), { at: 'room', room: 'pages' });
  assert.equal(nextUnread({ ...listed, rooms: [] }, { at: 'board', board: 'work' }), null);
});

test('not known is told apart from none', () => {
  assert.deepEqual((['here', 'working', 'away', 'off', undefined] as const).map(hereSaid), ['here', 'working', 'away', 'not here', 'not known whether here']);
  assert.deepEqual([0, 2, null, undefined].map(unreadSaid), ['', '2 unread', 'how many are unread is not known', '']);
});

test('the next with something unread is found going down from here and round again', () => {
  const listed = { main: { ...main, unread: 0 }, rooms, boards };
  assert.deepEqual(nextUnread(listed, home), { at: 'room', room: 'pages' });
  assert.deepEqual(nextUnread(listed, { at: 'room', room: 'dm-clerk' }), { at: 'room', room: 'pages' });
  assert.equal(nextUnread({ ...listed, rooms: [rooms[1]!] }, { at: 'room', room: 'pages' }), null, 'not the one being read');
});

test('the others at work are counted, and the main agent is not one of them', () => {
  const steps = [{ id: '1', text: 'Reading', state: 'doing' as const }];
  assert.equal(atWorkSaid([{ agent: 'builder', steps }], 'builder'), null);
  assert.equal(atWorkSaid([{ agent: 'builder', steps }, { agent: 'clerk', steps }, { agent: 'packer', steps }, { agent: 'ana', steps: [] }], 'builder'), '2 at work');
});

test('a box says whom one writes to there', () => {
  const said = (where: MessagingWhere, more: MessagingRoom[] = []) => hintOf(where, { main, rooms: [...rooms, ...more], people, me: 'me' });
  assert.equal(said(home), 'Write to Builder');
  assert.equal(said(orders), 'Write to Clerk and Packer in #orders');
  assert.equal(said({ at: 'room', room: 'pages' }), 'Write in #pages');
  assert.equal(said({ at: 'room', room: 'dm-ana' }), 'Write to Ana');
  assert.equal(said({ at: 'room', room: 'all' }, [{ id: 'all', name: 'all', kind: 'channel', members: ['me', 'ana', 'clerk', 'packer'] }]), 'Write to the 3 in #all');
});

test('a list of tasks says how many there are and how many are done', () => {
  const columns = [{ id: 'todo', name: 'To do' }, { id: 'done', name: 'Done', done: true }];
  const task = (id: string, column: string) => ({ id, title: id, column });
  assert.equal(tasksSaid({ columns, tasks: [task('a', 'todo'), task('b', 'done')] }), '2 tasks, 1 done');
  assert.equal(tasksSaid({ columns, tasks: [task('a', 'todo')] }), '1 task');
  assert.equal(tasksSaid({ columns, tasks: [] }), 'No tasks yet');
});

test('a source without a main agent is told so in a sentence', () => {
  const no = () => null;
  const names = ['space', 'me', 'home', 'people', 'rooms', 'waiting', 'work', 'messages', 'thread', 'send', 'made', 'thing', 'listen'];
  const given = Object.fromEntries(names.map((one) => [one, no]));
  assert.match(messagingSourceProblem(given)!, /has no main:/);
  assert.match(messagingSourceProblem({ ...given, main: no })!, /names no main agent/);
  assert.equal(messagingSourceProblem({ ...given, main: () => main }), null);
});
