import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerOf, endedSaid, testsSaid, wentWrong } from '../src/core/coderun.ts';

test('how a run ended is said as Mythwright says it: its code, its time, its build, or that it did not build', () => {
  assert.equal(endedSaid({ exit: 0, ms: 412 }), 'Exit code 0 · 412 ms');
  assert.equal(endedSaid({ exit: 1, ms: 2345 }), 'Exit code 1 · 2.35 s');
  assert.equal(endedSaid({ exit: null, signal: 'SIGKILL', ms: 12_500 }), 'Ended by signal SIGKILL · 12.5 s');
  assert.equal(endedSaid({ exit: 0, ms: 80, builtMs: 1500 }), 'Exit code 0 · 80 ms, built in 1.5 s');
  assert.equal(endedSaid({ exit: null, ms: 900, stage: 'build' }), 'Did not build (900 ms)');
});

test('the hidden tests are said by how many passed of how many', () => {
  assert.equal(testsSaid({ passed: 1, total: 1, failed: [] }), 'The hidden tests passed');
  assert.equal(testsSaid({ passed: 0, total: 1, failed: ['x'] }), 'The hidden tests failed');
  assert.equal(testsSaid({ passed: 4, total: 4, failed: [] }), 'All 4 hidden tests passed');
  assert.equal(testsSaid({ passed: 2, total: 4, failed: ['a', 'b'] }), '2 of 4 hidden tests passed');
});

test('a run went wrong on a code other than nought, a signal, no build or a stop', () => {
  assert.equal(wentWrong({ exit: 0, ms: 1 }), false);
  assert.equal(wentWrong({ exit: 2, ms: 1 }), true);
  assert.equal(wentWrong({ exit: null, signal: 'SIGTERM', ms: 1 }), true);
  assert.equal(wentWrong({ exit: null, ms: 1, stage: 'build' }), true);
  assert.equal(wentWrong({ exit: 0, ms: 1, stopped: 'Out of time.' }), true);
});

test("the app's answer is held to its shape, anything else a refusal in a sentence", () => {
  assert.deepEqual(answerOf({ asks: 'gpu', said: 'Run it on the GPU?' }), { asks: 'gpu', said: 'Run it on the GPU?' });
  assert.deepEqual(answerOf({ refused: 'Running takes a key.' }), { refused: 'Running takes a key.' });
  assert.ok('ran' in answerOf({ ran: { outcome: { exit: 0, ms: 3 } } }));
  assert.deepEqual(answerOf(undefined), { refused: 'The block did not run: nothing said how it went.' });
});
