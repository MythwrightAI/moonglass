import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRAWER_LEAST, drawerDragged, drawerEdge, drawerKeyed, drawerSize } from '../src/core/viewdrawer.ts';

test('a drawer stands at the edge asked for, and in a narrow room comes up from the bottom', () => {
  assert.equal(drawerEdge('right', 1200), 'right');
  assert.equal(drawerEdge('right', 420), 'bottom');
  assert.equal(drawerEdge('left', 420), 'bottom');
  assert.equal(drawerEdge('top', 420), 'top');
  assert.equal(drawerEdge('right', 0), 'right', 'a room not measured yet is no narrow one');
});

test('its size is kept between the least and what leaves some of the view in sight', () => {
  assert.equal(drawerSize(380, 1000), 380);
  assert.equal(drawerSize(100, 1000), DRAWER_LEAST);
  assert.equal(drawerSize(5000, 1000), 850);
  assert.equal(drawerSize(380, 200), 170, 'a room smaller than the least decides');
});

test('dragged or moved by the arrows it grows away from its edge', () => {
  assert.equal(drawerDragged('right', 380, -40), 420);
  assert.equal(drawerDragged('left', 380, 40), 420);
  assert.equal(drawerDragged('bottom', 300, 40), 260);
  assert.equal(drawerKeyed('right', 380, 'ArrowLeft', false), 396);
  assert.equal(drawerKeyed('right', 380, 'ArrowRight', true), 316);
  assert.equal(drawerKeyed('bottom', 300, 'ArrowUp', false), 316);
  assert.equal(drawerKeyed('right', 380, 'ArrowUp', false), null);
});
