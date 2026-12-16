// A map of places (moonglass-165).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { degreeSaid, degreesSaid, namesClear, fitPlaces, graticuleStep, placeAt, placeIn, placeToward, project, tileZoom, tilesFor, unproject, WORLD } from '../src/core/map.ts';

const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) <= by;
const PLACES = [
  { id: 'lisbon', at: [38.72, -9.14] as const, name: 'Lisbon' },
  { id: 'paris', at: [48.86, 2.35] as const, name: 'Paris' },
  { id: 'berlin', at: [52.52, 13.4] as const, name: 'Berlin' },
  { id: 'rome', at: [41.9, 12.5] as const, name: 'Rome' },
];

test('a place stands on the square world, and back again', () => {
  assert.deepEqual(project([0, 0]), { x: 128, y: 128 });
  assert.ok(near(project([0, 180]).x, WORLD) && near(project([85.05112878, 0]).y, 0, 1e-4));
  const [lat, lon] = unproject(project([48.86, 2.35]));
  assert.ok(near(lat, 48.86) && near(lon, 2.35));
  // Past the world's top, its top.
  assert.ok(near(project([89, 0]).y, 0, 1e-4));
});

test('tiles are of the whole zoom at or under the view\'s, and only those it needs', () => {
  assert.equal(tileZoom(1), 0);
  assert.equal(tileZoom(5.9), 2);
  assert.equal(tileZoom(2 ** 22, 19), 19);
  const tiles = tilesFor({ x: 0, y: 0, scale: 2 }, 512, 512);
  assert.deepEqual(tiles.map((one) => `${one.z}/${one.x}/${one.y}@${one.left},${one.top}`), ['1/0/0@0,0', '1/1/0@256,0', '1/0/1@0,256', '1/1/1@256,256']);
  // East of the world it begins again; none past its foot.
  const east = tilesFor({ x: 200, y: 100, scale: 1 }, 200, 400);
  assert.deepEqual(east.map((one) => `${one.x}/${one.y}`), ['0/0', '0/0']);
});

test('a view fits every place inside its margin', () => {
  const view = fitPlaces(PLACES, 600, 400);
  for (const one of PLACES) {
    const at = placeIn(view, one.at);
    assert.ok(at.x >= 39 && at.x <= 561 && at.y >= 39 && at.y <= 361, `${one.id} ${JSON.stringify(at)}`);
  }
  assert.equal(fitPlaces([], 512, 512).scale, 2);
});

test('the nearest place within reach of a point is found, and none further', () => {
  const view = fitPlaces(PLACES, 600, 400);
  const paris = placeIn(view, PLACES[1]!.at);
  assert.equal(placeAt(view, PLACES, paris.x + 5, paris.y - 5)?.id, 'paris');
  assert.equal(placeAt(view, PLACES, paris.x + 50, paris.y), null);
});

test('the arrows go to the nearest place that way', () => {
  assert.equal(placeToward(PLACES, PLACES[0]!, 'ArrowRight')?.id, 'rome');
  assert.equal(placeToward(PLACES, PLACES[3]!, 'ArrowUp')?.id, 'berlin');
  assert.equal(placeToward(PLACES, PLACES[2]!, 'ArrowRight'), null);
  assert.equal(placeToward(PLACES, PLACES[2]!, 'a'), null);
});

test('lines of latitude and longitude are round degrees about 120 pixels apart', () => {
  assert.equal(graticuleStep(1), 30);
  assert.equal(graticuleStep(4), 30);
  assert.equal(graticuleStep(64), 5);
  assert.equal(graticuleStep(2 ** 14), 0.02);
});

test('a place is said in degrees north or south and east or west', () => {
  assert.equal(degreesSaid([38.72, -9.14]), '38.72° N, 9.14° W');
  assert.equal(degreesSaid([-33.87, 151.21]), '33.87° S, 151.21° E');
});

test('names are written beside marks only where each stands clear of the rest and inside the view', () => {
  const marks = [
    { x: 100, y: 100, name: 'Paris' },
    { x: 110, y: 104, name: 'Lyon' },
    { x: 100, y: 200, name: 'Milan' },
    { x: 580, y: 300, name: 'Vienna' },
  ];
  // Lyon's mark stands in Paris's name, which is left out; Lyon's own is clear. Vienna's would leave the view.
  assert.deepEqual(namesClear(marks, 600, 400), [1, 2]);
  assert.deepEqual(namesClear([marks[0]!, marks[2]!], 600, 400), [0, 1]);
});

test('a line of latitude or longitude is written with its side of the world', () => {
  assert.equal(degreeSaid(45, 'lat'), '45° N');
  assert.equal(degreeSaid(-10, 'lon'), '10° W');
  assert.equal(degreeSaid(0, 'lon'), '0°');
  assert.equal(degreeSaid(2.5, 'lon'), '2.5° E');
});
