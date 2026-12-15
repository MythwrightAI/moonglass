// Looks beyond their colours (decision 0061): what a look may say of its letters, how big text is, how close things
// stand and how round corners are, each a word of a few, carried over from Mythwright's client (its `looks.ts`) so a
// look said there is worn the same here. Each word comes to a value of one of the kit's layout tokens (decision 0052):
// `letters` (`--mg-font`), `size` (`--mg-size`, every size of text), `density` (`--mg-density`, the room within the
// things that are most of a page) and `round` (`--mg-round`, every corner the radius tokens draw). Heights of rows
// and controls go by size and density together (`--mg-tall`, in the stylesheet, and `rowHeight` for what is laid out
// by number). Corners stay nearly square by default (decision 0021): Mythwright's own corner is moon glass's `round`.
//
// The light variant of a look is `data-light` on the root (`applyLight`), every look the kit ships having one (0158). Pure: the words, the
// values, the refusals and the row heights, with their cases (`test/lookwords.test.ts`).

import type { Theme } from './tiers.ts';
import { THEMES } from './tiers.ts';
import type { TokenValue } from './tokens.ts';

/** What a look may say. */
export type LookSetting = 'letters' | 'size' | 'density' | 'corners';

/** What a look says, by setting; one it does not say is as usual. */
export type Look = Partial<Record<LookSetting, string>>;

/** The word for a setting that says nothing. */
export const USUAL = 'usual';

/** A word a setting may be: what it is called where it is offered, and its token's value. */
export interface LookWord {
  word: string;
  label: string;
  value: TokenValue;
}

/** A setting, the token it sets, and its words in the order they are offered. */
export interface LookSettingInfo {
  setting: LookSetting;
  label: string;
  says: string;
  token: string;
  words: readonly LookWord[];
}

/** What every stack of letters ends with: the systems' own letters for emoji, so nothing is drawn as an empty box. */
export const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji", emoji';

/** The stacks of letters a look may be written in: each is what a system already has, and nothing is fetched. */
export const STACKS: Readonly<Record<string, string>> = {
  usual: `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif, ${EMOJI}`,
  serif: `"Iowan Old Style", "Palatino Linotype", Palatino, "URW Palladio L", P052, Georgia, Cambria, serif, ${EMOJI}`,
  humanist: `Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", "Noto Sans", sans-serif, ${EMOJI}`,
  mono: `ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace, ${EMOJI}`,
};

export const LOOK_SETTINGS: readonly LookSettingInfo[] = [
  {
    setting: 'letters',
    label: 'Letters',
    says: 'what everything is written in',
    token: 'letters',
    words: [
      { word: USUAL, label: 'The usual', value: 'usual' },
      { word: 'serif', label: 'Serif', value: 'serif' },
      { word: 'humanist', label: 'Humanist', value: 'humanist' },
      { word: 'mono', label: 'Monospace', value: 'mono' },
    ],
  },
  {
    setting: 'size',
    label: 'Size',
    says: 'how big text is',
    token: 'size',
    words: [
      { word: 'smaller', label: 'Smaller', value: 0.9 },
      { word: USUAL, label: 'Balanced', value: 1 },
      { word: 'larger', label: 'Larger', value: 1.1 },
      { word: 'largest', label: 'Largest', value: 1.2 },
    ],
  },
  {
    setting: 'density',
    label: 'Density',
    says: 'how close things stand',
    token: 'density',
    words: [
      { word: 'compact', label: 'Compact', value: 0.8 },
      { word: USUAL, label: 'Balanced', value: 1 },
      { word: 'roomy', label: 'Roomy', value: 1.25 },
    ],
  },
  {
    setting: 'corners',
    label: 'Corners',
    says: 'how round they are',
    token: 'round',
    // moon glass's usual corner is 2 px (decision 0021); Mythwright's own, 7 px, is `round` here.
    words: [
      { word: 'square', label: 'Square', value: 0 },
      { word: USUAL, label: 'Nearly square', value: 1 },
      { word: 'round', label: 'Round', value: 3.5 },
    ],
  },
];

const settingNames = () => LOOK_SETTINGS.map((one) => one.setting).join(', ');

/** Why this is not a look, in a sentence, or null where it is one; nothing said is a look that says nothing. */
export function lookRefusal(look: unknown): string | null {
  if (look === null || look === undefined) return null;
  if (typeof look !== 'object' || Array.isArray(look)) return `A look is a mapping of what it says of ${settingNames()}.`;
  const said = look as Record<string, unknown>;
  for (const key of Object.keys(said).sort()) {
    const setting = LOOK_SETTINGS.find((one) => one.setting === key);
    if (!setting) return `\`${key}\` is nothing a look says: it says ${settingNames()}.`;
    const word = said[key];
    if (typeof word !== 'string' || !setting.words.some((one) => one.word === word)) {
      return `A look's ${key} is one of ${setting.words.map((one) => one.word).join(', ')}, and ${JSON.stringify(word)} is none of them.`;
    }
  }
  return null;
}

/** The word a look says of a setting, the usual one where it says none. */
export function wordOf(look: Look | null | undefined, setting: LookSetting): string {
  return look?.[setting] ?? USUAL;
}

/**
 * The token values a look comes to, every setting's (the usual value where it says none), so that applying them puts
 * back what an earlier look changed. A word that is not one is refused by `lookRefusal` first; here it is as usual.
 */
