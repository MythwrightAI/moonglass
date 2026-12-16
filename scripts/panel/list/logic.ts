// What the panel decides, as plain functions of plain values, so that a test can hold it with no page at all.

export interface Thing {
  id: string;
  name: string;
  place: string;
  /** It stops work, rather than can wait. */
  bad: boolean;
  /** Hours it has been open. */
  hours: number;
  notes: string;
}

/** What stops work first, then what has been open the longest. */
export const worstFirst = (things: readonly Thing[]): Thing[] => [...things].sort((a, b) => Number(b.bad) - Number(a.bad) || b.hours - a.hours);

/** Every place something is open at, once, in order. */
export const placesOf = (things: readonly Thing[]): string[] => [...new Set(things.map((one) => one.place))].sort();

/** How long it has been open, as a person says it. */
export function saidOf({ hours }: Thing): string {
  if (hours < 1) return 'just now';
  if (hours < 24) return `${Math.round(hours)} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? '1 day' : `${days} days`;
}
