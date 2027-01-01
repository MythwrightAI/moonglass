// An app's own colours, each with a name (moonglass-450, decision 0236), pure. What uses a colour holds its id and never
// its name, so a new name breaks nothing and a new colour reaches everything. An app answers each change of a
// `SwatchList` with a line of its own from here: every function gives a new list, and the very same one where nothing
// changes, so that a `History` makes no step of it.

import { alphaKept, hexOf, readColourAlpha } from './field.ts';

/** A colour an app gives a name. */
export interface NamedColour {
  /** What everything that uses it holds. */
  id: string;
  name: string;
  /** The colour, as the app holds it: hex or `rgb()`. */
  value: string;
  /** How often it is used; null or left out where the app does not know. */
  uses?: number | null;
}

/** What a new colour begins with where none is chosen: a middle grey. */
export const MIDDLE_GREY = '#808080';

/** The colour an id stands for; null where there is none (it was taken away, or the id is none). */
export function namedColour(colours: readonly NamedColour[], id: string | null | undefined): NamedColour | null {
  return colours.find((one) => one.id === id) ?? null;
}

/** How often each id stands in `ids`: what every thing of the app's holds, in any order, with null for a thing that holds none. */
export function usesOf(ids: Iterable<string | null | undefined>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of ids) if (id !== null && id !== undefined) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

/** How often a colour is used, or null where that is not known: never 0 for not known. */
export const knownUses = ({ uses }: NamedColour): number | null => (typeof uses === 'number' && Number.isFinite(uses) ? uses : null);

const asCompared = (name: string): string => name.trim().normalize('NFC').toLowerCase();

/** Whether no colour but `own` has this name; spaces at its ends and capitals make no difference. */
export function nameFree(colours: readonly NamedColour[], name: string, own?: string): boolean {
  return !colours.some((one) => one.id !== own && asCompared(one.name) === asCompared(name));
}

/** Why a name will not do, as a sentence, or null where it will; `own` is the colour being renamed. */
export function nameRefused(colours: readonly NamedColour[], name: string, own?: string): string | null {
  if (!name.trim()) return 'A colour needs a name: write one.';
  return nameFree(colours, name, own) ? null : `There is a colour called “${name.trim()}” already: choose another name.`;
}

/** Whether two colours are one, however each is written; what cannot be read is compared as it stands. */
export function sameColour(a: string, b: string): boolean {
  const [one, other] = [readColourAlpha(a), readColourAlpha(b)];
  if (!one || !other) return a === b;
  return hexOf(one.rgb) === hexOf(other.rgb) && alphaKept(one.a) === alphaKept(other.a);
}

/** What a picker offers: a colour with a name, or a bare one. */
export type OfferedColour = string | NamedColour;

/** What is offered, the named ones apart from the bare ones, each in the order given. */
export const offeredColours = (offered: readonly OfferedColour[]): { named: NamedColour[]; bare: string[] } => ({
  named: offered.filter((one): one is NamedColour => typeof one !== 'string'),
  bare: offered.filter((one): one is string => typeof one === 'string'),
});

/** The named colour a value is tied to by its id, among what is offered; null for no tie, or one to a colour that is gone. */
export const tiedTo = (offered: readonly OfferedColour[] | undefined, id: string | null | undefined): NamedColour | null => (offered && id ? namedColour(offeredColours(offered).named, id) : null);

const withOne = (colours: readonly NamedColour[], id: string, set: Partial<NamedColour>): readonly NamedColour[] => {
  const one = namedColour(colours, id);
  if (!one || Object.entries(set).every(([key, to]) => one[key as keyof NamedColour] === to)) return colours;
  return colours.map((each) => (each.id === id ? { ...each, ...set } : each));
};

/** The list with one of them another colour. */
export const colourChanged = (colours: readonly NamedColour[], id: string, value: string): readonly NamedColour[] => withOne(colours, id, { value });

/** The list with one of them called something else. */
export const colourRenamed = (colours: readonly NamedColour[], id: string, name: string): readonly NamedColour[] => withOne(colours, id, { name: name.trim() });

/** The list with one more at its end; the same list where its id is there already. */
export const colourAdded = (colours: readonly NamedColour[], colour: NamedColour): readonly NamedColour[] => (namedColour(colours, colour.id) ? colours : [...colours, colour]);

/** The list without one of them. */
export const colourRemoved = (colours: readonly NamedColour[], id: string): readonly NamedColour[] => (namedColour(colours, id) ? colours.filter((one) => one.id !== id) : colours);

/** The list in the order of `ids`; any they do not name (added meanwhile) stands after them, in the order it had. */
export function coloursOrdered(colours: readonly NamedColour[], ids: readonly string[]): readonly NamedColour[] {
  const named = [...new Set(ids)].flatMap((id) => namedColour(colours, id) ?? []);
  const next = [...named, ...colours.filter((one) => !named.includes(one))];
  return next.every((one, i) => one === colours[i]) ? colours : next;
}
