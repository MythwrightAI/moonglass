import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorSpaceFor, tookSpace } from '../src/gpu/colorspace.ts';

test('a canvas is drawn in sRGB unless display-p3 is asked for, or the screen is wide and its space asked for', () => {
  assert.equal(colorSpaceFor(undefined, true), 'srgb');
  assert.equal(colorSpaceFor('srgb', true), 'srgb');
  assert.equal(colorSpaceFor('display-p3', false), 'display-p3');
  assert.equal(colorSpaceFor('screen', true), 'display-p3');
  assert.equal(colorSpaceFor('screen', false), 'srgb');
});

test('what a context says it took is one the kit knows', () => {
  assert.equal(tookSpace('display-p3'), 'display-p3');
  assert.equal(tookSpace('srgb'), 'srgb');
  assert.equal(tookSpace(undefined), 'srgb');
  assert.equal(tookSpace('rec2020'), 'srgb');
});
