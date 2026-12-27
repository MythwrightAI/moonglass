import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withRoom } from '../src/core/code.ts';
import { answeredSent, changedPart, goesBy, heardValue, rested, selectionAfter, sending, type Sending, type Sent, type Step } from '../src/core/textchange.ts';

test('A caret follows the same text, stays before an insertion at it, and lands after a replacement covering it', () => {
  for (const [was, now, at, expected] of [
    ['abcd', 'xyabcd', 2, 4], ['abcd', 'bcd', 2, 1], ['abcd', 'abcXd', 2, 2],
    ['abcd', 'abXd', 2, 2], ['abcd', 'abXcd', 2, 2], ['abcd', 'aXYZd', 2, 4],
    ['abcd', 'ad', 2, 1], ['abcd', 'x', 2, 1], ['abcd', '', 3, 0], ['', 'abc', 0, 0],
    ['', '', 0, 0], ['abc', 'abc', 2, 2], ['a', 'ab', 1, 1],
  ] as const) {
    assert.deepEqual(selectionAfter(was, now, at, at, 'none'), { start: expected, end: expected, direction: 'none' }, was + ' → ' + now);
  }
});

test('Each end of a selection follows the change independently, keeping its direction', () => {
  for (const direction of ['forward', 'backward'] as const) {
    for (const [now, start, end] of [
      ['!abcdef', 3, 5], ['bcdef', 1, 3], ['abcdef!', 2, 4], ['abc!def', 2, 5],
      ['aXdef', 2, 3], ['abcXYZf', 2, 6], ['aXYZf', 4, 4], ['abef', 2, 2], ['', 0, 0],
    ] as const) assert.deepEqual(selectionAfter('abcdef', now, 2, 4, direction), { start, end, direction }, now);
  }
});

test('The shared head and tail never take half a letter, nor does a mapped endpoint', () => {
  assert.deepEqual(changedPart('a😀b', 'a😄b'), { from: 1, to: 3, text: '😄' });
  assert.deepEqual(changedPart('a😀b', 'a🨀b'), { from: 1, to: 3, text: '🨀' });
  assert.deepEqual(selectionAfter('a😀b', 'a😄b', 2, 2, 'forward'), { start: 3, end: 3, direction: 'forward' });
  assert.deepEqual(selectionAfter('a😀b', '!a😀b', 1, 3, 'backward'), { start: 2, end: 4, direction: 'backward' });
  assert.deepEqual(selectionAfter('a😀b', 'a😀b!', 2, 2, 'none'), { start: 1, end: 1, direction: 'none' });
});

test('A selection down in the empty lines stays in the same room below the code', () => {
  assert.deepEqual(selectionAfter(withRoom('ab', 5), withRoom('longer', 5), 4, 6, 'backward'), { start: 8, end: 10, direction: 'backward' });
});

const ask = (list: Sending, holds: string, value: string) => sending(list, holds, value);
const hear = (list: Sending, value: string) => heardValue(list, value);
const answered = (list: Sending, one: Sent, refused: boolean, holds: string) => answeredSent(list, one, refused, holds).list;

test('A value the box sent, or the one from before, is its own news; any other is somebody else’s and empties the list', () => {
  const [b] = ask(null, 'A', 'B');
  const [c] = ask(b, 'A', 'C');
  for (const value of ['A', 'B', 'C']) assert.equal(hear(c, value).own, true, value);
  assert.deepEqual(hear(c, 'X'), { own: false, list: null, last: null });
  assert.deepEqual(hear(null, 'A'), { own: false, list: null, last: null });
});

test('A box goes by what was sent last and not refused, or by what the app says where nothing is on the list', () => {
  assert.equal(goesBy(null, 'A'), 'A');
  const [b] = ask(null, 'A', 'B');
  assert.equal(goesBy(b, 'A'), 'B');
  const [a, second] = ask(b, 'A', 'A');
  assert.equal(goesBy(a, 'A'), 'A');
  assert.equal(goesBy(answered(a, second, true, 'A'), 'A'), 'B');
});

test('Once every change is answered and the newest has come, a box goes by what the app holds', () => {
  const [one, b] = ask(null, 'A', 'B');
  const [two, c] = ask(one, 'A', 'C');
  const half = answered(hear(two, 'C').list, c, false, 'C');
  assert.equal(goesBy(half, 'A'), 'C', 'an answer is still out');
  assert.equal(goesBy(answered(half, b, false, 'C'), 'A'), 'A');
  // The newest has come, too, where the app holds it as it is answered.
  const [only, same] = ask(ask(null, 'A', 'B')[0], 'A', 'A');
  assert.equal(goesBy(answered(only, same, false, 'A'), 'X'), 'A', 'the older one is unanswered');
});

test('A change answered and seen is off the list, in either order, so an undo to the value before shows', () => {
  const [list, b] = ask(null, 'A', 'B');
  assert.equal(answered(hear(list, 'B').list, b, false, 'B'), null);
  assert.equal(hear(answered(list, b, false, 'A'), 'B').list, null);
});

test('A newer change done waits for the older one, whose late news is still the box’s own', () => {
  const [one, b] = ask(null, 'A', 'B');
  const [two, c] = ask(one, 'A', 'C');
  let list = answered(two, b, false, 'A');
  list = answered(hear(list, 'C').list, c, false, 'C');
  const late = hear(list, 'B');
  assert.deepEqual([late.own, late.list], [true, null]);
});

