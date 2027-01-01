// A list of messages' rules (decision 0082): merged by id, carried on, days and the new line, laid out by heights.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HadMessages, Message } from '../src/core/messages.ts';
import { atFoot, carriesOn, daySaid, entriesOf, heldLine, keptAt, laidOut, lineAt, messagesInSight, mergeMessages, messageStep, newMessages, readMessages, messagesBelow, topsInSight, resizedTo, ownCame, stillAtFoot, linesCome, seenFromTop } from '../src/core/messages.ts';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const said = (id: string, author: string, when: number, extra: Partial<Message> = {}): Message => ({ id, author, name: author, at: when, text: id, ...extra });

test('messages merge by id as they come, one come replacing one had, in the order they were said', () => {
  const had = [said('b', 'ana', at(13, 10)), said('c', 'ben', at(13, 11))];
  const came = [said('a', 'ana', at(13, 9)), { ...said('c', 'ben', at(13, 11)), text: 'edited' }, said('d', 'ana', at(13, 12))];
  const merged = mergeMessages(had, came);
  assert.deepEqual(
    merged.map((one) => one.id),
    ['a', 'b', 'c', 'd'],
  );
  assert.equal(merged[2]!.text, 'edited');
  // Two said at the same moment keep an order of their own.
  assert.deepEqual(
    mergeMessages([], [said('y', 'a', 5), said('x', 'a', 5)]).map((one) => one.id),
    ['x', 'y'],
  );
});

test('a list holds to the first line in sight that is one of the app’s own, never to one that names a day or says it is loading', () => {
  // Loading, a day, a message, the next day, a message.
  const laid = laidOut([30, 34, 60, 34, 60]);
  const own = (at: number) => at === 2 || at === 4;
  assert.equal(heldLine(laid, 0, own), 2);
  assert.equal(heldLine(laid, 30, own), 2);
  assert.equal(heldLine(laid, 64, own), 2);
  assert.equal(heldLine(laid, 70, own), 4);
  // Where none of the app's own stands under it, the line that is found.
  assert.equal(heldLine(laid, 0, () => false), 0);
  assert.equal(heldLine(laid, 200, own), 4);
  assert.equal(heldLine(laidOut([60, 34]), 10, (at) => at === 0), 1);
});

test('a list held to a message keeps its top where it was, though the list’s top is over it', () => {
  const laid = laidOut([30, 34, 60]);
  assert.equal(keptAt(['older', 'day', 'm'], laid, { key: 'm', offset: -64 }), 0);
  assert.equal(keptAt(['day', 'm'], laidOut([34, 60]), { key: 'm', offset: -34 }), 0);
});

test('a message carries on from the one before by the same author within five minutes on the same day', () => {
  assert.equal(carriesOn(said('a', 'ana', at(13, 10)), said('b', 'ana', at(13, 10, 4))), true);
  assert.equal(carriesOn(said('a', 'ana', at(13, 10)), said('b', 'ana', at(13, 10, 5))), false);
  assert.equal(carriesOn(said('a', 'ana', at(13, 10)), said('b', 'ben', at(13, 10, 1))), false);
  assert.equal(carriesOn(said('a', 'ana', at(12, 23, 58)), said('b', 'ana', at(13, 0, 1))), false);
  assert.equal(carriesOn(undefined, said('b', 'ana', at(13, 10))), false);
  assert.equal(carriesOn(said('a', 'ana', at(13, 10), { refused: 'No.' }), said('b', 'ana', at(13, 10, 1))), false);
});

test('a line of the app’s own stands at its place in time, begins a day as a message does, and is never carried on over or unread', () => {
  const messages = [said('a', 'ana', at(12, 9)), said('b', 'ana', at(12, 9, 2)), said('c', 'ben', at(13, 9))];
  const own = [{ id: 'late', at: at(13, 10) }, { id: 'between', at: at(12, 9, 1) }, { id: 'morning', at: at(13, 8) }];
  const entries = entriesOf(messages, { now: at(13, 12), lastRead: at(12, 10), me: null, own });
  assert.deepEqual(entries.map((one) => one.key), ['day:2026-12-12', 'a', 'own:between', 'b', 'day:2026-12-13', 'own:morning', 'new', 'c', 'own:late']);
  assert.deepEqual(entries.flatMap((one) => (one.kind === 'message' ? [one.carried] : [])), [false, false, false]);
  assert.deepEqual(entriesOf([], { now: at(13, 12), today: 'between', own: own.slice(0, 1) }).map((one) => one.key), ['own:late'], 'alone, and today not said over it');
  assert.equal(entriesOf(messages, { now: at(13, 12) }).filter((one) => one.kind === 'message' && one.carried).length, 1, 'without one, as before');
});

