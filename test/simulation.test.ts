import { test } from 'node:test';
import assert from 'node:assert/strict';
import { begin, drawn, paramRead, paramRefusal, paramsOf, replays, seekRun, stepped, stepsOf } from '../src/core/simulation.ts';
import { queueModel } from '../src/core/simqueue.ts';

const { params } = paramsOf(queueModel.meta);

test('the same seed replays a run exactly, and another seed runs otherwise', () => {
  assert.ok(replays(queueModel, params, 7, 300));
  const one = stepped(queueModel, begin(queueModel, params, 7), 300).history;
  const other = stepped(queueModel, begin(queueModel, params, 8), 300).history;
  assert.notDeepEqual(one, other);
});

test('a run keeps the measures of every step from its start', () => {
  const run = stepped(queueModel, begin(queueModel, params, 1), 40);
  assert.equal(stepsOf(run), 40);
  assert.equal(run.history.length, 41);
  assert.equal(run.history[0]!.step, 0);
  assert.equal(run.history[40]!.step, 40);
  assert.ok(run.history.every((one) => one.Waiting! >= 0 && one.Busy! <= 2));
});

test('seeking back replays from the start to the same state, and seeking on steps on', () => {
  const run = stepped(queueModel, begin(queueModel, params, 3), 120);
  const back = seekRun(queueModel, run, 50);
  assert.equal(stepsOf(back), 50);
  assert.deepEqual(back.history, run.history.slice(0, 51));
  const on = seekRun(queueModel, back, 120);
  assert.deepEqual(on.state, run.state);
  assert.equal(seekRun(queueModel, run, 120), run);
});

test('a step changes nothing of the state it is given', () => {
  const run = begin(queueModel, params, 5);
  const before = JSON.stringify(run.state);
  queueModel.step(run.state);
  assert.equal(JSON.stringify(run.state), before);
});

test('a parameter refuses a value that does not fit, in a sentence', () => {
  const [arrivals, service] = queueModel.meta.params;
  assert.equal(paramRefusal(arrivals!, 0.3), null);
  assert.equal(paramRefusal(arrivals!, 2), 'Arrivals is from 0 to 1.');
  assert.equal(paramRefusal(service!, 2.5), 'Service moves by 1.');
  assert.equal(paramRefusal(service!, Number.NaN), 'Service is a number.');
  assert.equal(paramRefusal({ name: 'Mode', kind: 'choice', default: 'a', options: ['a', 'b'] }, 'c'), 'Mode is one of a, b.');
  assert.equal(paramRefusal({ name: 'Rush', kind: 'flag', default: false }, 'yes'), 'Rush is on or off.');
  assert.equal(paramRead(service!, ' 6 '), 6);
  assert.equal(paramRead({ name: 'Rush', kind: 'flag', default: false }, 'On'), true);
});

test('the parameters given are kept where they fit, and the rest said', () => {
  const read = paramsOf(queueModel.meta, { Bays: 3, Service: 99, Colour: 'red' });
  assert.deepEqual(read.params, { Arrivals: 0.45, Service: 4, Bays: 3 });
  assert.deepEqual(read.problems, ['Service is from 1 to 20.', 'The model has no parameter called Colour.']);
});

test('a seeded number is in [0, 1) and the same seed draws the same', () => {
  const [a, next] = drawn(42);
  assert.ok(a >= 0 && a < 1);
  assert.deepEqual(drawn(42), [a, next]);
  assert.notEqual(drawn(next)[0], a);
});
