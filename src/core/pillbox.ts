// A box of pills (gap 119), as plain values: everything there is to choose from in the order it is kept, and which of
// them are chosen. What is chosen is said in the options' order, so putting the options in another order is how the
// order of what is chosen is changed; one let go is kept, to be chosen again. Typing narrows the options, and where the
// box makes them, a word that is none of them is offered to be made, after the rest (`preact/pillbox.tsx` draws).

import { moveItem } from './drag.ts';

export interface Pills {
  /** Everything there is to choose from, in the order it is kept. */
  options: readonly string[];
  /** Which of them are chosen. */
  chosen: readonly string[];
}

const has = (items: readonly string[], item: string) => items.includes(item);

/** Starts with these chosen, in their order; what else there is comes after them. */
export function pillsBegun(chosen: readonly string[], others: readonly string[] = []): Pills {
  return { options: [...chosen, ...others.filter((one) => !has(chosen, one))], chosen: [...chosen] };
}

/** What is chosen, in the options' order. */
export function pillsChosen(pills: Pills): string[] {
  return pills.options.filter((one) => has(pills.chosen, one));
}

/** Chooses one not chosen, and lets one chosen go. */
export function pillToggled(pills: Pills, item: string): Pills {
  return { options: pills.options, chosen: has(pills.chosen, item) ? pills.chosen.filter((one) => one !== item) : [...pills.chosen, item] };
}

/** What typing this would make: nothing where it is empty or is an option already. */
export function pillMaking(pills: Pills, typed: string): string | null {
  const text = typed.trim();
  return text === '' || has(pills.options, text) ? null : text;
}

/** Chooses what was typed: the option of that name, or one made of it after the rest. */
export function pillAdded(pills: Pills, typed: string): Pills {
  const text = typed.trim();
  if (text === '') return pills;
  if (has(pills.options, text)) return has(pills.chosen, text) ? pills : pillToggled(pills, text);
  return { options: [...pills.options, text], chosen: [...pills.chosen, text] };
}

/**
 * What stands typed chosen as it is written (moonglass-230): the option of that name, in any case; or one made of it where the box makes
 * them. Null where there is none of that name: never one that only holds the words, which nobody picked.
 */
export function pillsTyped(pills: Pills, typed: string, makes: boolean): Pills | null {
  const text = typed.trim();
  const named = has(pills.options, text) ? text : pills.options.find((one) => one.toLowerCase() === text.toLowerCase());
  return named !== undefined ? pillAdded(pills, named) : makes ? pillAdded(pills, text) : null;
}

/** The option at one place put at another, those between moving along. */
export function pillMoved(pills: Pills, from: number, to: number): Pills {
  if (from < 0 || from >= pills.options.length || from === to) return pills;
  return { options: moveItem(pills.options, from, to), chosen: pills.chosen };
}

/** The options what was typed is found in, without regard to case; every one where nothing is typed. */
export function pillsMatching(pills: Pills, typed: string): string[] {
  const text = typed.trim().toLowerCase();
  return text === '' ? [...pills.options] : pills.options.filter((one) => one.toLowerCase().includes(text));
}

/**
 * The options as they are offered now, where the app's list changed while the box was open: one new goes after the
 * rest, one no longer offered is let go unless it is chosen, and what was chosen and the order stay.
 */
export function pillsOffered(pills: Pills, others: readonly string[]): Pills {
  const kept = pills.options.filter((one) => has(pills.chosen, one) || has(others, one));
  return { options: [...kept, ...others.filter((one) => !has(kept, one))], chosen: pills.chosen };
}