test('Once an older change is off the list, its value is the one from before the newer', () => {
  const [one, b] = ask(null, 'A', 'B');
  const [two] = ask(one, 'A', 'C');
  const list = hear(answered(hear(two, 'B').list, b, false, 'B'), 'C').list;
  assert.equal(hear(list, 'B').own, true);
  assert.equal(hear(list, 'A').own, false);
});

test('A refused change is off at once if its value never came, and once the value has gone back if it did', () => {
  const [list, b] = ask(null, 'A', 'B');
  assert.equal(answered(list, b, true, 'A'), null);
  const come = hear(list, 'B').list;
  const refused = answered(come, b, true, 'B');
  assert.equal(goesBy(refused, 'B'), 'A');
  const gone = hear(refused, 'A');
  assert.deepEqual([gone.own, gone.list], [true, null]);
  assert.equal(answered(hear(come, 'A').list, b, true, 'A'), null);
});

test('An answer for a change no longer on the list changes nothing', () => {
  const [, b] = ask(null, 'A', 'B');
  assert.deepEqual(answeredSent(null, b, false, 'A'), { list: null, last: null });
  const [other] = ask(null, 'X', 'Y');
  assert.equal(answered(other, b, true, 'X'), other);
});

test('A box at rest writes in what the app holds once all is in; letters and refused words stay, and a choice waits for no answer', () => {
  const [list, b] = ask(null, 'A', 'B');
  const back = hear(hear(list, 'B').list, 'A');
  const says = (words: string) => (value: string) => value === words;
  assert.equal(rested(back, 'A', says('B'), false).write, false, 'an answer is still out');
  assert.deepEqual(rested(back, 'A', says('B'), true), { list: null, write: true });
  const done = answeredSent(back.list, b, false, 'A');
  assert.deepEqual(rested(done, 'A', says('B'), false), { list: null, write: true });
  assert.equal(rested(done, 'A', says('Bx'), false).write, false);
  const refused = answeredSent(list, b, true, 'A');
  assert.equal(rested(refused, 'A', says('B'), false).write, false);
  assert.equal(rested(refused, 'A', says('B'), true).write, true);
});

// A box as the inspector keeps one, on these functions alone.
function box(choice: boolean) {
  let list: Sending = null;
  let holds = 'A';
  let words = 'A';
  const settle = (step: Step) => {
    const now = rested(step, holds, (value) => value === words, choice);
    list = now.list;
    if (now.write) words = holds;
  };
  return {
    get words() { return words; },
    get holds() { return holds; },
    goesBy: () => goesBy(list, holds),
    type(typed: string) { words = typed; },
    send(value: string): Sent | null {
      words = value;
      if (value === goesBy(list, holds)) return null;
      const [listed, one] = sending(list, holds, value);
      list = listed;
      return one;
    },
    answer(one: Sent, refused: boolean) { settle(answeredSent(list, one, refused, holds)); },
    news(value: string) {
      if (value === holds) return;
      holds = value;
      const step = heardValue(list, value);
      list = step.list;
      if (step.own) settle(step);
      else words = value;
    },
  };
}

// The app tells its values in the order of the changes and may leave out any but the one it ends on; a refused change it
// never tells, or tells and then takes back. Answers come in any order among them.
test('In random orders of sends, answers and news, nothing typed is lost, and once all is in a box at rest says what the app holds', () => {
  let seed = 382;
  const random = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
  for (let round = 0; round < 20000; round++) {
    const choice = round % 4 === 0;
    const it = box(choice);
    const sends: [Sent, boolean][] = [];
    for (let n = 1 + random(4); n; n--) {
      const one = it.send('ABCD'[random(4)]!);
      if (one) sends.push([one, random(4) === 0]);
    }
    const answers = [...sends];
    // Each value told, and the refused change it is of: its refusal is not answered before the app has told it.
    const told: { value: string; of?: Sent }[] = [];
    const lastTaken = sends.findLastIndex(([, refused]) => !refused);
    let kept = 'A';
    sends.forEach(([one, refused], at) => {
      if (refused) {
        if (random(2)) told.push({ value: one.value, of: one }, { value: kept });
      } else {
        kept = one.value;
        if (at === lastTaken || random(3)) told.push({ value: one.value });
      }
    });
    const typed = !choice && random(2) === 1;
    if (typed) it.type('letters');
    const all = `round ${round}${choice ? ', a choice' : ''}: ${sends.map(([one, refused]) => one.value + (refused ? ' refused' : '')).join(', ')}; told ${told.map((each) => each.value).join('')}`;
    while (told.length || answers.length) {
      const ready = answers.filter(([one]) => !told.some((each) => each.of === one));
      if (told.length && (!ready.length || random(2))) it.news(told.shift()!.value);
      else {
        const next = ready[random(ready.length)]!;
        answers.splice(answers.indexOf(next), 1);
        it.answer(...next);
      }
      if (typed) assert.equal(it.words, 'letters', all);
    }
    // The words of a refused change stay with its reason, so such a box is not at rest.
    if (typed || (!choice && sends.at(-1)?.[1])) continue;
    assert.equal(it.words, it.holds, all);
    it.news('ABCD'[random(4)]!);
    assert.equal(it.words, it.holds, `${all}; then an undo`);
    assert.equal(it.goesBy(), it.holds, `${all}; Enter`);
  }
});
