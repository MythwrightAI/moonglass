import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carouselStep, csvRows, fitScale, uploadSaid, viewKind, zoomStep } from '../src/core/viewers.ts';

test('a file is shown by its kind: its type first, its name where the type says nothing', () => {
  assert.equal(viewKind('car.png', 'image/png'), 'picture');
  assert.equal(viewKind('car.png', ''), 'picture');
  assert.equal(viewKind('run.webm', 'video/webm'), 'video');
  assert.equal(viewKind('horn.mp3', ''), 'audio');
  assert.equal(viewKind('spec.pdf', 'application/octet-stream'), 'pdf');
  assert.equal(viewKind('parts.csv', 'text/csv'), 'table');
  assert.equal(viewKind('notes.md', ''), 'text');
  assert.equal(viewKind('data.json', 'application/json'), 'text');
  assert.equal(viewKind('model.glb', 'model/gltf-binary'), 'other');
});

test('a CSV is read into rows: quotes hold commas, new lines and doubled quotes; a last empty line is no row', () => {
  const rows = csvRows('part,qty,note\r\nGearbox,12,"left, then ""right"""\nDoor,4,"two\nlines"\n');
  assert.deepEqual(rows, [
    ['part', 'qty', 'note'],
    ['Gearbox', '12', 'left, then "right"'],
    ['Door', '4', 'two\nlines'],
  ]);
  assert.deepEqual(csvRows('a;b\n1;2', 10, ';'), [['a', 'b'], ['1', '2']]);
  assert.equal(csvRows('a\nb\nc\nd', 2).length, 2, 'at most as many rows as asked');
  assert.deepEqual(csvRows('a,\n,b'), [['a', ''], ['', 'b']]);
});

test('a picture fits its box whole, never above 100%; zoom goes in steps and stops at the ends', () => {
  assert.equal(fitScale(2000, 1000, 800, 600), 0.4);
  assert.equal(fitScale(200, 100, 800, 600), 1);
  assert.equal(zoomStep(0.4, 1), 0.5);
  assert.equal(zoomStep(1, 1), 1.5);
  assert.equal(zoomStep(1, -1), 0.75);
  assert.equal(zoomStep(8, 1), 8);
  assert.equal(zoomStep(0.125, -1), 0.125);
});

test('the arrows go round a carousel; Home and End to its ends', () => {
  assert.equal(carouselStep(2, 'ArrowRight', 3), 0);
  assert.equal(carouselStep(0, 'ArrowLeft', 3), 2);
  assert.equal(carouselStep(1, 'End', 3), 2);
  assert.equal(carouselStep(1, 'x', 3), null);
  assert.equal(carouselStep(0, 'ArrowRight', 0), null);
});

test('how far an upload has got is said as a person reads it', () => {
  assert.equal(uploadSaid(1_258_291, 3_565_158), '1.2 MB of 3.4 MB, 35%');
  assert.equal(uploadSaid(500, 0), '500 B sent');
  assert.equal(uploadSaid(10, 10), 'Sent');
});
