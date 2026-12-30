import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changes, picture, along, eased, played, type Mark, type Step } from '../src/core/scene.ts';
import { stageProblems } from '../src/core/simstage.ts';

const a: Mark = { key:'a', kind:'circle', x:0, y:0, size:10, words:'A' };
const b = { ...a, key:'b', x:100, y:50 };
test('Keys survive reordering, arrivals and departures fade, and a replay settles exactly', () => {
  const first = picture(changes([], [a,b]), 1);
  const next: Mark[] = [{ ...b, key:'c' }, { ...a, x:60, effect:'spin' }];
  const move = changes(first, next);
  const mid = picture(move, .5);
  assert.deepEqual(mid.map(m => [m.key,m.x,m.alpha]), [['c',100,.5],['a',30,1],['b',100,.5]]);
  assert.equal(mid[1]!.angle, Math.PI);
  assert.deepEqual(picture(changes(mid,[a,b]),1), first);
  assert.equal(changes(first,[a,b]).moving,false);
});
test('A packet follows the bend and rests on its destination', () => {
  assert.deepEqual(along(a,b,'step',.5), {x:50,y:25});
  assert.deepEqual(along(a,b,'curve',1), {x:100,y:50});
  assert.notDeepEqual(along(a,b,'curve',.5), along(a,b,'straight',.5));
});
test('A scene needs a marks function', () => {
  assert.deepEqual(stageProblems({kind:'scene', marks:()=>[]}), []);
  assert.ok(stageProblems({kind:'scene'}).length);
});

test('A gesture lasts one transition and a held effect does not start again', () => {
  const before = picture(changes([], [a]), 1);
  for (const effect of ['light', 'pulse', 'shake'] as const) {
    const marks: Mark[] = [{ ...a, effect }];
    const move = changes(before, marks);
    const middle = picture(move, 1/16)[0]!;
    if (effect === 'light') assert.ok(middle.light > 0);
    if (effect === 'pulse') assert.ok(middle.size > a.size);
    if (effect === 'shake') assert.ok(middle.x > a.x);
    const end = picture(move, 1);
    assert.equal(changes(end, marks).moving, false);
    assert.deepEqual(end, picture(changes([], marks), 1));
  }
});

test('Dots interpolate their fraction along a wire even when the ends move', () => {
  const dot: Mark = { kind:'dot', link:'wire', key:'d', at:0, size:3, words:'Packet' };
  const before = picture(changes([], [a,b,dot]), 1);
  const [left,right,packet] = picture(changes(before,[a,{...b,x:200},{...dot,at:1}]),.5);
  assert.deepEqual(along(left!,right!,'straight',packet!.at), { x:75, y:25 });
});

test('Each easing begins at nought and ends at one, and goes its own way between', () => {
  const at = (ease: 'linear' | 'in' | 'out' | 'in-out') => [0, .5, 1].map(t => eased(t, ease));
  assert.deepEqual(at('linear'), [0, .5, 1]);
  assert.deepEqual(at('in'), [0, .25, 1]);
  assert.deepEqual(at('out'), [0, .75, 1]);
  assert.deepEqual(at('in-out'), [0, .5, 1]);
  assert.equal(eased(.25, 'in-out'), .125);
  assert.equal(eased(.25), .25);
});

test('Places, sizes, fading and dots go by the eased time, and the end is the exact target', () => {
  const dot: Mark = { kind:'dot', link:'wire', key:'d', at:0, size:3, words:'Packet' };
  const before = picture(changes([], [a, dot]), 1);
  const move = changes(before, [{ ...a, x:100, size:30 }, { ...dot, at:1 }, b]);
  const [first, packet, coming] = picture(move, .5, 'in');
  assert.deepEqual([first!.x, first!.size, packet!.at, coming!.alpha], [25, 15, .25, .25]);
  for (const ease of ['linear', 'in', 'out', 'in-out'] as const) assert.deepEqual(picture(move, 1, ease), picture(move, 1));
  // With none said, to the last bit as before.
  assert.deepEqual(picture(move, .3), picture(move, .3, 'linear'));
});

test('A gesture keeps its shape under an easing: it goes by the plain time', () => {
  const before = picture(changes([], [a]), 1);
  for (const effect of ['pulse', 'shake', 'light', 'spin'] as const) {
    const move = changes(before, [{ ...a, effect }]);
    for (const t of [1/16, .25, .5]) assert.deepEqual(picture(move, t, 'in-out'), picture(move, t));
  }
});

const still = (marks: Mark[]) => picture(changes([], marks), 1);
const at = (x: number): Mark[] => [{ ...a, x }];

test('Steps play in turn: the first stands, then each glides in as long as it says and rests', () => {
  const steps: Step[] = [{ marks: at(0), rest: 100 }, { marks: at(100), ms: 200, ease: 'linear', rest: 50 }, { marks: at(300), ms: 400, ease: 'linear' }];
  const x = (time: number) => played(steps, time).poses[0]!.x;
  assert.deepEqual([0, 99, 100, 200, 300, 349, 350, 550, 750].map(x), [0, 0, 0, 50, 100, 100, 100, 200, 300]);
  assert.equal(played(steps, 749).done, false);
  assert.equal(played(steps, 750).done, true);
  assert.deepEqual(played(steps, 750).poses, still(at(300)));
  assert.deepEqual(played(steps, 1e9).poses, still(at(300)));
  assert.deepEqual(played(steps, 200), played(steps, 200));
});

test('A step that says nothing takes 600 ms, goes softly in and out and rests 250 ms; a bad number says nothing', () => {
  for (const bad of [undefined, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    const steps: Step[] = [{ marks: at(0), rest: bad }, { marks: at(100), ms: bad, rest: bad }, { marks: at(200), ms: bad }];
    const x = (time: number) => played(steps, time).poses[0]!.x;
    assert.equal(x(250), 0);
    assert.equal(x(250 + 150), 12.5);
    assert.equal(x(250 + 600 + 249), 100);
    assert.equal(played(steps, 250 + 600 + 250 + 599).done, false);
    assert.equal(played(steps, 250 + 600 + 250 + 600).done, true);
  }
});

test('A step of no milliseconds is there at once, and one step alone never plays', () => {
  const steps: Step[] = [{ marks: at(0), rest: 0 }, { marks: at(100), ms: 0, rest: 100 }, { marks: at(200), ms: 0 }];
  assert.equal(played(steps, 0).poses[0]!.x, 100);
  assert.equal(played(steps, 99).done, false);
  assert.deepEqual(played(steps, 100), { poses: still(at(200)), done: true });
  assert.deepEqual(played([{ marks: at(7) }], 0), { poses: still(at(7)), done: true });
  assert.deepEqual(played([], 0), { poses: [], done: true });
});
