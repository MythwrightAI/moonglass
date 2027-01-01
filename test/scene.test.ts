import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bending, changes, picture, along, eased, placesOf, played, type Mark, type Step } from '../src/core/scene.ts';
import { lookOf, stageProblems } from '../src/core/simstage.ts';
import { fittedIn } from '../src/core/stagepicks.ts';
import { paintScene, smallestText } from '../src/preact/scenepaint.ts';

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
const seen = (poses: ReturnType<typeof still>) => poses.filter(p => p.alpha)
  .map(p => [p.key, p.x, p.y, p.size, p.angle, p.alpha]);

const whole: Mark = { key:'whole', kind:'box', x:100, y:300, size:90, angle:1, words:'Whole' };
const parts: Mark[] = [100, 300, 500].map((y, i) =>
  ({ key:'part'+i, kind:'circle', from:'whole', x:700, y, size:30, words:'Part '+i }));

test('One shape becomes three: each begins as the one is seen, not faded, and the one that is gone is not drawn', () => {
  const move = changes(still([whole]), parts);
  assert.equal(move.moving, true);
  assert.deepEqual(seen(picture(move, 0)), parts.map(p => [p.key, 100, 300, 90, 1, 1]));
  assert.deepEqual(seen(picture(move, .5)),
    [['part0',400,200,60,.5,1], ['part1',400,300,60,.5,1], ['part2',400,400,60,.5,1]]);
  assert.deepEqual(picture(move, 1), still(parts));
});

test('Out of one that is itself only half to be seen, or no more, it begins as strong as that one', () => {
  const half = picture(changes([], [whole]), .5);
  assert.deepEqual(seen(picture(changes(half, parts), 0)).map(p => p[5]), [.5,.5,.5]);
  assert.deepEqual(picture(changes(half, parts), 1), still(parts));
  // One more, once the whole has become the first and is kept unseen.
  const away = picture(changes(still([whole]), [parts[0]!]), .5);
  const more = changes(away, [parts[0]!, parts[1]!]);
  assert.equal(picture(more, 0).find(p => p.key === 'part1')!.alpha, 0);
  assert.equal(picture(more, .5).find(p => p.key === 'part1')!.alpha, .5);
});

test('One that stays may have others come out of it', () => {
  const move = changes(still([whole]), [whole, parts[0]!]);
  assert.deepEqual(seen(picture(move, 0)), [['whole',100,300,90,1,1], ['part0',100,300,90,1,1]]);
});

test('As they leave they go back into the one they name, which is there at the end', () => {
  const move = changes(still(parts), [whole]);
  assert.deepEqual(seen(picture(move, .5)),
    [['part0',400,200,60,.5,1], ['part1',400,300,60,.5,1], ['part2',400,400,60,.5,1]]);
  assert.deepEqual(seen(picture(move, .999)).map(p => [p[0], p[5]]), [['part0',1], ['part1',1], ['part2',1]]);
  assert.deepEqual(picture(move, 1), still([whole]));
  // Into one that stayed, too.
  const back = changes(still([whole, parts[0]!]), [whole]);
  assert.deepEqual(seen(picture(back, .5)), [['whole',100,300,90,1,1], ['part0',400,200,60,.5,1]]);
  assert.deepEqual(picture(back, 1), still([whole]));
});

test('Interrupted half way, each goes on from where it is seen', () => {
  const half = picture(changes(still([whole]), parts), .5);
  const back = changes(half, [whole]);
  assert.deepEqual(seen(picture(back, 0)), seen(half));
  assert.deepEqual(seen(picture(back, .5)).map(p => p.slice(0, 5)),
    [['part0',250,250,75,.75], ['part1',250,300,75,.75], ['part2',250,350,75,.75]]);
  assert.deepEqual(picture(back, 1), still([whole]));
  // Turned round again before it is back: the parts are there already and glide on.
  const again = changes(picture(back, .5), parts);
  assert.deepEqual(seen(picture(again, 0)).map(p => p.slice(0, 5)), seen(picture(back, .5)).map(p => p.slice(0, 5)));
  assert.deepEqual(picture(again, 1), still(parts));
  // Out of one that is itself on its way: from where that one is seen.
  const moving = picture(changes(still([whole]), [{ ...whole, x:300 }]), .5);
  assert.deepEqual(seen(picture(changes(moving, [{ ...whole, x:300 }, parts[0]!]), 0))[1], ['part0',200,300,90,1,1]);
});

