import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIRE, TREE, woodModel } from '../examples/simulation/wood.ts';
import { woodStage } from '../examples/simulation/stage.ts';
import { queueModel } from '../src/core/simqueue.ts';
import { codeOf, lookOf, stageProblems } from '../src/core/simstage.ts';
import type { SimModel } from '../src/core/simulation.ts';
import { begin, modelProblems, paramsOf, replays, seekRun, stepped } from '../src/core/simulation.ts';

const { params } = paramsOf(woodModel.meta);

test('the sample models keep to the contract', () => {
  assert.deepEqual(modelProblems(queueModel), []);
  assert.deepEqual(modelProblems(woodModel), []);
});

test('the wood replays exactly from its seed, burns and grows, and another seed runs otherwise', () => {
  assert.ok(replays(woodModel, params, 4, 200));
  const run = stepped(woodModel, begin(woodModel, params, 4), 200);
  const other = stepped(woodModel, begin(woodModel, params, 5), 200);
  assert.notDeepEqual(run.history, other.history);
  assert.ok(run.history.some((one) => one.Burning! > 0), 'a fire burns somewhere in 200 steps');
  assert.ok(run.state.burnt >= run.state.strikes && run.state.strikes > 0);
  const back = seekRun(woodModel, run, 120);
  assert.deepEqual(back.history, run.history.slice(0, 121));
});

test("a fire burns out in a step and takes the trees beside it, four or eight as the reach says", () => {
  const field = (eight: boolean) => ({ ...woodModel.init({ ...params, Size: 16, Growth: 0, Lightning: 0, Reach: eight ? 'Eight' : 'Four' }, 1), cells: Array.from({ length: 256 }, (_, at) => (at === 17 ? FIRE : TREE)) });
  const four = woodModel.step(field(false));
  assert.equal(four.cells[17], 0);
  assert.deepEqual([four.cells[1], four.cells[16], four.cells[18], four.cells[33]], [FIRE, FIRE, FIRE, FIRE]);
  assert.equal(four.cells[0], TREE);
  assert.equal(four.burnt, 4);
  const eight = woodModel.step(field(true));
  assert.equal(eight.cells[0], FIRE);
  assert.equal(eight.burnt, 8);
});

test('a model that does not keep to the contract is said in sentences', () => {
  assert.deepEqual(modelProblems(null), ['The model is an object of meta, init, step and measures.']);
  assert.deepEqual(modelProblems({ meta: { params: [], measures: [] }, init: () => ({}) }), [
    "The model's meta.measures is a list of what it measures, one at least.",
    "The model's step is not a function.",
    "The model's measures is not a function.",
  ]);
  const bad = { meta: { params: [{ name: 'Rate', kind: 'number', default: 9, range: [0, 1] }, { name: 'Mode', kind: 'choice', default: 'a' }], measures: [{ name: 'N' }] }, init: () => ({ n: 0 }), step: (s: { n: number }) => ({ n: s.n + 1 }), measures: (s: { n: number }) => ({ N: s.n }) };
  assert.deepEqual(modelProblems(bad), ["Rate's default does not fit: Rate is from 0 to 1.", 'Mode is a choice with no options: a list of its words.']);
});

test('a model that changes its state, says no number, or reads a clock is refused', () => {
  const meta = { params: [], measures: [{ name: 'N' }] };
  const mutating: SimModel<{ n: number }> = { meta, init: () => ({ n: 0 }), step: (s) => ((s.n += 1), s), measures: (s) => ({ N: s.n }) };
  assert.deepEqual(modelProblems(mutating), ['step(state) changed the state it was given at step 0: it is to make a new one.']);
  const wordy: SimModel<{ n: number }> = { meta, init: () => ({ n: 0 }), step: (s) => ({ n: s.n + 1 }), measures: (s) => ({ N: s.n > 3 ? ('many' as unknown as number) : s.n }) };
  assert.deepEqual(modelProblems(wordy), ['measures(state) said no number for N at step 4.']);
  let calls = 0;
  const clocked: SimModel<{ n: number }> = { meta, init: () => ({ n: 0 }), step: (s) => ({ n: s.n + (calls++ % 7) }), measures: (s) => ({ N: s.n }) };
  assert.match(modelProblems(clocked)[0]!, /^The same seed played otherwise at step \d+: a model draws its random numbers from its seed/);
  const throwing: SimModel<{ n: number }> = { meta, init: () => ({ n: 0 }), step: () => { throw new Error('no room'); }, measures: (s) => ({ N: s.n }) };
  assert.deepEqual(modelProblems(throwing), ['step(state) failed at step 0: no room']);
});

test("what an app hands in is taken where it keeps to the contract, and said where it does not", () => {
  const taken = codeOf({ model: woodModel, stage: woodStage });
  assert.equal(taken.model, woodModel);
  assert.equal(taken.stage, woodStage);
  assert.deepEqual(taken.problems, []);
  assert.deepEqual(codeOf(undefined), { model: null, stage: null, problems: [] });
  const noStage = codeOf({ model: woodModel, stage: { kind: '2d' } });
  assert.equal(noStage.model, woodModel);
  assert.equal(noStage.stage, null);
  assert.deepEqual(noStage.problems, ["A 2D stage's draw is not a function. Its measures are shown instead."]);
  const refused = codeOf({ model: { meta: {} }, stage: woodStage, colour: 'red' });
  assert.equal(refused.model, null);
  assert.equal(refused.stage, null);
  assert.equal(refused.problems[0], "The simulation's code has model and stage, not colour.");
  assert.ok(refused.problems.slice(1).every((one) => one.endsWith('The sample is played instead.')));
  assert.deepEqual(codeOf({ stage: woodStage }).problems, ['A stage is drawn for its own model: hand in the model with it.']);
  assert.deepEqual(stageProblems({ kind: 'mounted' }), ["A mounted stage's mount is not a function."]);
});

test("a stage's look is read from the look's tokens, the moon look's colours where it says nothing", () => {
  const said: Record<string, string> = { '--mg-text': ' #111111 ', '--mg-tint-green': '#00aa00', '--mg-cat-2': 'rgb(1, 2, 3)' };
  const look = lookOf((name) => said[name] ?? '', 'rgb(250, 250, 250)');
  assert.equal(look.ink, '#111111');
  assert.equal(look.ground, 'rgb(250, 250, 250)');
  assert.equal(look.tints.green, '#00aa00');
  assert.equal(look.tints.orange, '#ff9f45');
  assert.equal(look.inks.length, 8);
  assert.equal(look.inks[1], 'rgb(1, 2, 3)');
  assert.equal(lookOf(() => '').ground, '#05070e');
});
