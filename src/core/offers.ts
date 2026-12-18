// A find box over a grouped list of offers (gap 148), as Mythwright's + of a channel's tools panel: what can be added,
// each under the quiet head of its group, narrowed as words are typed. Pure: the narrowing and the walk along them.

/** One thing offered: what it is called, where it is (a second line in the faint ink), its group and its mark. */
export interface FoundOffer {
  id: string;
  title: string;
  where?: string;
  /** A group's id; the offers of one group stand together under its head, in the order they are given. */
  group: string;
  /** A glyph of the kit's by name, for the mark before it. */
  mark?: string;
  /** Words at its end in the faint ink (Mythwright's "opens in a tab"). */
  hint?: string;
}

/** The offers whose title or where has every word typed, in the order given; all of them where nothing is typed. */
export function offersFound(offers: readonly FoundOffer[], typed: string): FoundOffer[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...offers];
  return offers.filter((one) => {
    const said = `${one.title} ${one.where ?? ''}`.toLowerCase();
    return words.every((word) => said.includes(word));
  });
}

/** The offers laid in their groups, the groups in the order the first of each comes, each offer's place among them all. */
export function offersGrouped(offers: readonly FoundOffer[]): FoundOffer[] {
  const order: string[] = [];
  for (const one of offers) if (!order.includes(one.group)) order.push(one.group);
  return order.flatMap((group) => offers.filter((one) => one.group === group));
}

/** Where ↑ and ↓ go along `count` offers from `at` (−1 for none lit), round the ends; nowhere where there are none. */
export function offerStep(count: number, at: number, by: 1 | -1): number {
  if (!count) return 0;
  return at < 0 ? (by > 0 ? 0 : count - 1) : (at + by + count) % count;
}
