import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardBeside, goesOn, onHost, readTour, tourAct, tourBack, tourBegun, tourCount, tourFind, tourHeard, tourHello, tourLeave, tourNext, tourPause } from '../src/core/tour.ts';
import { tourScript, withTourScript } from '../src/core/tourbridge.ts';
import { IMAGE_TOUR } from '../demo/tourdata.ts';

const three = readTour({ steps: [{ title: 'One' }, { target: '#a', do: 'press', title: 'Two', hold: true }, { target: { x: 1, y: 2, width: 3, height: 4 }, title: 'Three' }] });

test('a tour is read from plain data: a step points where it says nothing of what it does, and keeps what it says', () => {
  assert.deepEqual(three.steps[0], { title: 'One' });
  assert.deepEqual(three.steps[1], { title: 'Two', target: '#a', do: 'press', hold: true });
  assert.deepEqual(three.steps[2]!.target, { x: 1, y: 2, width: 3, height: 4 });
  assert.equal(three.pace, undefined);
  assert.equal(readTour({ pace: 2000, steps: [{ title: 'x' }] }).pace, 2000);
});

test('a tour that does not fit is refused in a sentence naming the step', () => {
  const refused = (value: unknown, words: RegExp) => assert.throws(() => readTour(value), words);
  refused(null, /A tour is an object with "steps"/);
  refused({ steps: [] }, /at least one step/);
  refused({ steps: [{}] }, /Step 1 has no title/);
  refused({ steps: [{ title: 'a', do: 'jump' }] }, /Step 1's "do" is one of point, press, type, drag, wait/);
  refused({ steps: [{ title: 'a' }, { title: 'b', do: 'press' }] }, /Step 2 presses its target, and has none/);
  refused({ steps: [{ title: 'a', do: 'type', target: '#x' }] }, /Step 1 types "words", and says none/);
  refused({ steps: [{ title: 'a', do: 'drag', target: '#x' }] }, /Step 1's "to" is a selector in the page or a box/);
  refused({ steps: [{ title: 'a', do: 'wait' }] }, /Step 1 waits "until" the page shows a selector/);
  refused({ steps: [{ title: 'a', target: { x: 1 } }] }, /Step 1's target is a selector in the page or a box/);
  refused({ pace: 10, steps: [{ title: 'a' }] }, /"pace" is how long a step shows, 500 to 60000/);
});

test('next goes on and past the last is done there; back stops at the first; leave says where; nothing moves once ended', () => {
  let state = tourBegun();
  assert.equal(tourCount(three, state), '1 of 3');
  assert.equal(tourBack(state), state);
  state = tourNext(three, tourNext(three, state));
  assert.equal(state.at, 2);
  assert.equal(tourCount(three, state), '3 of 3');
  const done = tourNext(three, state);
  assert.deepEqual(done.ended, { how: 'done', step: 2 });
  assert.equal(tourNext(three, done), done);
  assert.equal(tourBack(done), done);
  assert.deepEqual(tourLeave(tourBack(state)).ended, { how: 'left', step: 1 });
});

test('it goes on by itself only while playing, and never from a step that holds for the person', () => {
  const state = tourBegun();
  assert.equal(goesOn(three, state), true);
  assert.equal(goesOn(three, tourPause(state)), false);
  assert.equal(goesOn(three, tourPause(tourPause(state))), true);
  assert.equal(goesOn(three, tourNext(three, state)), false, 'step two holds');
  assert.equal(goesOn(three, tourLeave(state)), false);
});

test("the messages are in the host's word, and only an answer in it is heard, held to its shape", () => {
  assert.deepEqual(tourHello('w'), { w: 'tour' });
  assert.deepEqual(tourFind('w', 3, '#a'), { w: 'tour', ask: 3, find: '#a' });
  assert.deepEqual(tourAct('w', 4, three.steps[1]!), { w: 'tour', ask: 4, act: three.steps[1] });
  assert.deepEqual(tourHeard({ w: 'tour', ready: true }, 'w'), { ready: true });
  assert.deepEqual(tourHeard({ w: 'tour', ask: 3, box: { x: 1, y: 2, width: 3, height: 4 } }, 'w'), { ask: 3, box: { x: 1, y: 2, width: 3, height: 4 } });
  assert.deepEqual(tourHeard({ w: 'tour', ask: 3, box: 'there' }, 'w'), { ask: 3, box: null });
  assert.deepEqual(tourHeard({ w: 'tour', ask: 4, problem: 'Not found.' }, 'w'), { ask: 4, problem: 'Not found.' });
  assert.equal(tourHeard({ other: 'tour', ready: true }, 'w'), null);
  assert.equal(tourHeard(tourFind('w', 1, '#a'), 'w'), null, 'its own ask is not an answer');
  assert.equal(tourHeard('tour', 'w'), null);
});

test("a box in the page stands on the host's screen where its frame does", () => {
  assert.deepEqual(onHost({ x: 10, y: 20, width: 5, height: 6 }, { x: 100, y: 200 }), { x: 110, y: 220, width: 5, height: 6 });
});

test('the card goes below the light where it fits, else above, else beside it, else in the middle, never outside', () => {
  const card = { width: 300, height: 120 };
  assert.equal(cardBeside({ x: 100, y: 50, width: 80, height: 40 }, card, 1000, 700).side, 'below');
  assert.equal(cardBeside({ x: 100, y: 600, width: 80, height: 40 }, card, 1000, 700).side, 'above');
  assert.equal(cardBeside({ x: 20, y: 10, width: 40, height: 680 }, card, 1000, 700).side, 'right');
  assert.equal(cardBeside({ x: 900, y: 10, width: 60, height: 680 }, card, 1000, 700).side, 'left');
  assert.deepEqual(cardBeside(null, card, 1000, 700), { x: 350, y: 290, side: 'middle' });
  const edge = cardBeside({ x: 980, y: 50, width: 10, height: 10 }, card, 1000, 700);
  assert.ok(edge.x + card.width <= 992 && edge.x >= 8, 'held inside the room');
});

test("the page's side as a script names nothing outside itself, and is written in before the body's end", () => {
  const script = tourScript('w</script>');
  assert.match(script, /^<script>\(function bridgeTour\(word\s*\)/);
  assert.ok(!script.slice(8, -9).includes('</script>'), 'the word cannot close the script');
  assert.match(withTourScript('<html><body><p>x</p></body></html>', 'w'), /<p>x<\/p><script>[\s\S]*<\/script><\/body>/);
});

test("the demo's tour of the image editor is a tour that reads", () => {
  assert.equal(IMAGE_TOUR.steps.length, 11);
  assert.deepEqual(readTour(JSON.parse(JSON.stringify(IMAGE_TOUR))), IMAGE_TOUR);
});