test('A mark whose from is unknown, its own, or a link fades in as ever, and one there already does not read it', () => {
  const link: Mark = { key:'wire', kind:'link', from:'whole', to:'whole', size:4, words:'Wire' };
  for (const from of ['nobody', 'part0', 'wire']) {
    const move = changes(still([whole, link]), [whole, link, { ...parts[0]!, from } as Mark]);
    assert.deepEqual(seen(picture(move, .5)).find(p => p[0] === 'part0'), ['part0',700,100,30,0,.5]);
    const gone = changes(picture(move, 1), [link]);
    assert.equal(picture(gone, .5).find(p => p.key === 'part0')!.alpha, .5);
    assert.equal(picture(gone, .5).find(p => p.key === 'part0')!.x, 700);
  }
  const there = changes(still([whole, { ...parts[0]!, from:undefined } as Mark]), [whole, parts[0]!]);
  assert.equal(there.moving, false);
  // A link's from is its end: the wire fades, as ever.
  assert.equal(picture(changes(still([whole, link]), [whole]), .5)[1]!.alpha, .5);
});

test('A wire to a shape that became others fades with its other end, as ever', () => {
  const end: Mark = { ...whole, key:'end', x:900 };
  const wire: Mark = { key:'wire', kind:'link', from:'whole', to:'end', size:4, words:'Wire' };
  const middle = picture(changes(still([whole, end, wire]), [end, ...parts]), .5);
  assert.equal(middle.find(p => p.key === 'wire')!.alpha, .5);
  // Both its ends are still found, and the one that became others is not drawn.
  assert.equal(middle.find(p => p.key === 'whole')!.alpha, 0);
});

test('One that others go back into, out of another itself, is there at the end and not before', () => {
  const first: Mark = { ...whole, key:'first', x:500 };
  const out = { ...whole, from:'first' } as Mark;
  const move = changes(still([first, ...parts]), [first, out]);
  assert.deepEqual(seen(picture(move, .5)).map(p => p[0]), ['first','part0','part1','part2']);
  assert.deepEqual(picture(move, 1), still([first, out]));
});

test('The settled picture depends on the last list alone, with from and without', () => {
  const plain = parts.map(p => ({ ...p, from:undefined })) as Mark[];
  const end = picture(changes(still([whole]), parts), 1);
  assert.deepEqual(end.map(({ mark, ...p }) => p), still(plain).map(({ mark, ...p }) => p));
  assert.equal(changes(end, parts).moving, false);
});

test('An angle stays, glides by the number itself, and a turned scene is at rest', () => {
  const hand: Mark = { key:'hand', kind:'bar', x:500, y:300, size:200, height:8, angle:.5, words:'Hand' };
  const before = still([hand]);
  assert.equal(before[0]!.angle, .5);
  assert.equal(changes(before, [hand]).moving, false);
  const turn = changes(before, [{ ...hand, angle:.5 + Math.PI*2 }]);
  assert.equal(turn.moving, true);
  assert.equal(picture(turn, .5)[0]!.angle, .5 + Math.PI);
  assert.equal(picture(turn, 1)[0]!.angle, .5 + Math.PI*2);
  const backwards = changes(before, [{ ...hand, angle:-1.5 }]);
  assert.equal(picture(backwards, .5)[0]!.angle, -.5);
  assert.equal(picture(backwards, .25, 'in')[0]!.angle, .5 - 2/16);
  // Leaving, it stays turned as it fades.
  assert.equal(picture(changes(before, []), .5)[0]!.angle, .5);
});

test('A spin turns once on top of the angle and ends at it', () => {
  const hand: Mark = { key:'hand', kind:'bar', x:500, y:300, size:200, angle:1, words:'Hand' };
  const move = changes(still([hand]), [{ ...hand, angle:2, effect:'spin' }]);
  assert.equal(picture(move, .5)[0]!.angle, 1.5 + Math.PI);
  assert.equal(picture(move, 1)[0]!.angle, 2);
  assert.equal(changes(picture(move, 1), [{ ...hand, angle:2, effect:'spin' }]).moving, false);
});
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

