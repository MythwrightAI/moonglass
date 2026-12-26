import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changes, picture, along, type Mark } from '../src/core/scene.ts';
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
