// Columns that stay while the rest are scrolled sideways (moonglass-107): a view is frozen up to a column, and that one and
// those before it stay at the left. Pure: which they are, how many the room lets stay, and where each stands.

/** How many of the first columns stay: up to the one named, that one with them; none where it is not among them. */
export function frozenUpTo(fields: readonly { id: string }[], id: string | null | undefined): number {
  return id ? fields.findIndex((one) => one.id === id) + 1 : 0;
}

/**
 * How many of them the room lets stay: all that are asked for, less those that would leave under a third of the box, and
 * under 120 px, for the rest. In a narrow panel a table frozen far along is so scrolled like any other.
 */
export function columnsHeld(widths: readonly number[], frozen: number, numbers: number, room: number): number {
  const most = room - Math.max(120, room / 3);
  let [held, px] = [0, numbers];
  while (held < Math.min(frozen, widths.length) && px + widths[held]! <= most) px += widths[held++]!;
  return held;
}

/** Where each of those stands from the left, the numbers' column before them, and after the last where the rest begin. */
export function heldLefts(widths: readonly number[], held: number, numbers: number): number[] {
  return Array.from({ length: held + 1 }, (_, n) => numbers + widths.slice(0, n).reduce((sum, one) => sum + one, 0));
}