test('A picture of steps plays one shape out of another too', () => {
  const poses = played([{ marks: [whole], rest: 0 }, { marks: parts, ms: 200, ease: 'linear' }], 100).poses;
  assert.deepEqual(seen(poses).map(p => p.slice(0, 3)), [['part0',400,200], ['part1',400,300], ['part2',400,400]]);
});

test('A step of no milliseconds is there at once, and one step alone never plays', () => {
  const steps: Step[] = [{ marks: at(0), rest: 0 }, { marks: at(100), ms: 0, rest: 100 }, { marks: at(200), ms: 0 }];
  assert.equal(played(steps, 0).poses[0]!.x, 100);
  assert.equal(played(steps, 99).done, false);
  assert.deepEqual(played(steps, 100), { poses: still(at(200)), done: true });
  assert.deepEqual(played([{ marks: at(7) }], 0), { poses: still(at(7)), done: true });
  assert.deepEqual(played([], 0), { poses: [], done: true });
});

const wide = (text: string, size: number) => text.length * size * .6;
const placed = (poses: ReturnType<typeof still>) =>
  placesOf(poses, wide).map(p => [p.id, p.box.x, p.box.y, p.box.width, p.box.height, p.angle]);

test('A mark half way through a glide is found half way, and one that comes out of another where it is seen', () => {
  const half = picture(changes(still([whole]), [{ ...whole, x:300 }]), .5);
  assert.deepEqual(placed(half), [['whole',155,255,90,90,1]]);
  assert.equal(placesOf(half, wide)[0]!.name, 'Whole');
  assert.deepEqual(placed(picture(changes(still([whole]), parts), .5))[0], ['part0',370,170,60,60,0]);
});

test('A dot is found where it is on its bent link, and a link has no place', () => {
  const marks: Mark[] = [a, b, { key:'wire', kind:'link', from:'a', to:'b', route:'step', size:2, words:'Wire' },
    { key:'d', kind:'dot', link:'wire', at:.5, size:4, words:'Packet' },
    { key:'lost', kind:'dot', link:'none', at:.5, size:4, words:'Lost' }];
  assert.deepEqual(placed(still(marks)).map(p => p.slice(0, 5)),
    [['a',-5,-5,10,10], ['b',95,45,10,10], ['d',48,23,4,4]]);
});

test('A mark that is leaving has no place, also where it goes back into another or the glide is interrupted', () => {
  const ids = (poses: ReturnType<typeof still>) => placed(poses).map(p => p[0]);
  const going = picture(changes(still([a, b]), [a]), .5);
  assert.equal(going.length, 2);
  assert.deepEqual(ids(going), ['a']);
  // The one they go back into is not to be seen until they are there.
  assert.deepEqual(ids(picture(changes(still(parts), [whole]), .5)), []);
  assert.deepEqual(ids(picture(changes(still([whole]), parts), .5)), ['part0','part1','part2']);
  assert.deepEqual(ids(picture(changes(going, [a]), .5)), ['a']);
  // Back again before it was gone, it has its place again.
  assert.deepEqual(ids(picture(changes(going, [a, b]), .5)), ['a','b']);
});

test('A box and a bar have their height, the others are as high as wide, and a text as wide as it measures', () => {
  const at = (key: 'box' | 'bar' | 'icon' | 'text' | 'circle'): Mark =>
    ({ key, kind:key, x:100, y:100, size:40, height:10, angle:2, value:'abcde', words:key });
  assert.deepEqual(placed(still([at('box'), at('bar'), at('icon'), at('text'), at('circle')])), [
    ['box',80,95,40,10,2], ['bar',80,95,40,10,2], ['icon',80,80,40,40,2], ['text',40,80,120,40,2],
    ['circle',80,80,40,40,0]]);
  // The painter's smallest letters, where the text's own are smaller.
  assert.deepEqual(placesOf(still([at('text')]), wide, 60)[0]!.box, { x:10, y:70, width:180, height:60 });
});