test('a day is said as today, yesterday, or its weekday and date, with its year where it is not this one', () => {
  const now = at(13, 15);
  assert.equal(daySaid(at(13, 9), now), 'Today');
  assert.equal(daySaid(at(12, 9), now), 'Yesterday');
  assert.equal(daySaid(at(9, 9), now), 'Wednesday 9 December');
  assert.equal(daySaid(new Date(2025, 0, 2).getTime(), now), 'Thursday 2 January 2025');
});

test('the list has a line for each day, and one before the first message since it was last read by someone else', () => {
  const messages = [said('a', 'ana', at(12, 9)), said('b', 'ana', at(12, 9, 1)), said('c', 'ana', at(13, 9)), said('d', 'me', at(13, 9, 1)), said('e', 'ben', at(13, 9, 2)), said('f', 'ben', at(13, 9, 3))];
  const lines = entriesOf(messages, { now: at(13, 15), lastRead: at(13, 9), me: 'me' });
  assert.deepEqual(
    lines.map((one) => (one.kind === 'message' ? `${one.key}${one.carried ? '+' : ''}` : one.kind === 'day' ? one.said : 'new')),
    ['Yesterday', 'a', 'b+', 'Today', 'c', 'd', 'new', 'e', 'f+'],
  );
  // With nothing read yet said, there is no new line.
  assert.equal(entriesOf(messages, { now: at(13, 15) }).filter((one) => one.kind === 'new').length, 0);
});

test('asked for only between days, Today stands over no first message, and an earlier day still does', () => {
  const said2 = (messages: readonly Message[]) => entriesOf(messages, { now: at(13, 15), today: 'between' }).map((one) => (one.kind === 'day' ? one.said : one.key));
  assert.deepEqual(said2([said('a', 'ana', at(13, 9)), said('b', 'ben', at(13, 10))]), ['a', 'b']);
  assert.deepEqual(said2([said('a', 'ana', at(12, 9)), said('b', 'ben', at(13, 10))]), ['Yesterday', 'a', 'Today', 'b']);
  assert.deepEqual(entriesOf([said('a', 'ana', at(13, 9))], { now: at(13, 15) }).map((one) => one.kind), ['day', 'message'], 'as ever where it is not asked');
});

test('lines of their own heights are laid one under another, the one at a point found by halves', () => {
  const laid = laidOut([30, 50, 20, 100]);
  assert.deepEqual(laid.tops, [0, 30, 80, 100]);
  assert.equal(laid.height, 200);
  assert.equal(lineAt(laid, 0), 0);
  assert.equal(lineAt(laid, 79), 1);
  assert.equal(lineAt(laid, 80), 2);
  assert.equal(lineAt(laid, 5000), 3);
  assert.deepEqual(messagesInSight(laid, 35, 50, 0), { first: 1, last: 3 });
  assert.deepEqual(messagesInSight(laidOut([]), 0, 100), { first: 0, last: 0 });
  const many = laidOut(Array.from({ length: 10_000 }, () => 40));
  assert.deepEqual(messagesInSight(many, 40 * 5000, 400, 2), { first: 4998, last: 5013 });
});

test('what was read stays put as older lines come above it, and a list at its foot follows', () => {
  const before = laidOut([40, 40, 40]);
  const anchor = { key: 'b', offset: 10 };
  assert.equal(keptAt(['a', 'b', 'c'], before, anchor), 50);
  const after = laidOut([60, 60, 40, 40, 40]);
  assert.equal(keptAt(['x', 'y', 'a', 'b', 'c'], after, anchor), 170);
  assert.equal(keptAt(['x'], after, anchor), null);
  assert.equal(atFoot(560, 400, 980), true);
  assert.equal(atFoot(400, 400, 980), false);
});

test('a list is still at its foot though a line has grown that it has not yet gone along with', () => {
  // Laid out 980 px tall and scrolled to its foot, 580 in a box of 400; a picture 300 px tall has come in the last line.
  assert.equal(atFoot(580, 400, 1280), false, 'asked of what the browser has grown to, it would seem to be read above');
  assert.equal(stillAtFoot(580, 400, 980), true);
});

test('whoever scrolled up from a foot is not at it, and whoever went further down is', () => {
  assert.equal(stillAtFoot(556, 400, 980), true, 'within 24 px');
  assert.equal(stillAtFoot(555, 400, 980), false);
  assert.equal(stillAtFoot(0, 400, 980), false);
  assert.equal(stillAtFoot(880, 400, 980), true, 'into what has grown below');
  assert.equal(stillAtFoot(575, 400, 980, 4), false, 'as near as a log says');
});

