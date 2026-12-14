// A choice's options as Mythwright's Edit properties lists them (gap 104), pure: an option is a name with a colour and
// what it means; a name typed is taken trimmed, never empty and never one the choice has already; each colour is the
// app's, drawn in one of the kit's tag tones; an option with no colour of its own wears the tone its name comes to.

import { tagTone } from './tone.ts';

/** An option of a choice: its name, the colour chosen for it (one of the colours' ids) and what it means. */
export interface ChoiceOption {
  name: string;
  colour?: string;
  about?: string;
}

/** A colour an option may be drawn in: the app's id and name for it, and the kit's tag tone (0 to 8) it is drawn as. */
export interface OptionColour {
  id: string;
  name: string;
  tone: number;
}

/** The kit's own colours where the app gives none: its nine tones, by what they are in every look. */
export const TONE_COLOURS: readonly OptionColour[] = ['Quiet', 'Slate', 'Card', 'Good', 'Info', 'Error', 'Link', 'Dusk', 'Moss'].map((name, tone) => ({ id: String(tone), name, tone }));

/** The longest name an option may have. */
export const LONGEST_OPTION = 100;

/** A name typed for a new option: trimmed, or null where it is empty, too long or one the choice has (in any case). */
export function optionTyped(options: readonly ChoiceOption[], typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, ' ');
  if (!name || name.length > LONGEST_OPTION) return null;
  return options.some((one) => one.name.toLowerCase() === name.toLowerCase()) ? null : name;
}

/** A name typed for an option renamed: as `optionTyped`, the option's own name aside; null where nothing changes. */
export function optionRenamed(options: readonly ChoiceOption[], from: string, typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, ' ');
  if (!name || name === from || name.length > LONGEST_OPTION) return null;
  return options.some((one) => one.name !== from && one.name.toLowerCase() === name.toLowerCase()) ? null : name;
}

/** The tone an option is drawn in: its colour's, or the one its name comes to. */
export function optionTone(option: ChoiceOption, colours: readonly OptionColour[] = TONE_COLOURS): number {
  return colours.find((one) => one.id === option.colour)?.tone ?? tagTone(option.name);
}