export function lookTokens(look: Look | null | undefined): Record<string, TokenValue> {
  const out: Record<string, TokenValue> = {};
  for (const { setting, token, words } of LOOK_SETTINGS) {
    const said = words.find((one) => one.word === wordOf(look, setting)) ?? words.find((one) => one.word === USUAL)!;
    out[token] = said.value;
  }
  return out;
}

/** What a look says, in a few words; nothing for one that says nothing unusual. */
export function lookSaid(look: Look | null | undefined): string {
  return LOOK_SETTINGS.flatMap(({ setting, label, words }) => {
    const word = look?.[setting];
    const chosen = word && word !== USUAL ? words.find((one) => one.word === word) : undefined;
    return chosen ? [`${label}: ${chosen.label.toLowerCase()}`] : [];
  }).join(', ');
}

/**
 * A height laid out by number (a windowed table's row), at a look's size and density: in whole pixels where the base is
 * whole, and to a tenth of a pixel where the app gives a base of its own that is not (gap 158: a table's rows 33.2 px
 * as Mythwright's plain tables are), so a row a fraction off another app's is not rounded away from it.
 */
export function rowHeight(base: number, size: number, density: number): number {
  const exact = base * size * density;
  return Math.max(1, Number.isInteger(base) ? Math.round(exact) : Math.round(exact * 10) / 10);
}

/** A scale read from the page (`--mg-size`, `--mg-density`): its number, or 1 where it says none that is one. */
export function scaleOf(said: string | null | undefined): number {
  const value = Number.parseFloat(String(said ?? '').trim());
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** The looks with a light variant beside their dark one: every look the kit ships (decision 0158), never dark only. */
export const LIGHT_THEMES: readonly Theme[] = THEMES;

/** Whether a look has a light variant: every look the kit ships has; one of an app's own may not. */
export function hasLight(theme: string): boolean {
  return (LIGHT_THEMES as readonly string[]).includes(theme);
}

/** What a person said of light and dark: always dark, always light, or following the system (the first). */
export type Appearance = 'system' | 'light' | 'dark';
/** The switch's choices, in the order it offers them (moonglass-104): Dark, Light, Follow the system. */
export const APPEARANCES: readonly Appearance[] = ['dark', 'light', 'system'];
/** What each choice is called where it is offered. */
export const APPEARANCE_NAMES: Readonly<Record<Appearance, string>> = { dark: 'Dark', light: 'Light', system: 'Follow the system' };
/** Where a person's choice is kept between visits, one for every app and template of an origin. */
export const APPEARANCE_KEY = 'moonglass.look.appearance';

/** A choice read back from where it was kept: one of the three, following the system for anything else or nothing. */
export function appearanceOf(said: unknown): Appearance {
  return (APPEARANCES as readonly unknown[]).includes(said) ? (said as Appearance) : 'system';
}

/** The choice after this one, round the three in the switch's order (the app's, where it says one). */
export function nextAppearance(now: Appearance, order: readonly Appearance[] = APPEARANCES): Appearance {
  return order[(order.indexOf(now) + 1) % order.length]!;
}

/** The switch's words and their order, as the app says them (moonglass-124): the kit's where it says none. */
export interface AppearanceWords {
  order: readonly Appearance[];
  names: Readonly<Record<Appearance, string>>;
}

export const KIT_APPEARANCE_WORDS: AppearanceWords = { order: APPEARANCES, names: APPEARANCE_NAMES };

/**
 * The switch's words an app says, held to their shape: `order` the three, each once, in the order offered; `names` what
 * any of them is called (one line, at most 40 characters), the kit's for the rest. A mistake is thrown as a sentence.
 */
export function appearanceWords(order?: readonly unknown[], names?: Readonly<Record<string, unknown>>): AppearanceWords {
  let chosen = APPEARANCES;
  if (order !== undefined) {
    const known = order.every((one) => (APPEARANCES as readonly unknown[]).includes(one));
    if (!known || order.length !== 3 || new Set(order).size !== 3) throw new Error(`The look switch's order is dark, light and system, each once, in the order offered; it was ${JSON.stringify(order)}.`);
    chosen = order as readonly Appearance[];
  }
  const said: Record<Appearance, string> = { ...APPEARANCE_NAMES };
  for (const [key, value] of Object.entries(names ?? {})) {
    if (!(APPEARANCES as readonly string[]).includes(key)) throw new Error(`The look switch has no choice "${key}" to name; it has dark, light and system.`);
    if (typeof value !== 'string' || !value.trim() || value.length > 40 || /\n/.test(value)) throw new Error(`The look switch's name for ${key} is one line of words, at most 40 characters; it was ${JSON.stringify(value)}.`);
    said[key as Appearance] = value.trim();
  }
  return { order: chosen, names: said };
}

/** Whether the page is light: the person's word, else the system's, and only for a look that has a light variant. */
export function isLight(theme: string, appearance: Appearance, systemLight: boolean): boolean {
  if (!hasLight(theme)) return false;
  return appearance === 'light' || (appearance === 'system' && systemLight);
}

/** Puts light on the root, or takes it off, where the stylesheet reads it (`data-light`). */
export function applyLight(root: { dataset: Record<string, string | undefined> }, light: boolean): void {
  if (light && root.dataset.light !== 'true') root.dataset.light = 'true';
  if (!light && root.dataset.light !== undefined) delete root.dataset.light;
}
