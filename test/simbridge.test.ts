import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeSim, simAsked, simDo, simState, speedAfter } from '../src/core/simbridge.ts';
import type { SimHost, SimTimers } from '../src/core/simbridge.ts';
import type { TransportModel } from '../src/core/transport.ts';

// The host's word is data the app is given; any word does for a test.
const WORD = 'host';

/** A transport over a counter: what a simulation would be. */
function counter() {
  let playing = false;
  let speed = 1;
  let time = 0;
  let furthest = 10;
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const model: TransportModel = {
    playing: () => playing,
    play: (on) => ((playing = on), tell()),
    step: () => ((playing = false), (time += 1), (furthest = Math.max(furthest, time)), tell()),
    speeds: [0.5, 1, 3],
    speed: () => speed,
    setSpeed: (next) => ((speed = next), tell()),
    timeline: { from: () => 0, to: () => furthest, at: () => time, seek: (at) => ((time = at), tell()) },
    listen: (hear) => (heard.add(hear), () => heard.delete(hear)),
  };
  return { model, tick: (by = 1) => ((time += by), (furthest = Math.max(furthest, time)), tell()), time: () => time };
}

/** A stand-in for the window and its parent: messages sent in by anyone, and what was said to the parent. */
function standIn() {
  const parent = { said: [] as unknown[], postMessage(data: unknown, target: string) { assert.equal(target, '*'); this.said.push(data); } };
  let hear: ((data: unknown, from: unknown) => void) | null = null;
  const host: SimHost = { listen: (heard) => ((hear = heard), () => (hear = null)), parent };
  return { host, parent, send: (data: unknown, from: unknown = parent) => hear?.(data, from), hearing: () => hear !== null };
}

/** Time that moves only when a test moves it. */
function manualTimers() {
  let now = 0;
  let next = 1;
  const due = new Map<number, { at: number; work: () => void }>();
  const timers: SimTimers = {
    now: () => now,
    later: (work, ms) => (due.set(next, { at: now + ms, work }), next++),
    cancel: (handle) => void due.delete(handle as number),
  };
  const pass = (ms: number) => {
    now += ms;
    for (const [id, one] of [...due].sort((a, b) => a[1].at - b[1].at)) if (one.at <= now) (due.delete(id), one.work());
  };
  return { timers, pass, waiting: () => due.size };
}

const stateOf = (said: unknown) => (said as { state: Record<string, unknown> }).state;

test('a message in the host word is read as what to do; one in another word, or a state, is not ours', () => {
  assert.deepEqual(simAsked({ host: 'sim', do: 'toggle' }, WORD), { do: 'toggle' });
  assert.deepEqual(simAsked({ host: 'sim', do: 'speed', value: 3 }, WORD), { do: 'speed', value: 3 });
  assert.deepEqual(simAsked({ host: 'sim' }, WORD), { do: null }, 'a hello');
  assert.deepEqual(simAsked({ host: 'sim', do: 'dance' }, WORD), { do: null }, 'a do not known is still answered');
  assert.equal(simAsked({ other: 'sim', do: 'play' }, WORD), null);
  assert.equal(simAsked({ host: 'sim', state: { playing: true } }, WORD), null, 'our own state, echoed back, is not a request');
  assert.equal(simAsked('play', WORD), null);
});

test('each request does what the protocol says to the transport', () => {
  const sim = counter();
  simDo({ do: 'toggle' }, sim.model);
  assert.equal(sim.model.playing(), true);
  simDo({ do: 'pause' }, sim.model);
  simDo({ do: 'step' }, sim.model);
  assert.deepEqual([sim.model.playing(), sim.time()], [false, 1]);
  simDo({ do: 'speed', value: 3 }, sim.model);
  assert.equal(sim.model.speed(), 3);
  simDo({ do: 'speed', value: 2.6 }, sim.model);
  assert.equal(sim.model.speed(), 3, 'a speed it has not got is the nearest it has');
  simDo({ do: 'speed' }, sim.model);
  assert.equal(sim.model.speed(), 0.5, 'with no value, the next, round from the fastest to the slowest');
  simDo({ do: 'seek', value: 0.5 }, sim.model);
  assert.equal(sim.time(), 5);
  simDo({ do: 'restart' }, sim.model);
  assert.equal(sim.time(), 0, 'restart seeks the timeline to its start where nothing else is said');
  const lesson = { at: 1, step: () => lesson.at, steps: () => 4, next: () => void (lesson.at += 1), prev: () => void (lesson.at -= 1) };
  let restarted = 0;
  simDo({ do: 'next' }, sim.model, { lesson });
  simDo({ do: 'next' }, sim.model, { lesson });
  simDo({ do: 'prev' }, sim.model, { lesson });
  simDo({ do: 'restart' }, sim.model, { restart: () => void (restarted += 1) });
  assert.deepEqual([lesson.at, restarted], [2, 1]);
  assert.equal(speedAfter([0.5, 1, 3], 1), 3);
});

