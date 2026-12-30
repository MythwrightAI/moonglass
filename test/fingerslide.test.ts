import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fingerSlide, type Slide, type SlideEvent, type SlideOut } from '../src/core/fingerslide.ts';

/** Runs the events through the rule, keeping what it said to tell and what to show. */
function run(events: SlideEvent[], from: Slide = null) {
  let state = from;
  const told: [number, boolean][] = [];
  const outs: SlideOut[] = [];
  for (const event of events) {
    const [next, out] = fingerSlide(state, event);
    state = next;
    outs.push(out);
    if (out.tell) told.push([out.tell.value, out.tell.done]);
  }
  return { state, told, outs };
}
const down: SlideEvent = { type: 'down', id: 1, touch: true, first: true, x: 100, y: 100 };
const value = (to: number, end = false): SlideEvent => ({ type: 'value', value: to, end, at: 0.5 });
const move = (x: number, y: number, id = 1): SlideEvent => ({ type: 'move', id, x, y, at: 0.5 });
const lift: SlideEvent = { type: 'lift', id: 1, at: 0.5 };
const cancel: SlideEvent = { type: 'cancel', id: 1, at: 0.5 };

test('a mouse, a pen and a key tell each value as it comes, and its end', () => {
  assert.deepEqual(run([value(0.6), value(0.7, true)]).told, [[0.6, false], [0.7, true]]);
  assert.deepEqual(run([{ ...down, touch: false }, value(0.6), lift, value(0.6, true)]).told, [[0.6, false], [0.6, true]]);
});

test('a finger set down tells nothing, and the line shows the place of the model', () => {
  const { told, outs } = run([down, value(0.8)]);
  assert.deepEqual(told, []);
  assert.equal(outs[1]!.show, 0.5);
});

test('a finger gone along tells each place from there, and once that it is let go as it lifts', () => {
  const { told, outs } = run([down, value(0.8), move(104, 100), value(0.81), move(110, 103), value(0.85), value(0.9), lift, value(0.9, true)]);
  assert.deepEqual(told, [[0.81, false], [0.85, false], [0.9, false], [0.9, true]]);
  assert.equal(outs.filter(one => one.along).length, 1);
  assert.equal(outs[4]!.along, true);
});

test('a finger lifted without having gone anywhere is a tap: its place is told once, as let go', () => {
  assert.deepEqual(run([down, value(0.8), move(102, 101), lift, value(0.8, true)]).told, [[0.8, true]]);
});

test('a tap whose value the browser only gives after the lift tells it then', () => {
  assert.deepEqual(run([down, lift, value(0.8, true)]).told, [[0.8, true]]);
});

test('a finger gone up or down first is a scroll: nothing is told, at its lift neither, until another press or a key', () => {
  const gone = run([down, value(0.8), move(103, 90), value(0.81), move(160, 90), value(0.9), lift, value(0.9, true), value(0.9)]);
  assert.deepEqual(gone.told, []);
  assert.equal(gone.outs.at(-1)!.show, 0.5);
  assert.deepEqual(run([{ type: 'key' }, value(0.7)], gone.state).told, [[0.7, false]]);
  assert.deepEqual(run([{ ...down, touch: false }, value(0.7)], gone.state).told, [[0.7, false]]);
  assert.deepEqual(run([down, value(0.7), lift], gone.state).told, [[0.7, true]]);
});

test('once the finger has been gone a while, a value with neither a press nor a key is told, as a screen reader gives it', () => {
  const gone: SlideEvent = { type: 'gone' };
  const uses: SlideEvent[][] = [[down, value(0.8), move(103, 90), lift], [down, value(0.8), lift], [down, value(0.8), move(120, 100), lift], [down, value(0.8), cancel]];
  for (const used of uses) {
    const { state } = run(used);
    assert.deepEqual(run([value(0.9, true)], state).told, []);
    assert.deepEqual(run([gone, value(0.6), value(0.6, true)], state).told, [[0.6, false], [0.6, true]]);
  }
  // It takes nothing from a finger that is down.
  assert.deepEqual(run([down, gone, value(0.8)]).told, []);
  assert.deepEqual(run([down, value(0.8), move(120, 100), gone, value(0.9), lift]).told, [[0.8, false], [0.9, false], [0.9, true]]);
});

test('a diagonal is a scroll: only more along than up or down goes along', () => {
  assert.deepEqual(run([down, value(0.8), move(110, 110), value(0.9), lift]).told, []);
});

test('broken off before anything was told, nothing is told and the line shows the model’s place', () => {
  const { told, outs } = run([down, value(0.8), cancel, value(0.8, true)]);
  assert.deepEqual(told, []);
  assert.equal(outs[2]!.show, 0.5);
});

test('broken off after places were told, the place before the first of them is told as let go', () => {
  const { told, outs } = run([down, value(0.8), move(120, 100), value(0.9), { type: 'cancel', id: 1, at: 0.9 }, value(0.9, true)]);
  assert.deepEqual(told, [[0.8, false], [0.9, false], [0.5, true]]);
  assert.equal(outs[4]!.show, 0.5);
});

test('a second finger changes nothing', () => {
  const second: SlideEvent = { type: 'down', id: 2, touch: true, first: false, x: 10, y: 10 };
  const other = run([down, value(0.8), second, move(10, 300, 2), { type: 'lift', id: 2, at: 0.5 }, { type: 'cancel', id: 2, at: 0.5 }, move(120, 100), lift]);
  assert.deepEqual(other.told, [[0.8, false], [0.8, true]]);
});
