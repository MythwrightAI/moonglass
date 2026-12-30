import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cardBeside, goesOn, headingOf, onHost, readTour, sameBoxes, tourAct, tourAuto, tourBack, tourBegun, tourCount, tourFind, tourHeard, tourHello, tourLeave, tourLights, tourNext, tourShows } from '../src/core/tour.ts';
import { bridgeTour, tourScript, withTourScript } from '../src/core/tourbridge.ts';
import { IMAGE_TOUR, LIGHTS_TOUR } from '../demo/tourdata.ts';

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

test('it waits at each step for Next; with Autoplay on it goes on by itself, but from a step that holds for the person', () => {
  const state = tourBegun();
  assert.equal(goesOn(three, state), false);
  const auto = tourAuto(state, true);
  assert.equal(goesOn(three, auto), true);
  assert.equal(goesOn(three, tourAuto(auto, false)), false);
  assert.equal(tourAuto(auto, true), auto);
  assert.equal(goesOn(three, tourNext(three, auto)), false, 'step two holds');
  assert.equal(tourNext(three, auto).playing, true, 'Next and Back leave Autoplay as it is');
  assert.equal(tourBack(tourNext(three, auto)).playing, true);
  assert.equal(goesOn(three, tourLeave(auto)), false);
  assert.equal(goesOn(three, tourBegun(true)), true);
});