test('the state says whether it plays, its step, speed, figure, speeds and how far through', () => {
  const sim = counter();
  sim.tick(4);
  assert.deepEqual(simState(sim.model), { playing: false, step: null, speed: 1, n: null, speeds: [0.5, 1, 3], at: 0.4 });
  const lesson = { step: () => 2, steps: () => 5, next: () => {}, prev: () => {} };
  assert.deepEqual(simState(sim.model, { lesson, figure: () => 7 }), { playing: false, step: 2, speed: 1, n: 7, steps: 5, speeds: [0.5, 1, 3], at: 0.4 });
});

test('the bridge answers every request from the parent with the state, a hello and an unknown do too', () => {
  const sim = counter();
  const page = standIn();
  const { timers } = manualTimers();
  const stop = bridgeSim({ word: WORD, model: sim.model, host: page.host, timers, figure: () => 42 });
  assert.equal(page.parent.said.length, 1, 'the state is said once as it starts');
  page.send({ host: 'sim' });
  page.send({ host: 'sim', do: 'play' });
  page.send({ host: 'sim', do: 'dance' });
  assert.equal(page.parent.said.length, 4);
  const last = page.parent.said.at(-1) as Record<string, unknown>;
  assert.equal(last.host, 'sim');
  assert.deepEqual(stateOf(last), { playing: true, step: null, speed: 1, n: 42, speeds: [0.5, 1, 3], at: 0 });
  stop();
  assert.equal(page.hearing(), false, 'stopped, it hears nothing more');
});

test('the bridge hears only the parent, and nothing in another word', () => {
  const sim = counter();
  const page = standIn();
  bridgeSim({ word: WORD, model: sim.model, host: page.host, timers: manualTimers().timers });
  page.send({ host: 'sim', do: 'play' }, { another: 'frame' });
  page.send({ other: 'sim', do: 'play' });
  assert.equal(sim.model.playing(), false);
  assert.equal(page.parent.said.length, 1);
});

test('a change by itself is said again, no more than once in its time, and not when nothing it says changed', () => {
  const sim = counter();
  const page = standIn();
  const time = manualTimers();
  bridgeSim({ word: WORD, model: sim.model, host: page.host, timers: time.timers, every: 250 });
  assert.equal(page.parent.said.length, 1);
  for (let frame = 0; frame < 30; frame++) {
    sim.tick(0.1);
    time.pass(16);
  }
  // 30 frames of 16 ms: 480 ms, so said at 250 and at 500 (the second waits its time).
  assert.equal(page.parent.said.length, 2, `${page.parent.said.length} said in 480 ms`);
  time.pass(100);
  assert.equal(page.parent.said.length, 3);
  assert.equal(stateOf(page.parent.said.at(-1)).at, 0.3);
  sim.model.listen(() => {});
  sim.model.setSpeed(1);
  time.pass(1000);
  assert.equal(page.parent.said.length, 3, 'told of a change that changed nothing it says, it says nothing');
});

test('a page with no parent hears and says nothing', () => {
  const sim = counter();
  const stop = bridgeSim({ word: WORD, model: sim.model, host: { listen: () => () => {}, parent: null } });
  stop();
  assert.equal(sim.model.playing(), false);
});

test('a run of the contract is stepped back, given a seed and has a parameter set by the host, and said beside the state', () => {
  const sim = counter();
  let back = 0;
  const run = { at: 3, length: 400, seed: 1, params: [{ name: 'Gravity', kind: 'number' as const, default: 9.8, range: [1, 20] as [number, number] }], values: { Gravity: 9.8 } as Record<string, number>, measures: { Height: 2 } };
  const asked: unknown[] = [];
  const extras = {
    run: {
      state: () => run,
      reseed: (seed: number) => (asked.push(['seed', seed]), (run.seed = seed), null),
      set: (name: string, value: unknown) => (asked.push(['set', name, value]), null),
    },
  };
  const model = { ...sim.model, back: () => void (back += 1) };
  assert.deepEqual(simAsked({ host: 'sim', do: 'set', name: 'Gravity', to: 4 }, WORD), { do: 'set', name: 'Gravity', to: 4 });
  assert.deepEqual(simAsked({ host: 'sim', do: 'set', name: 'Gravity', to: { not: 'a value' } }, WORD), { do: 'set' }, 'a value that is no number, word or flag is not passed on');
  simDo({ do: 'back' }, model, extras);
  simDo({ do: 'seed', value: 7 }, model, extras);
  simDo({ do: 'seed' }, model, extras);
  simDo({ do: 'set', name: 'Gravity', to: 4 }, model, extras);
  simDo({ do: 'set' }, model, extras);
  assert.equal(back, 1);
  assert.deepEqual(asked, [['seed', 7], ['set', 'Gravity', 4]], 'a seed or a set with nothing said does nothing');
  simDo({ do: 'back' }, sim.model);
  assert.equal(simState(model, extras).run?.seed, 7, 'the run is said beside the state');
  assert.equal(simState(sim.model).run, undefined, 'a transport with no run says none');
});