test('the arrows go from message to message, Home and End to the ends, and with none chosen to the newest', () => {
  assert.equal(messageStep(5, 2, 'ArrowUp'), 1);
  assert.equal(messageStep(5, 0, 'ArrowUp'), null);
  assert.equal(messageStep(5, 4, 'ArrowDown'), null);
  assert.equal(messageStep(5, null, 'ArrowUp'), 4);
  assert.equal(messageStep(5, 3, 'Home'), 0);
  assert.equal(messageStep(5, 0, 'End'), 4);
  assert.equal(messageStep(0, null, 'End'), null);
  assert.equal(messageStep(5, 2, 'x'), null);
});

test('a list at its foot is at its foot again as its box comes to another height, and one read above stays where it is', () => {
  // 980 px of lines in a box of 400, at the foot; the box is 240 px, then 600.
  assert.equal(atFoot(580, 240, 980), false, 'asked of the box as it is now, a list that had not moved would seem to be read above');
  assert.equal(resizedTo({ height: 240, whole: 980 }, true, null), 740);
  assert.equal(resizedTo({ height: 600, whole: 980 }, true, null), 380);
  assert.equal(resizedTo({ height: 240, whole: 980 }, false, null), null, 'read above, the browser leaves it where it is');
  assert.equal(resizedTo({ height: 1200, whole: 980 }, true, null), 0, 'all of it in sight');
});

test('a list out of sight has no height: it keeps what it knew, and is where it was once seen again', () => {
  assert.equal(resizedTo({ height: 0, whole: 0 }, true, null), null);
  assert.equal(resizedTo({ height: 400, whole: 980 }, false, 130), 130, 'what was read above, put back');
});

test('named and recent messages count once in order, excluding mine and those still sending', () => {
  const all = [said('a', 'ana', 1), said('b', 'me', 2), said('c', 'ben', 3), said('d', 'ana', 4, { sending: true })];
  assert.deepEqual(newMessages(all, 1, 'me', ['c', 'a', 'b', 'a', 'd', 'missing']), ['a', 'c']);
  assert.deepEqual(newMessages(all, null, 'me', ['a']), ['a']);
});

test('a top needs two and a half continuous seconds in sight to count as read', () => {
  const since = new Map([['a', 10], ['b', 11]]);
  assert.deepEqual(readMessages(since, 2509), []);
  assert.deepEqual(readMessages(since, 2510), ['a']);
});

test('unread tops from eight pixels inside the foot count below even outside the drawn window', () => {
  assert.deepEqual(messagesBelow(new Map([['a', 91], ['b', 92], ['c', 8000]]), 100), ['b', 'c']);
});

test('a message top rounded one pixel above the window is visible but a top at its foot is not', () => {
  assert.deepEqual(topsInSight(new Map([['before', 9], ['rounded', 10], ['inside', 99], ['foot', 100]]), 11, 100), ['rounded', 'inside']);
});

// Whether a new message of the person's own has come (moonglass-406), asked of one list after another.
const cameOver = (lists: Message[][], me: string | null = 'me') => {
  let had: HadMessages | null = null;
  return lists.map((list) => {
    const answer = ownCame(had, list, me);
    had = answer.had;
    return answer.came;
  });
};
const old = [said('a', 'ana', at(13, 9)), said('b', 'me', at(13, 10))];
const sent = (id: string, extra: Partial<Message> = {}) => said(id, 'me', at(13, 11), extra);
const faint = (id: string, extra: Partial<Message> = {}) => sent(id, { sending: true, ...extra });

test('a message of one’s own has come where it is faint or said by me; somebody else’s is not one’s own', () => {
  assert.deepEqual(cameOver([old, [...old, faint('t')]]), [false, true]);
  assert.deepEqual(cameOver([old, [...old, sent('s')]]), [false, true]);
  assert.deepEqual(cameOver([old, [...old, said('s', 'ana', at(13, 11))]]), [false, false]);
  // With no `me` given, as a thread often has none, only the faint one is known.
  assert.deepEqual(cameOver([old, [...old, faint('t')]], null), [false, true]);
  assert.deepEqual(cameOver([old, [...old, sent('s')]], null), [false, false]);
});

