import type { Shown } from 'moonglass/core/views.ts';
import { Cards } from 'moonglass/preact/index.ts';

const CARS: Shown[] = [{ row: { name: 'Estate' }, at: 0 }];
export const Picking = () => <Cards shown={CARS} fields={[]} title={undefined} label="Cars" onPick={() => {}} />; // asks cards-have-a-key: person; asks a-list-in-hand-says-it-was-read: line
export const Shown_ = () => <Cards shown={CARS} fields={[]} title={undefined} label="Cars" />; // asks a-list-in-hand-says-it-was-read: line