test('Every kind but a box and a bar keeps its proportions', () => {
  const marks: Mark[] = (['box','bar','icon','text','circle'] as const)
    .map(kind => ({ key:kind, kind, x:100, y:100, size:40, words:kind }));
  assert.deepEqual(placesOf(still(marks), wide).map(p => [p.id, p.even]),
    [['box',undefined], ['bar',undefined], ['icon',true], ['text',true], ['circle',true]]);
});

/** A 2D context that keeps, of everything filled, stroked or written, its middle, size and turn on the canvas. */
function recorder(width: number, height: number) {
  type Matrix = [number, number, number, number, number, number];
  const drawn: number[][] = [];
  let m: Matrix = [1,0,0,1,0,0];
  const kept: Matrix[] = [];
  let path: [number, number][] = [];
  const times = ([a,b,c,d,e,f]: Matrix, [g,h,i,j,k,l]: Matrix): Matrix =>
    [a*g+c*h, b*g+d*h, a*i+c*j, b*i+d*j, a*k+c*l+e, b*k+d*l+f];
  const draw = (points: [number, number][]) => {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), foot = Math.max(...ys);
    const x = (left+right)/2, y = (top+foot)/2;
    drawn.push([m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5], (right-left)*Math.hypot(m[0],m[1]),
      (foot-top)*Math.hypot(m[2],m[3]), Math.atan2(m[1],m[0])]);
  };
  const g = {
    canvas: { width, height }, font: '',
    resetTransform: () => { m = [1,0,0,1,0,0]; },
    setTransform: (...next: Matrix) => { m = next; },
    translate: (x: number, y: number) => { m = times(m, [1,0,0,1,x,y]); },
    rotate: (t: number) => { m = times(m, [Math.cos(t),Math.sin(t),-Math.sin(t),Math.cos(t),0,0]); },
    scale: (x: number, y: number) => { m = times(m, [x,0,0,y,0,0]); },
    save: () => { kept.push(m); },
    restore: () => { m = kept.pop()!; },
    clearRect: () => {},
    beginPath: () => { path = []; },
    moveTo: (x: number, y: number) => { path.push([x,y]); },
    lineTo: (x: number, y: number) => { path.push([x,y]); },
    arc: (x: number, y: number, r: number) => { path.push([x-r,y-r], [x+r,y+r]); },
    fill: (glyph?: unknown) => { if (!glyph) draw(path); },
    stroke: (glyph?: unknown) => { draw(glyph ? [[0,0],[24,24]] : path); },
    fillRect: (x: number, y: number, w: number, h: number) => { draw([[x,y], [x+w,y+h]]); },
    fillText: (text: string) => {
      const size = parseFloat(g.font), w = wide(text, size);
      draw([[-w/2,-size/2], [w/2,size/2]]);
    },
  };
  return { g: g as unknown as CanvasRenderingContext2D, drawn };
}

test('Where a pose is painted is where it is said to be, for every kind, at two sizes of the room', () => {
  const held = globalThis.Path2D;
  globalThis.Path2D = class {} as unknown as typeof Path2D;
  try {
    const kinds = ['circle','box','diamond','triangle','ring','bar','arc','path','icon','text'] as const;
    const marks: Mark[] = kinds.map((kind, i) => ({ key:kind, kind, x:60+i*90, y:100+i*30, size:24+i, height:10,
      angle:.4, path:'M0 0L24 24', value:'Words here', words:kind }));
    marks.push({ key:'wire', kind:'link', from:'circle', to:'text', route:'curve', size:2, words:'Wire' },
      { key:'dot', kind:'dot', link:'wire', at:.3, size:8, words:'Dot' });
    const moved = marks.map(m => 'x' in m ? { ...m, y:m.y+100 } : m);
    const poses = picture(changes(still(marks), moved), .5);
    for (const [width, height, ratio] of [[1000,600,1], [500,420,1.25]] as const) {
      const { g, drawn } = recorder(width, height);
      paintScene(g, poses, lookOf(() => ''), 12, ratio);
      const fit = fittedIn({ width:1000, height:600 }, { width, height })!;
      const places = placesOf(poses, wide, smallestText(12, ratio, fit.scale));
      assert.equal(places.length, kinds.length+1);
      // The one link is drawn first, under the rest.
      assert.equal(drawn.length, places.length+1);
      places.forEach(({ id, box, angle }, i) => {
        const said = [fit.x+(box.x+box.width/2)*fit.scale, fit.y+(box.y+box.height/2)*fit.scale,
          box.width*fit.scale, box.height*fit.scale, angle];
        said.forEach((value, at) => assert.ok(Math.abs(value-drawn[i+1]![at]!) < 1e-9,
          `${id} at ${width} by ${height}: ${said} was painted as ${drawn[i+1]}`));
      });
    }
  } finally {
    globalThis.Path2D = held;
  }
});