test('none is new on the first messages, where nothing had is left, or among older ones come above', () => {
  assert.deepEqual(cameOver([[...old, faint('t')]]), [false]);
  assert.deepEqual(cameOver([old, [sent('x'), faint('y')]]), [false, false]);
  assert.deepEqual(cameOver([[], [faint('t')]]), [false, false]);
  assert.deepEqual(cameOver([old, [said('o', 'me', at(12, 9)), ...old]]), [false, false]);
});

test('one put before the last by a clock a little behind is new all the same', () => {
  assert.deepEqual(cameOver([old, [old[0]!, faint('t', { at: at(13, 9, 30) }), old[1]!]]), [false, true]);
});

test('the server’s message that comes for a faint one, in one change, in two or before the faint one goes, is that one', () => {
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, sent('s')]]), [false, true, false]);
  assert.deepEqual(cameOver([old, [...old, faint('t')], old, [...old, sent('s')]]), [false, true, false, false]);
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, faint('t'), sent('s')], [...old, sent('s')]]), [false, true, false, false]);
  // Also one the list opened with on its way.
  assert.deepEqual(cameOver([[...old, faint('t')], [...old, sent('s')]]), [false, false]);
  // Once it has come, the next one of one's own is new again.
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, sent('s')], [...old, sent('s'), sent('u')]]), [false, true, false, true]);
});

test('a faint one under a new id is always a new one; the same id sent again after a refusal is not', () => {
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, faint('u')]]), [false, true, true]);
  const refused = sent('t', { refused: 'No.' });
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, refused], [...old, faint('t')], [...old, sent('s')]]), [false, true, false, false, false]);
});

test('a faint one that was sent under its own id leaves the next of one’s own new', () => {
  assert.deepEqual(cameOver([old, [...old, faint('t')], [...old, sent('t')], [...old, sent('t'), sent('u')]]), [false, true, false, true]);
});

test('the new messages that are one’s own are named, the server’s under another id too, also with no me given', () => {
  for (const me of ['me', null]) {
    for (const lists of [
      [old, [...old, faint('t')], [...old, sent('s')]],
      [old, [...old, faint('t')], old, [...old, sent('s')]],
      [old, [...old, faint('t')], [...old, faint('t'), sent('s')]],
    ]) {
      let had: HadMessages | null = null;
      const mine = lists.map((list) => {
        const answer = ownCame(had, list, me);
        had = answer.had;
        return [...answer.own];
      });
      assert.deepEqual([mine[1], mine.at(-1)], [['t'], ['s']], `me: ${me}`);
    }
    const first = ownCame(null, old, me);
    assert.deepEqual([...ownCame(first.had, [...old, said('s', 'ana', at(13, 11))], me).own], []);
  }
});

const lined = (...ids: string[]) =>
  ids.map((id) => {
    if (id.startsWith('day')) return { kind: 'day' as const, key: id, said: id };
    if (id.startsWith('own:')) return { kind: 'own' as const, key: id, id: id.slice(4) };
    return { kind: 'message' as const, key: id, message: said(id, 'ana', 0), carried: false };
  });
const NOBODY = new Set<string>();

test('looked at are the messages and own lines not had before that stand under the first line that was in sight', () => {
  const had = new Set(['a', 'b', 'c']);
  assert.deepEqual(linesCome(had, ['b', 'c'], lined('old', 'a', 'own:far', 'b', 'own:near', 'c', 'day:1', 'd', 'own:e'), NOBODY), ['own:near', 'd', 'own:e']);
  // The first in sight gone (a faint one replaced): the next that is still there.
  assert.deepEqual(linesCome(had, ['gone', 'c'], lined('a', 'b', 'c', 'd'), NOBODY), ['d']);
  assert.deepEqual(linesCome(had, ['b', 'c'], lined('a', 'b', 'c', 'mine'), new Set(['mine'])), []);
});

test('nothing had is none, but all of them come into a list known to be empty', () => {
  assert.deepEqual(linesCome(null, [], lined('a', 'b'), NOBODY), []);
  assert.deepEqual(linesCome(new Set(), [], lined('day:1', 'a', 'own:b'), NOBODY), ['a', 'own:b']);
  assert.deepEqual(linesCome(new Set(['x']), ['x'], lined('a', 'b'), NOBODY), []);
});

test('the one seen from its top is the first taller than the room, of those measured', () => {
  const heights = new Map([['a', 40], ['b', 400], ['c', 401], ['d', 900]]);
  assert.equal(seenFromTop(['a', 'b', 'c', 'd'], (key) => heights.get(key), 400), 'c');
  assert.equal(seenFromTop(['a', 'b', 'unmeasured'], (key) => heights.get(key), 400), null);
});
