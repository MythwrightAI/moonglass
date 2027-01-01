import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answersTogether, TOGETHER_MS } from '../src/core/outlineanswers.ts';

/** Answers put in together, on a clock the test moves: what went in, each time with when. */
function held() {
  let now = 0;
  let next = 0;
  const timers = new Map<number, { at: number; work: () => void }>();
  const put: string[] = [];
  const answers = answersTogether<string>((came) => put.push(`${now}: ${[...came].map(([id, answer]) => `${id}=${answer}`).join(' ')}`), {
    later: (work, ms) => (timers.set((next += 1), { at: now + ms, work }), next),
    cancel: (id) => void timers.delete(id),
  });
  const pass = (ms: number) => {
    now += ms;
    for (const [id, timer] of [...timers]) {
      if (timer.at > now) continue;
      timers.delete(id);
      timer.work();
    }
  };
  return { answers, put, pass, timers };
}

test('an answer that is the only one awaited goes in at once, and no timer is left', () => {
  const { answers, put, timers } = held();
  answers.ask(['a']);
  answers.came('a', 'had');
  assert.deepEqual(put, ['0: a=had']);
  assert.equal(timers.size, 0);
});

test('many awaited go in together as the last of them comes, in the order they came', () => {
  const { answers, put, pass, timers } = held();
  answers.ask(['a', 'b', 'c']);
  answers.came('b', 'had');
  pass(10);
  answers.came('a', 'had');
  pass(10);
  assert.deepEqual(put, []);
  answers.came('c', 'had');
  assert.deepEqual(put, ['20: b=had a=had c=had']);
  assert.equal(timers.size, 0);
});

test('a slow one holds the others no longer than 50 ms after the first held, not begun anew by each', () => {
  const { answers, put, pass } = held();
  assert.equal(TOGETHER_MS, 50);
  answers.ask(['a', 'b', 'c', 'slow']);
  pass(100);
  answers.came('a', 'had');
  pass(30);
  answers.came('b', 'had');
  pass(19);
  answers.came('c', 'had');
  assert.deepEqual(put, []);
  pass(1);
  assert.deepEqual(put, ['150: a=had b=had c=had']);
  pass(2000);
  answers.came('slow', 'had');
  assert.deepEqual(put.slice(1), ['2150: slow=had']);
});

test('a refusal among them is held and goes in with the rest', () => {
  const { answers, put } = held();
  answers.ask(['a', 'b', 'c']);
  answers.came('a', 'had');
  answers.came('b', 'refused');
  answers.came('c', 'had');
  assert.deepEqual(put, ['0: a=had b=refused c=had']);
});

test('more asked for while some are held: those held wait for them, and no longer than they would have', () => {
  const { answers, put, pass } = held();
  answers.ask(['a', 'b']);
  answers.came('a', 'had');
  pass(40);
  answers.ask(['c']);
  answers.came('b', 'had');
  assert.deepEqual(put, [], 'c is awaited still');
  pass(10);
  assert.deepEqual(put, ['50: a=had b=had']);
  answers.came('c', 'had');
  assert.deepEqual(put.slice(1), ['50: c=had']);
});

test('answers after the timer went are held again, 50 ms from the first of them', () => {
  const { answers, put, pass } = held();
  answers.ask(['a', 'b', 'c', 'slow']);
  answers.came('a', 'had');
  pass(50);
  pass(25);
  answers.came('b', 'had');
  pass(25);
  answers.came('c', 'had');
  assert.equal(put.length, 1);
  pass(25);
  assert.deepEqual(put, ['50: a=had', '125: b=had c=had']);
});

test('cancelled, nothing that is held or still to come goes in, and no timer is left', () => {
  const { answers, put, pass, timers } = held();
  answers.ask(['a', 'b', 'c']);
  answers.came('a', 'had');
  answers.stop();
  assert.equal(timers.size, 0);
  answers.came('b', 'had');
  answers.came('c', 'had');
  pass(1000);
  assert.deepEqual(put, []);
  assert.equal(timers.size, 0);
});
