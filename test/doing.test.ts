import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DoingStep } from '../src/core/doing.ts';
import { doingFor, doingForNext, doingNow, doingSaid } from '../src/core/doing.ts';

const steps = (...states: DoingStep['state'][]): DoingStep[] => states.map((state, i) => ({ id: String(i), text: `Step ${i + 1}`, state }));

test('the short line says what is being done and how far, then what is next, then that all is done', () => {
  assert.deepEqual(doingSaid(steps('done', 'doing', 'waiting', 'waiting')), { text: 'Step 2', count: '2 of 4' });
  assert.deepEqual(doingSaid(steps('done', 'waiting', 'waiting')), { text: 'Next: Step 2', count: '2 of 3' });
  assert.deepEqual(doingSaid(steps('done', 'done')), { text: 'All done', count: '2 of 2' });
  assert.equal(doingSaid([]), null);
});

test('the line being done is where it stands in the app’s order, the first of two, even with one done after it', () => {
  assert.equal(doingNow(steps('waiting', 'doing', 'doing'))?.nth, 2);
  assert.equal(doingNow(steps('done', 'waiting', 'doing', 'done'))?.nth, 3);
  assert.equal(doingNow([]), null);
});

test('how long it has stood is said in whole minutes, only after the time the app gives, and only of what is being done', () => {
  const step: DoingStep = { id: 'a', text: 'A', state: 'doing', since: 1_000 };
  const at = (ms: number, after: number | undefined = 30_000) => doingFor(step, 1_000 + ms, after);
  assert.equal(at(29_999), null);
  assert.equal(at(30_000), 'for less than a minute');
  assert.equal(at(125_000), 'for 2 min');
  assert.equal(at(65 * 60_000), 'for 1 h 05 min');
  assert.equal(doingFor(step, 500_000, undefined), null);
  assert.equal(doingFor({ ...step, state: 'done' }, 500_000, 0), null);
  assert.equal(doingFor({ ...step, since: null }, 500_000, 0), null);
});

test('what it says is looked at again only when it changes: at the time given, then each minute', () => {
  const step: DoingStep = { id: 'a', text: 'A', state: 'doing', since: 0 };
  assert.equal(doingForNext(step, 10_000, 30_000), 20_000);
  assert.equal(doingForNext(step, 70_000, 30_000), 50_000);
  assert.equal(doingForNext({ ...step, state: 'waiting' }, 70_000, 30_000), null);
});
