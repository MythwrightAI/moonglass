import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centreOf, clipped, fitInRoom, insetsOf, intoRoom, keptRoom, roomFrom, roomText, underlay } from '../src/core/room.ts';
import { fitBox, zoomAbout } from '../src/core/navigate.ts';
import { optionsOf } from '../src/core/templates.ts';
import { imageInfo } from '../src/templates/image/info.ts';
import { KIT_TOKENS } from '../src/core/tokens.ts';

const dock = { x: 40, y: 60, width: 1000, height: 700 };

test("the main group's body covers the whole dock, placed in the group's own coordinates", () => {
  const group = { x: 340, y: 60, width: 400, height: 400 };
  const { body, room } = underlay(dock, group, 92);
  assert.deepEqual(body, { x: -300, y: 0, width: 1000, height: 700 });
  assert.deepEqual(room, { x: 300, y: 32, width: 400, height: 368 }, 'the room is the group under its strip, in the body');
});

test('a group with no strip has the whole of itself as the room', () => {
  const { room } = underlay(dock, { x: 40, y: 60, width: 600, height: 700 });
  assert.deepEqual(room, { x: 0, y: 0, width: 600, height: 700 });
});

test('a room is never outside the body nor negative', () => {
  assert.deepEqual(clipped({ x: -20, y: 10, width: 50, height: 900 }, 100, 200), { x: 0, y: 10, width: 30, height: 190 });
  assert.deepEqual(clipped({ x: 120, y: 10, width: 50, height: 20 }, 100, 200), { x: 100, y: 10, width: 0, height: 20 });
});

test("a room's insets are what the CSS variables say", () => {
  assert.deepEqual(insetsOf({ x: 300, y: 32, width: 400, height: 368 }, 1000, 700), { left: 300, top: 32, right: 300, bottom: 300 });
});

test('the room fitted into is kept while the panels move, and taken again when the whole dock changes size', () => {
  const first = keptRoom(null, { x: 0, y: 0, width: 600, height: 400 }, 1000, 700);
  const moved = keptRoom(first, { x: 0, y: 0, width: 400, height: 300 }, 1000, 700);
  assert.equal(moved, first, 'a panel resized keeps the room');
  const resized = keptRoom(moved, { x: 0, y: 0, width: 500, height: 300 }, 1200, 700);
  assert.deepEqual(resized.room, { x: 0, y: 0, width: 500, height: 300 });
  const empty = keptRoom(null, { x: 0, y: 0, width: 0, height: 0 }, 1000, 700);
  assert.deepEqual(keptRoom(empty, { x: 0, y: 0, width: 300, height: 200 }, 1000, 700).room.width, 300, 'a room of nothing is not kept');
});

test('a room written on the body is read back, and anything else is the whole', () => {
  const room = { x: 12.5, y: 30, width: 400, height: 300 };
  assert.deepEqual(roomFrom(roomText(room), 1000, 700), room);
  assert.deepEqual(roomFrom(undefined, 1000, 700), { x: 0, y: 0, width: 1000, height: 700 });
  assert.deepEqual(roomFrom('1 2 three 4', 1000, 700), { x: 0, y: 0, width: 1000, height: 700 });
});

test('a fit into a room shows the box whole and centred in the room, not in the surface', () => {
  const room = { x: 300, y: 32, width: 400, height: 368 };
  const box = { x: 0, y: 0, width: 1600, height: 1000 };
  const view = fitInRoom(box, room, 24);
  const plain = fitBox(box, room.width, room.height, 24);
  assert.equal(view.scale, plain.scale);
  const centre = centreOf(view, room);
  assert.ok(Math.abs(centre.x - 800) < 1e-9 && Math.abs(centre.y - 500) < 1e-9, 'the box is centred in the room');
  const left = (box.x - view.x) * view.scale;
  assert.ok(left >= room.x + 24 - 1e-9, 'the box starts inside the room');
});

test('a zoom about the middle of the room keeps the point at its centre', () => {
  const room = { x: 300, y: 32, width: 400, height: 368 };
  const view = { x: -100, y: 40, scale: 0.5 };
  const before = centreOf(view, room);
  const after = centreOf(zoomAbout(view, 2, { x: room.x + room.width / 2, y: room.y + room.height / 2 }), room);
  assert.ok(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
});

test('a thing chosen under a panel is scrolled into the room, its scale kept; one already in it moves nothing', () => {
  const room = { x: 300, y: 0, width: 400, height: 400 };
  const view = { x: 0, y: 0, scale: 1 };
  const inside = { x: 400, y: 100, width: 50, height: 50 };
  assert.equal(intoRoom(view, inside, room), view);
  const under = { x: 100, y: 100, width: 50, height: 50 };
  const moved = intoRoom(view, under, room);
  assert.equal(moved.scale, 1);
  assert.equal((under.x - moved.x) * moved.scale, room.x + 16, 'it stands just inside the room');
  const wide = { x: 0, y: 100, width: 800, height: 50 };
  const centred = intoRoom(view, wide, room);
  assert.equal((wide.x - centred.x) * centred.scale + 400, room.x + room.width / 2, 'one wider than the room is centred in it');
});

test("a template's panels lie over its main viewport unless it says beside; anything else is refused in a sentence", () => {
  assert.equal(optionsOf(imageInfo).options.viewport, 'over');
  assert.equal(imageInfo.main, 'canvas');
  assert.equal(optionsOf(imageInfo, { viewport: 'beside' }).options.viewport, 'beside');
  const wrong = optionsOf(imageInfo, { viewport: 'under' });
  assert.equal(wrong.options.viewport, 'over');
  assert.match(wrong.problems[0]!, /"viewport" is over .* or beside/);
});

test('the viewport token is over by default, or beside', () => {
  const token = KIT_TOKENS.find((one) => one.id === 'viewport');
  assert.ok(token && token.kind === 'choice');
  assert.equal(token.init, 'over');
  assert.deepEqual(token.kind === 'choice' && token.choices, ['over', 'beside']);
});
