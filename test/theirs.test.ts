// The rule of a box that says which thing it shows (moonglass-384), beside moonglass-382's in textchange.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as core from '../src/core/textchange.ts';
import type { Sending, Sent } from '../src/core/textchange.ts';

// A box as the inspector keeps one that is told which thing it shows, on these functions alone.
function box() {
  let list: Sending = null;
  let theirs: core.Theirs = null;
  let holds = 'A';
  let words = 'A';
  const says = (value: string) => value === words;
  return {
    get words() { return words; },
    get holds() { return holds; },
    get theirs() { return theirs?.value ?? null; },
    goesBy: () => core.goesBy(list, holds),
    type(typed: string) { words = typed; },
    /** Enter, or leaving. */
    send(): Sent | null {
      theirs = null;
      if (words === core.goesBy(list, holds)) return null;
      const [listed, one] = core.sending(list, holds, words);
      list = listed;
      return one;
    },
    esc() {
      words = theirs ? holds : core.goesBy(list, holds);
      theirs = null;
    },
    answer(one: Sent, refused: boolean) {
      const rest = core.rested(core.answeredSent(list, one, refused, holds), holds, says, false);
      list = rest.list;
      if (rest.write) words = holds;
    },
    news(value: string) {
      if (value === holds) return;
      const before = holds;
      holds = value;
      const heard = core.heardOver(list, theirs, before, value, says, false);
      list = heard.list;
      theirs = heard.theirs;
      if (heard.write) words = value;
    },
  };
}

test('Somebody else’s value leaves typed letters and is told; with nothing typed it is written in', () => {
  const it = box();
  it.news('X');
  assert.deepEqual([it.words, it.theirs], ['X', null]);
  it.type('mine');
  it.news('Y');
  assert.deepEqual([it.words, it.theirs], ['mine', 'Y']);
  it.news('Z');
  assert.equal(it.theirs, 'Z', 'the newest');
  it.news('X');
  assert.equal(it.theirs, null, 'put back');
  it.news('Y');
  it.news('mine');
  assert.equal(it.theirs, null, 'they wrote what is typed');
});

test('The words the app held before are sent over theirs, and Esc takes theirs', () => {
  const it = box();
  it.type('mine');
  it.news('X');
  it.type('A');
  assert.equal(it.send()?.value, 'A');
  const other = box();
  other.type('mine');
  other.news('X');
  other.esc();
  assert.deepEqual([other.words, other.theirs, other.send()], ['X', null, null]);
});

test('A change under way stays known when somebody else’s value comes: its own is never told as theirs', () => {
  const it = box();
  it.type('b');
  const one = it.send()!;
  it.news('X');
  assert.deepEqual([it.words, it.theirs, it.goesBy()], ['X', null, 'X'], 'nothing typed since b was sent');
  it.news('b');
  assert.deepEqual([it.words, it.theirs], ['b', null]);
  it.answer(one, false);
  assert.equal(it.goesBy(), 'b');
  const typing = box();
  typing.type('b');
  typing.send();
  typing.type('bc');
  typing.news('X');
  assert.equal(typing.theirs, 'X');
  typing.news('b');
  assert.deepEqual([typing.words, typing.theirs], ['bc', null]);
});

test('A line is cut short, and says an emptied value', () => {
  assert.equal(core.theirsSaid('plan'), 'Changed to “plan” meanwhile. Enter keeps yours, Esc takes theirs.');
  assert.equal(core.theirsSaid('', 'Ctrl+Enter'), 'Emptied meanwhile. Ctrl+Enter keeps yours, Esc takes theirs.');
  assert.match(core.theirsSaid('one\ntwo'), /“one…”/);
  assert.match(core.theirsSaid('x'.repeat(61)), new RegExp(`“${'x'.repeat(60)}…”`));
  assert.match(core.theirsSaid('x'.repeat(60)), new RegExp(`“${'x'.repeat(60)}”`));
});

// The server takes the changes and somebody else's writes in one order and tells its values in it, leaving out any but
// the last it has; a refused change it never tells, or tells and takes back.
test('In random orders of typing, sending, answers, refusals, news and somebody else’s: no letter lost, no line for one’s own, at rest what the app holds', () => {
  let seed = 384;
  const random = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
  for (let round = 0; round < 30000; round++) {
    const it = box();
    let server = 'A';
    let typed: string | null = null;
    let last: Sent | null = null;
    let refusedLast = false;
    const queue: Sent[] = [];
    const told: { value: string; of?: number }[] = [];
    const answers: { one: Sent; refused: boolean }[] = [];
    const log: string[] = [];
    const kept = () => {
      if (typed !== null) assert.equal(it.words, typed, `round ${round}: ${log.join(', ')}`);
    };
    const serve = () => {
      const one = queue.shift()!;
      const refused = random(4) === 0;
      if (!refused) told.push({ value: (server = one.value) });
      else if (random(2)) told.push({ value: one.value, of: one.id }, { value: server });
      answers.push({ one, refused });
      log.push(`serves ${one.value}${refused ? ' refused' : ''}`);
    };
    const ready = () => answers.filter((each) => !told.some((t) => t.of === each.one.id));
    const deliver = () => {
      if (told.length > 1 && !told[0]!.of && random(4) === 0) told.shift();
      const { value } = told.shift()!;
      log.push(`news ${value}`);
      it.news(value);
      kept();
      assert.ok(!it.theirs || /^[X-Z]/.test(it.theirs), `round ${round}: a line for one's own value: ${log.join(', ')}`);
    };
    const answer = () => {
      const all = ready();
      if (!all.length) return;
      const next = all[random(all.length)]!;
      answers.splice(answers.indexOf(next), 1);
      const was = it.words;
      log.push(`answer ${next.one.value}${next.refused ? ' refused' : ''}`);
      it.answer(next.one, next.refused);
      if (next.one === last) refusedLast = next.refused;
      kept();
      // Refused words are letters nobody has saved, unless the app still says them itself, about to take them back.
      if (next.refused && next.one === last && was === next.one.value && it.words === was && it.holds !== was) typed = was;
    };
    for (let step = 0; step < 14; step++) {
      const what = random(7);
      if (what === 0) {
        typed = `w${step}`;
        it.type(typed);
        log.push(`types ${typed}`);
      } else if (what === 1) {
        log.push('Enter');
        const one = it.send();
        typed = null;
        if (one) {
          queue.push(one);
          last = one;
        }
      } else if (what === 2 && random(3) === 0) {
        log.push('Esc');
        it.esc();
        typed = null;
      } else if (what === 3) {
        server = `${'XYZ'[random(3)]!}${random(3)}`;
        told.push({ value: server });
        log.push(`somebody writes ${server}`);
      } else if (what === 4 && queue.length) serve();
      else if (what === 5 && told.length) deliver();
      else if (what === 6) answer();
    }
    while (queue.length) serve();
    while (told.length || answers.length) {
      if (told.length && (random(2) || !ready().length)) deliver();
      else answer();
    }
    assert.equal(it.holds, server, `round ${round}`);
    // The words of a refused change stay with its reason, so such a box is not at rest.
    if (typed === null && !it.theirs && !(refusedLast && it.words === last?.value)) {
      assert.equal(it.words, it.holds, `round ${round} at rest: ${log.join(', ')}`);
      assert.equal(it.goesBy(), it.holds, `round ${round} Enter: ${log.join(', ')}`);
    }
  }
});
