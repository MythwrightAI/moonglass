// The messaging template's data, its sample and what an app hands it (moonglass-430, decision 0232).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MessagingSource, MessagingWhere } from '../src/core/messagingsource.ts';
import { findTemplates, layoutOf, optionsOf, readLayout, startingDock, thumbnailSvg } from '../src/core/templates.ts';
import { messagingCodeOf } from '../src/templates/messaging/code.ts';
import { messagingInfo } from '../src/templates/messaging/info.ts';
import { type After, sampleMessaging } from '../src/templates/messaging/sample.ts';

const HOME: MessagingWhere = { at: 'home' };
const PAGES: MessagingWhere = { at: 'room', room: 'pages' };
const options = (given: object = {}) => optionsOf(messagingInfo, { now: '2026-12-30 10:00', ...given }).options;

/** Time in the test's own hand: what is said later is said as it is asked for. */
function hands() {
  const waiting: (() => void)[] = [];
  const after: After = (_, then) => void waiting.push(then);
  return { after, next: () => waiting.shift()?.(), all: () => { while (waiting.length) waiting.shift()!(); } };
}
const said = (source: MessagingSource) => source.home().messages();
const unreadOf = (source: MessagingSource, room: string) => source.rooms().find((one) => one.id === room)?.unread;
/** The sample with its first words said and everything answered. */
function begun(given: object = {}) {
  const time = hands();
  const source = sampleMessaging(options({ first: false, ...given }), time.after);
  time.all();
  return { source, time };
}

test('the template is one panel that stays, with no bar, no room round it and no tab drawn', () => {
  const dock = startingDock(messagingInfo, options());
  assert.deepEqual(dock.root.kind === 'group' && dock.root.tabs, ['messages']);
  assert.deepEqual(readLayout(layoutOf('messaging', dock), 'messaging', messagingInfo.panels).root, dock.root);
  assert.match(thumbnailSvg(messagingInfo), /<g data-view="messages"><rect x="0" y="0" width="240" height="150"/);
});

test('a messaging app is found by its own words', () => {
  assert.equal(findTemplates([messagingInfo], 'a messaging app with channels and agents')[0]?.id, 'messaging');
});

test('there is nothing until the first words, which begin home, the conversation with the main agent', () => {
  const time = hands();
  const source = sampleMessaging(options(), time.after);
  assert.deepEqual([said(source), source.rooms(), source.boards!(), source.work()], [[], [], [], []]);
  assert.equal(source.send({ where: HOME, text: 'A shop.', files: [] }), true);
  assert.deepEqual(said(source).map((one) => [one.text, one.sending]), [['A shop.', true]]);
  assert.deepEqual(source.rooms().map((one) => one.name), ['pages', 'pieces', 'asking']);
  time.next();
  assert.equal(said(source)[0]!.sending, false);
  assert.deepEqual(source.work().map((one) => one.agent), ['builder']);
});

test('the main agent says each thing it makes in home, a list of tasks is a board, and then the others are at work', () => {
  const { source } = begun();
  assert.deepEqual(said(source).flatMap((one) => source.made(one).map((thing) => thing.kind)), ['document', 'tasks', 'joined', 'question']);
  assert.deepEqual(source.boards!().map((one) => one.name), ['The work']);
  assert.deepEqual(source.work().map((one) => [one.agent, one.where]), [
    ['designer', PAGES],
    ['reviewer', PAGES],
    ['clerk', { at: 'room', room: 'pieces' }],
  ]);
});

test('a question waits at its message until it is answered, by one of its answers and once', () => {
  const { source, time } = begun();
  const [waits] = source.waiting();
  assert.equal(source.made(said(source).find((one) => one.id === waits!.message)!)[0]!.id, 'sold');
  assert.match(source.answer!('sold', 'neither') as string, /not one of its answers/);
  assert.equal(source.answer!('sold', 'stay'), true);
  assert.deepEqual(source.waiting(), []);
  assert.deepEqual([source.thing('sold')?.answered, source.thing('sold')?.by], ['stay', 'me']);
  assert.match(source.answer!('sold', 'go') as string, /answered already/);
  time.all();
  assert.match(said(source).at(-1)!.text, /Stay, marked as sold/);
});

