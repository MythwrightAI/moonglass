import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphNode } from '../src/core/graph.ts';
import { GraphPictures, type PictureFrame } from '../src/preact/graphpictures.ts';

const mark = (x: number) => ({ kind: 'circle', key: 'a', x, y: 0, size: 10, words: 'A' }) as const;
const pump: GraphNode = { id: 'pump', label: 'Pump', picture: { steps: [{ marks: [mark(0)] }, { marks: [mark(9)] }] } };
const frame = (more: Partial<PictureFrame>): PictureFrame => ({ time: 0, width: 800, height: 600, ratio: 1, size: { width: 160, height: 96 }, read: () => '', least: 12, chosen: null, arrived: true, moving: true, node: undefined, ...more });

test('a chosen thing that is not in the source asks for no frame, and is not waited for once the view is a person’s', () => {
  const pictures = new GraphPictures();
  pictures.choose('late');
  pictures.begin(frame({ chosen: 'late', arrived: false }));
  assert.equal(pictures.going(), false, 'the view has still to go there');
  pictures.begin(frame({ chosen: 'late' }));
  assert.equal(pictures.going(), false, 'the person has moved the view');
});

test('a choice the app has yet to hand back is still waited for', () => {
  const pictures = new GraphPictures();
  pictures.choose('pump');
  pictures.begin(frame({ chosen: null }));
  assert.equal(pictures.going(), false);
  pictures.begin(frame({ chosen: 'pump', node: pump }));
  assert.equal(pictures.going(), true);
});