test('with Autoplay on a step shows as long as its words take to read, no less than the pace and never for ever', () => {
  const tour = (says: string, pace?: number) => readTour({ steps: [{ title: 'A title', says }], ...(pace ? { pace } : {}) });
  assert.equal(tourShows(tour('Few words.'), 0), 3000);
  assert.equal(tourShows(tour('Few words.', 6000), 0), 6000);
  assert.ok(tourShows(tour('word '.repeat(40)), 0) > 11_000);
  assert.ok(tourShows(tour('w '.repeat(190)), 0) <= 20_000);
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

test('a step lights what it speaks of apart from what it presses, one thing or several; left out, its target', () => {
  const read = (step: Record<string, unknown>) => readTour({ steps: [{ title: 'x', ...step }] }).steps[0]!;
  assert.deepEqual(tourLights(read({ target: '#a', do: 'press', light: '#panel' })), ['#panel']);
  assert.deepEqual(tourLights(read({ light: ['#a', { x: 1, y: 2, width: 3, height: 4 }] })), ['#a', { x: 1, y: 2, width: 3, height: 4 }]);
  assert.deepEqual(tourLights(read({ target: '#a' })), ['#a']);
  assert.deepEqual(tourLights(read({})), []);
  assert.throws(() => read({ light: [] }), /Step 1's "light" is one thing or up to 6; it was 0/);
  assert.throws(() => read({ light: ['#a', 4] }), /Step 1's light is a selector in the page or a box/);
  assert.deepEqual(readTour(JSON.parse(JSON.stringify(LIGHTS_TOUR))), LIGHTS_TOUR);
  assert.equal(sameBoxes([{ x: 1, y: 1, width: 5, height: 5 }], [{ x: 1.4, y: 1, width: 5, height: 5 }]), true);
  assert.equal(sameBoxes([{ x: 1, y: 1, width: 5, height: 5 }], [{ x: 9, y: 1, width: 5, height: 5 }]), false);
  assert.equal(sameBoxes([], [{ x: 9, y: 1, width: 5, height: 5 }]), false);
});

test('with room at no side the card covers the least of what is lit and never a heading, and stands beside all of several', () => {
  const card = { width: 300, height: 120 };
  const over = (a: { x: number; y: number; width: number; height: number }, at: { x: number; y: number }) => Math.max(0, Math.min(a.x + a.width, at.x + card.width) - Math.max(a.x, at.x)) * Math.max(0, Math.min(a.y + a.height, at.y + card.height) - Math.max(a.y, at.y));
  // A panel as large as the window but for an edge of 90 px at its right, which the card lies half over.
  const panel = { x: 0, y: 0, width: 910, height: 700 };
  const large = cardBeside(panel, card, 1000, 700);
  assert.equal(large.side, 'over');
  assert.equal(over(headingOf(panel), large), 0);
  assert.equal(large.x, 692, 'against the edge that is free');
  // A narrow window, the whole of it lit.
  const whole = { x: 0, y: 0, width: 320, height: 600 };
  const narrow = cardBeside(whole, card, 320, 600);
  assert.equal(over(headingOf(whole), narrow), 0);
  assert.ok(narrow.y + card.height <= 592);
  // Two things: a rail down the left and a bar along the top, the card clear of both.
  const two = [{ x: 0, y: 0, width: 60, height: 700 }, { x: 60, y: 0, width: 940, height: 50 }];
  const beside = cardBeside(two, card, 1000, 700);
  assert.equal(two.reduce((sum, one) => sum + over(one, beside), 0), 0);
});

test("the page's side as a script names nothing outside itself, and is written in ahead of the page's own scripts", () => {
  const script = tourScript('w</script>');
  assert.match(script, /^<script>\(function bridgeTour\(word\b/);
  assert.ok(!script.slice(8, -9).includes('</script>'), 'the word cannot close the script');
  const written = (html: string) => withTourScript(html, 'w').replace(tourScript('w'), '|');
  assert.equal(written('<!DOCTYPE html>\n<html lang="en"><head>\n<meta charset="utf-8">\n<meta content="a > b"><script>mine()</script></head></html>'), '<!DOCTYPE html>\n<html lang="en"><head>\n<meta charset="utf-8">\n<meta content="a > b">|<script>mine()</script></head></html>');
  assert.equal(written('<!-- <head> --><!doctype html><body><p>x</p></body>'), '<!-- <head> --><!doctype html>|<body><p>x</p></body>');
  assert.equal(written('<header><script>"<head>"</script></header>'), '|<header><script>"<head>"</script></header>');
  assert.equal(written('<head><title>A page</title><meta charset="utf-8"><style></style>'), '<head><title>A page</title><meta charset="utf-8">|<style></style>', 'a character set after the title stays near the start');
});

test('a page with very many comments at its start has the script written in at once', () => {
  const comments = '<!-- one -->\n'.repeat(5000);
  const began = performance.now();
  assert.equal(withTourScript(`<head>${comments}<style></style>`, 'w'), `<head>${tourScript('w')}${comments}<style></style>`);
  assert.equal(withTourScript(`<head>${comments}<meta charset="utf-8"><style></style>`, 'w'), `<head>${comments}<meta charset="utf-8">${tourScript('w')}<style></style>`);
  assert.ok(performance.now() - began < 1000);
});

test("the page's side, there before the page is, says it is ready only once the page has been read", () => {
  const said: unknown[] = [];
  const parent = { postMessage: (message: unknown) => said.push(message) };
  let hear = (_: unknown) => {};
  let read = () => {};
  const page = { readyState: 'loading', addEventListener: (name: string, then: () => void) => name === 'DOMContentLoaded' && (read = then) };
  const before = Object.getOwnPropertyDescriptors(globalThis) as Record<string, PropertyDescriptor | undefined>;
  const put = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  try {
    put('document', page);
    put('window', { parent, addEventListener: (_: string, heard: (event: unknown) => void) => (hear = heard), removeEventListener: () => {} });
    bridgeTour('w');
    const hello = { data: tourHello('w'), source: parent, stopImmediatePropagation: () => {} };
    hear(hello);
    assert.deepEqual(said, [], 'nothing while the page is being read');
    read();
    assert.deepEqual(said, [{ w: 'tour', ready: true }]);
    page.readyState = 'interactive';
    hear(hello);
    assert.equal(said.length, 2);
  } finally {
    for (const name of ['document', 'window']) {
      const was = before[name];
      if (was) Object.defineProperty(globalThis, name, was);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});

test('a step may name the panel that holds what it points at, lights, drags to or waits for', () => {
  const read = (step: Record<string, unknown>) => readTour({ steps: [{ title: 'x', ...step }] }).steps[0]!;
  assert.equal(read({ target: '#a', within: ' history ' }).within, 'history');
  assert.equal('within' in read({ target: '#a' }), false);
  for (const within of ['', '  ', 4, ['history'], 'x'.repeat(101)]) assert.throws(() => read({ target: '#a', within }), /Step 1's "within" is the name of the panel that holds it/);
});

test('a find asks for panels to be opened by a further field, and without it is the message an older page knows', () => {
  assert.deepEqual(tourFind('w', 3, '#a'), { w: 'tour', ask: 3, find: '#a' });
  assert.deepEqual(tourFind('w', 3, '#a', {}), { w: 'tour', ask: 3, find: '#a', open: {} });
  assert.deepEqual(tourFind('w', 3, '#a', { within: 'history' }), { w: 'tour', ask: 3, find: '#a', open: { within: 'history' } });
  assert.deepEqual(tourHeard({ w: 'tour', ask: 3, box: null, panel: 'History' }, 'w'), { ask: 3, box: null, panel: 'History' });
});

test("the page's side as a script uses no name it does not make itself", async () => {
  const folder = mkdtempSync(join(tmpdir(), 'moonglass-tour-'));
  try {
    writeFileSync(join(folder, 'side.js'), tourScript('w').slice('<script>'.length, -'</script>'.length));
    writeFileSync(join(folder, 'tsconfig.json'), JSON.stringify({ compilerOptions: { allowJs: true, checkJs: true, noEmit: true, strict: false, target: 'ES2023', lib: ['ES2023', 'DOM', 'DOM.Iterable'], types: [] }, files: ['side.js'] }));
    const said = spawnSync(join(import.meta.dirname, '../node_modules/.bin/tsc'), ['-p', folder], { encoding: 'utf8' });
    assert.equal(said.error, undefined);
    assert.deepEqual(said.stdout.split('\n').filter((line) => /error TS(2304|2552|2580|2584):/.test(line)), []);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("the demo's tour of the image editor is a tour that reads", () => {
  assert.equal(IMAGE_TOUR.steps.length, 11);
  assert.deepEqual(readTour(JSON.parse(JSON.stringify(IMAGE_TOUR))), IMAGE_TOUR);
});
