// The panel's sample data: ordinary, and awkward where real data is (a long name, a long stay).

import type { Thing } from './logic.ts';

export const THINGS: Thing[] = [
  { id: 'label', name: 'Labels smudge on the wide boxes', place: 'Line 1', bad: false, hours: 30, notes: 'Only on the wide ones. The roller was cleaned once and it came back.' },
  { id: 'guard', name: 'The guard door on the second press does not latch', place: 'Line 2', bad: true, hours: 6, notes: 'Locked out and tagged. The latch is ordered.' },
  { id: 'leak', name: 'Coolant leak under the mill', place: 'Line 1', bad: true, hours: 2, notes: 'A tray is under it. Empty it each hour.' },
  { id: 'lamp', name: 'Lamp out', place: 'Line 2', bad: false, hours: 1, notes: 'Over the desk.' },
];

export const REFUSED = 'It is locked out until 07:30: ask the fitter first.';