test('what comes where nobody reads is unread, and reading it reads it', () => {
  const { source, time } = begun();
  assert.deepEqual([unreadOf(source, 'pages'), unreadOf(source, 'asking'), source.main().unread], [2, 0, 0]);
  source.read!(PAGES);
  assert.equal(unreadOf(source, 'pages'), 0);
  source.send({ where: HOME, text: 'And a blog.', files: [] });
  time.all();
  assert.equal(source.main().unread, 1);
  source.read!(HOME);
  assert.equal(source.main().unread, 0);
});

test('a reply is said in the thread and counted on its message, and a channel that is gone refuses in a sentence', () => {
  const { source, time } = begun();
  const root = source.messages('pages').messages()[1]!;
  source.send({ where: PAGES, thread: root.id, text: 'Yes.', files: [] });
  time.all();
  const thread = source.thread(PAGES, root.id);
  assert.equal(thread.messages().length, 3);
  assert.equal(source.messages('pages').messages()[1]!.replies, 2);
  assert.equal(thread, source.thread(PAGES, root.id));
  assert.equal(thread.messages(), thread.messages(), 'the same list until something changes');
  assert.match(source.send({ where: { at: 'room', room: 'gone' }, text: 'Hello', files: [] }) as string, /^That channel is not here any more/);
});

test('a search finds a message, a card and a document, each with the address it is at', async () => {
  const { source } = begun();
  const find = async (word: string) => (await source.find!({ words: [word], phrases: [], filters: [], problems: [] })).map((one) => [one.kind, one.to]);
  assert.deepEqual((await find('drawing')).at(0), ['message', '/in/pages#m2']);
  assert.ok((await find('lists')).some(([kind, to]) => kind === 'card' && to === '/board/work#w2'));
  assert.deepEqual((await find('pieces')).filter(([kind]) => kind === 'channel'), [['channel', '/in/pieces']]);
  assert.ok((await find('work')).some(([kind, to]) => kind === 'board' && to === '/board/work'));
  assert.ok((await find('clerk')).some(([kind, to]) => kind === 'person' && to === '/person/clerk'));
  assert.ok((await find('accounts')).some(([kind, to]) => kind === 'document' && to === '/thing/plan'));
});

test('a day is its first message or the next one after it, and what is put away is still read', () => {
  const { source } = begun();
  assert.equal(source.day!(PAGES, '2026-12-01'), source.messages('pages').messages()[0]!.id);
  assert.equal(source.day!(PAGES, '2027-01-01'), null);
  assert.equal(source.archive!(PAGES, true), true);
  assert.equal(source.rooms().find((one) => one.id === 'pages')?.archived, true);
  assert.equal(source.messages('pages').messages().length, 3);
});

test('a person of the options is written to directly, and one named twice or not at all is left out', () => {
  const { source } = begun({ people: [{ name: 'Zoë' }, { name: 'Zoë' }, { name: ' ' }], agents: [], channels: [] });
  assert.deepEqual(source.people().map((one) => one.id), ['me', 'builder', 'zoë']);
  assert.deepEqual(source.rooms().map((one) => [one.id, one.kind]), [['with-zoë', 'direct']]);
});

test('what an app hands in is checked: a source that lacks something leaves the page empty and says why, never the sample', () => {
  assert.deepEqual(messagingCodeOf(undefined).problems, []);
  const half = messagingCodeOf({ source: { space: () => ({ id: 'a', name: 'A' }) }, sections: [{ id: 'keys', title: 'Keys', body: () => null }, { id: 'bad' }] });
  assert.deepEqual(half.source!.closed!(), { says: half.problems[0], nobody: true });
  assert.deepEqual([half.source!.home().messages(), half.source!.rooms(), half.source!.space().name], [[], [], '']);
  assert.equal(half.problems.length, 2);
  assert.match(half.problems[0]!, /has no me, main, home, people, rooms/);
  assert.deepEqual(half.sections?.map((one) => one.id), ['keys']);
  const whole = sampleMessaging(options());
  assert.equal(messagingCodeOf({ source: whole }).source, whole);
  assert.match(messagingCodeOf({ source: { ...whole, main: () => null } }).problems[0]!, /names no main agent/);
  const out = { ...whole, main: () => ({ id: '', name: '' }), closed: () => ({ says: 'Nobody is signed in here.', nobody: true }) };
  assert.deepEqual([messagingCodeOf({ source: out }).source, messagingCodeOf({ source: out }).problems], [out, []], 'with nobody signed in yet it may name no agent');
});
