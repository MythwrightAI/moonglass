import type { FoundOffer } from 'moonglass/core/offers.ts';
import { useEffect, useState } from 'preact/hooks';
import { CalendarView, Cards, FigureTable, FindOffers } from 'moonglass/preact/index.ts';

const OFFERS: FoundOffer[] = [];
export const Grants = () => <FigureTable label="Grants" columns={[]} rows={[]} />; // asks a-list-in-hand-says-it-was-read: line; asks figures-fit: person; asks alternate-table-rows: person
export const Offers = () => <FindOffers label="Tools" offers={OFFERS} onChoose={() => {}} onClose={() => {}} />; // asks a-list-in-hand-says-it-was-read: line
export const Pictures = () => <Cards shown={[]} fields={[]} title={undefined} label="Pictures" />; // asks a-list-in-hand-says-it-was-read: line
export const Days = () => <CalendarView shown={[]} date={undefined} title={undefined} label="Days" />; // asks a-list-in-hand-says-it-was-read: line; asks slipped-press-open: person

export function Runs() {
  const [runs, setRuns] = useState<Record<string, unknown>[]>([]);
  useEffect(() => void fetch('/runs').then(async (said) => setRuns((await said.json()) as Record<string, unknown>[])), []);
  return <FigureTable label="Runs" columns={[]} rows={runs} />; // asks a-list-in-hand-says-it-was-read: person; asks figures-fit: person; asks alternate-table-rows: person
}
