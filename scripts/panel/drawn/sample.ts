// The panel's sample data: ordinary, and awkward where real data is (one at the very top, two close together).

import type { Point } from './logic.ts';

export const LINE: Point[] = [
  { at: 0, value: 5 },
  { at: 6, value: 20 },
  { at: 9, value: 100 },
  { at: 17, value: 85 },
  { at: 19, value: 30 },
  { at: 24, value: 5 },
];

export const REFUSED = 'The plan is locked until tomorrow morning.';
