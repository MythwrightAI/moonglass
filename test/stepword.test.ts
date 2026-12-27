import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as transport from '../src/core/transport.ts';
import * as simulation from '../src/templates/simulation/info.ts';

test('the two directions keep their usual names without a unit', () => {
  assert.deepEqual(transport.stepNames(), { forward: 'Step forward', back: 'Step back' });
});

test('both directions name one of the given unit', () => {
  assert.deepEqual(transport.stepNames('minute'), { forward: 'One minute forward', back: 'One minute back' });
});

test('the simulation accepts only a nonblank word and trims it', () => {
  for (const value of [null, 4, {}, ['day'], '   ']) assert.equal(simulation.stepWordOf(value), '');
  assert.equal(simulation.stepWordOf(' minute '), 'minute');
});