const arm = (path: string, more = {}): Mark => ({ key: 'arm', kind: 'path', x: 50, y: 50, size: 24, words: 'an arm', path, ...more });
test('a path that bends goes point by point with the place of what it holds, and is exactly itself at the end', () => {
  const stick = (x: number): Mark => ({ key: 'stick', kind: 'path', x, y: 0, size: 24, words: 'a stick', path: 'M0 0l4 0' });
  const [low, high] = [arm('M0 0l4 8', { bends: true }), arm('M0 0l8-4', { bends: true })];
  const move = changes(picture(changes([], [low, stick(4)]), 1), [high, stick(8)]);
  const numbers = (path: string) => path.match(/-?[\d.]+/g)!.map(Number);
  for (const at of [0, .25, .5, .9]) {
    const [bent, held] = picture(move, at);
    const [, , x] = numbers((bent!.mark as { path: string }).path);
    assert.ok(Math.abs(x! - held!.x) < .001, `at ${at} the hand is where the stick is`);
  }
  assert.equal((picture(move, 1)[0]!.mark as { path: string }).path, 'M0 0l8-4');
});
test('a path alone is enough to move, and one broken off goes on from where it was', () => {
  const first = picture(changes([], [arm('M0 0l4 8')]), 1);
  const move = changes(first, [arm('M0 0l8 0', { bends: true })]);
  assert.equal(move.moving, true);
  const back = changes(picture(move, .5), [arm('M0 0l4 8', { bends: true })]);
  assert.equal((picture(back, 0)[0]!.mark as { path: string }).path, 'M 0 0l 6 4');
});
test('a path that does not ask for it, or is written otherwise, changes at once as before', () => {
  const first = picture(changes([], [arm('M0 0l4 8')]), 1);
  assert.equal(changes(first, [arm('M0 0l8 0')]).moving, false);
  for (const other of ['M0 0L4 8', 'M0 0l4 8 1 1', 'M0 0l4 8z']) assert.equal(bending('M0 0l4 8', other), undefined, other);
  assert.equal(bending('M0 0a4 4 0 0 1 2 2', 'M0 0a4 4 0 1 0 2 2'), undefined, 'the flags of an arc have nothing between them');
  assert.equal(bending('M10.4 7.7l3.2-2.8 2.7-4.1', 'M10.4 7.7l3.2-.9 2.7-2.3')!(1), 'M 10.4 7.7l 3.2 -0.9 2.7 -2.3');
});
test('a path that bends also turns, and one that leaves keeps the outline it had got to', () => {
  const first = picture(changes([], [arm('M0 0l4 8')]), 1);
  const half = picture(changes(first, [arm('M0 0l8 0', { bends: true, angle: 1 })]), .5);
  assert.deepEqual([half[0]!.angle, (half[0]!.mark as { path: string }).path], [.5, 'M 0 0l 6 4']);
  const going = picture(changes(half, []), .5)[0]!;
  assert.deepEqual([going.leaving, (going.mark as { path: string }).path], [true, 'M 0 0l 6 4']);
});
test('a picture that plays bends at the ease of its step', () => {
  const steps: Step[] = [{ marks: [arm('M0 0l4 8')], rest: 0 }, { marks: [arm('M0 0l8 0', { bends: true })], ms: 100, ease: 'in' }];
  const path = (time: number) => (played(steps, time).poses[0]!.mark as { path: string }).path;
  assert.deepEqual([path(50), path(100)], ['M 0 0l 5 6', 'M0 0l8 0']);
});
