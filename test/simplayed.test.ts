import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgeSim } from '../src/core/simbridge.ts';
import type { SimHost } from '../src/core/simbridge.ts';
import { playedModel, simAsk, simAskAs, simHeard, simHello, simStateHeard, sinceSaid, sketchLines } from '../src/core/simplayed.ts';
import type { TransportModel } from '../src/core/transport.ts';

test("a page's state is heard only in the host's word, its fields checked", () => {
  assert.deepEqual(simStateHeard({ app: 'sim', state: { playing: true, step: null, speed: 2, n: 5, speeds: [1, 2, 'x'], at: 1.4 } }, 'app'), { playing: true, step: null, speed: 2, n: 5, speeds: [1, 2], at: 1 });
  assert.equal(simStateHeard({ other: 'sim', state: { playing: true, speed: 1 } }, 'app'), null);
  assert.equal(simStateHeard({ app: 'sim', do: 'play' }, 'app'), null);
  assert.equal(simStateHeard({ app: 'sim', state: { playing: 'yes', speed: 1 } }, 'app'), null);
  assert.deepEqual(simHello('app'), { app: 'sim' });
  assert.deepEqual(simAsk('app', 'seek', 0.5), { app: 'sim', do: 'seek', value: 0.5 });
});

test('a played model asks the page for each control and draws what it says back', () => {
  const asked: unknown[] = [];
  const model = playedModel((what, value) => asked.push(value === undefined ? what : [what, value]));
  let told = 0;
  model.listen(() => (told += 1));
  assert.equal(model.playing(), false);
  // Read through a function: the timeline is a getter, there once the page says how far through it is.
  const line = () => model.timeline;
  assert.equal(line(), undefined, 'no timeline until the page says how far through it is');
  model.play(true);
  model.step();
  model.setSpeed(4);
  model.heard({ playing: true, step: null, speed: 4, n: null, speeds: [1, 2, 4], at: 0.25 });
  model.heard({ playing: true, step: null, speed: 4, n: null, speeds: [1, 2, 4], at: 0.25 });
  assert.equal(told, 1, 'the same state again changes nothing');
  assert.equal(model.playing(), true);
  assert.deepEqual(model.speeds, [1, 2, 4]);
  assert.equal(line()?.at(), 0.25);
  line()?.seek(0.75, true);
  model.play(false);
  model.restart!();
  assert.deepEqual(asked, ['play', 'step', ['speed', 4], ['seek', 0.75], 'pause', 'restart']);
});

test('a host and a page in a frame play together: the hello answered, each ask done and said back', () => {
  // The page's side, over a stand-in transport, its parent the host's model.
  let playing = false;
  let speed = 1;
  const listeners = new Set<() => void>();
  const page: TransportModel = { playing: () => playing, play: (on) => ((playing = on), listeners.forEach((one) => one())), step: () => {}, speeds: [1, 2], speed: () => speed, setSpeed: (one) => (speed = one), listen: (one) => (listeners.add(one), () => listeners.delete(one)) };
  let toPage: (data: unknown, from: unknown) => void = () => {};
  const host = playedModel((what, value) => toPage(simAsk('app', what, value), parent));
  const parent = { postMessage: (data: unknown) => { const state = simStateHeard(data, 'app'); if (state) host.heard(state); } };
  const stand: SimHost = { listen: (heard) => ((toPage = heard), () => {}), parent };
  const stop = bridgeSim({ word: 'app', model: page, host: stand, timers: { now: () => 0, later: () => 0, cancel: () => {} } });
  toPage(simHello('app'), parent);
  assert.deepEqual(host.state(), { playing: false, step: null, speed: 1, n: null, speeds: [1, 2] });
  host.play(true);
  assert.equal(host.playing(), true);
  host.setSpeed(2);
  assert.equal(host.speed(), 2);
  stop();
});

test('how long a thing has stood is said in whole seconds as a clock says it', () => {
  assert.deepEqual([0, 999, 42_400, 185_000, 3_725_000].map(sinceSaid), ['0 s', '0 s', '42 s', '3 m 05 s', '1 h 02 m']);
});

test('a visual of the older tongue is heard as a state along its timeline at one speed, and asked in its tongue', () => {
  assert.deepEqual(simHeard({ visual: 'time', at: 1.4, playing: true }, 'mw'), { dialect: 'visual', state: { playing: true, step: null, speed: 1, n: null, speeds: [1], at: 1 } });
  assert.equal(simHeard({ visual: 'time' }, 'mw'), null);
  assert.equal(simHeard({ visual: 'play' }, 'mw'), null);
  assert.equal(simHeard({ mw: 'sim', state: { playing: false, speed: 2 } }, 'mw')?.dialect, 'sim');
  assert.deepEqual(simAskAs('mw', 'visual', 'toggle', true), { visual: 'pause' });
  assert.deepEqual(simAskAs('mw', 'visual', 'play', false), { visual: 'play' });
  assert.deepEqual(simAskAs('mw', 'visual', 'seek', false, 0.4), { visual: 'seek', at: 0.4 });
  assert.deepEqual(simAskAs('mw', 'visual', 'restart', true), { visual: 'seek', at: 0 });
  assert.equal(simAskAs('mw', 'visual', 'speed', true, 2), null);
  assert.equal(simAskAs('mw', 'visual', 'step', true), null);
  assert.deepEqual(simAskAs('mw', 'sim', 'speed', true, 2), { mw: 'sim', do: 'speed', value: 2 });
});

test("a sketch's lines are its plan's sentences, or three empty lines where it said none", () => {
  assert.deepEqual(sketchLines('Cars enter the line. Each waits at a bay! Is it full?'), ['Cars enter the line.', 'Each waits at a bay!', 'Is it full?']);
  assert.deepEqual(sketchLines('  '), ['', '', '']);
  assert.deepEqual(sketchLines(null), ['', '', '']);
});

test("a page's run of the contract is heard with its fields checked, and the played model steps back only where it plays one", () => {
  const asked: unknown[] = [];
  const model = playedModel((what) => asked.push(what));
  model.heard({ playing: false, step: null, speed: 1, n: null, at: 0 });
  assert.equal(model.back, undefined, 'a page with no run has no back');
  const said = { app: 'sim', state: { playing: false, step: null, speed: 1, n: null, at: 0.1, run: { at: 40, length: 400, seed: 7, params: [{ name: 'Gravity', kind: 'number', default: 9.8, range: [1, 20] }, { name: 'Odd', kind: 'colour' }], values: { Gravity: 4, Bad: {} }, measures: { Height: 2.5, Off: 'x' } } } };
  const state = simStateHeard(said, 'app')!;
  assert.deepEqual(state.run, { at: 40, length: 400, seed: 7, params: [{ name: 'Gravity', kind: 'number', default: 9.8, range: [1, 20] }], values: { Gravity: 4 }, measures: { Height: 2.5 } });
  assert.equal(simStateHeard({ app: 'sim', state: { ...said.state, run: { at: -1, length: 400, seed: 7 } } }, 'app')!.run, undefined, 'a run whose step is no whole number is not one');
  model.heard(state);
  model.back!();
  assert.deepEqual(asked, ['back']);
});
