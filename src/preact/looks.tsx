// A person's look beyond its colours (decision 0061): dark, light or following the system (decision 0158), and the
// words of Mythwright's client's looks (letters, size, density, corners), kept as the app's settings and worn through
// the layout tokens. `wearAppearance` is the look switch: its setting, its commands and key, the choice kept between
// visits and the system followed live; `wearLooks` wears it with the words. `AppearanceSwitch` and `LookSettings`
// draw them for a settings section.

import type { MoonGlass } from '../core/app.ts';
import type { Appearance, AppearanceWords, Look, LookSetting } from '../core/looks.ts';
import { APPEARANCE_KEY, appearanceOf, appearanceWords, applyLight, isLight, KIT_APPEARANCE_WORDS, LOOK_SETTINGS, lookTokens, nextAppearance, USUAL } from '../core/looks.ts';
import type { OwnColours } from '../core/owncolours.ts';
import { ownColourList, unreadableColours } from '../core/owncolours.ts';
import { Segmented } from './tabstrip.tsx';
import { useHeard } from './workbench.tsx';

/** The setting that says dark, light or following the system. */
export const APPEARANCE_SETTING = 'look.appearance';
/** The setting of a look's word, as `look.size`. */
export const lookSettingId = (setting: LookSetting): string => `look.${setting}`;
/** The command of each of the switch's choices, as `look.appearance.dark`; `look.appearance.next` goes round them. */
export const appearanceCommand = (one: Appearance | 'next'): string => `look.appearance.${one}`;

/** Where a choice is kept between visits. */
export interface KeptWords {
  read(key: string): string | null;
  write(key: string, value: string): void;
  listen?(heard: (key: string, value: string) => void): () => void;
}

/** The page's own storage where the browser lets the page keep anything, else nothing kept (a frame of no origin). */
function pageStorage(): KeptWords | null {
  try {
    const storage = window.localStorage;
    return {
      read: (key) => {
        try {
          return storage.getItem(key);
        } catch {
          return null;
        }
      },
      write: (key, value) => {
        try {
          storage.setItem(key, value);
        } catch {
          /* full, or refused: the choice lives as long as the page */
        }
      },
    };
  } catch {
    return null;
  }
}

export interface WearAppearance {
  /** The look's name (the theme on the root); the root's `data-theme` where none is given. */
  theme?: () => string;
  /** Hears the theme change; the root's `data-theme` is watched where none is given. */
  listen?: (heard: () => void) => () => void;
  /** Where the person's choice is kept between visits: the page's own storage unless the app gives its own, or null. */
  kept?: KeptWords | null;
  /** The keys of the command going round the three (`look.appearance.next`); null leaves it to the palette alone. */
  keys?: string | null;
  /** Where the app starts before the person has said (following the system unless it says otherwise). */
  init?: Appearance;
  /** The order the switch offers the three in (moonglass-124): the kit's Dark, Light, Follow the system unless said. */
  order?: readonly Appearance[];
  /** What any of them is called where it is offered, as `{ system: 'Automatic' }`; the kit's names for the rest. */
  names?: Partial<Record<Appearance, string>>;
}

/** The switch's words each app wore, read by the switch drawn and the settings. */
const WORDS = new WeakMap<MoonGlass, AppearanceWords>();

/** The look switch's words and order for an app: its own where it said them (`wearAppearance`), else the kit's. */
export const appearanceWordsOf = (app: MoonGlass): AppearanceWords => WORDS.get(app) ?? KIT_APPEARANCE_WORDS;

/**
 * The look switch (moonglass-104): registers the setting (Dark, Light, Follow the system, the last first), a palette
 * command for each choice, checked where it is the one, and one going round them on `keys`; puts back the choice kept
 * and keeps each one made; and keeps the root light or dark by it, following the system's own as it changes while the
 * page is open. The function handed back takes it all away.
 */
export function wearAppearance(app: MoonGlass, { theme, listen, kept, keys = null, init = 'system', order, names }: WearAppearance = {}): () => void {
  const undo: Array<() => void> = [];
  // The app's words, held to their shape (a mistake thrown as a sentence), and the kit's where it says none.
  const words = order === undefined && names === undefined ? KIT_APPEARANCE_WORDS : appearanceWords(order, names);
  WORDS.set(app, words);
  undo.push(() => WORDS.delete(app));
  const root = typeof document === 'undefined' ? null : document.documentElement;
  const themeNow = theme ?? (() => root?.dataset.theme ?? 'moon');
  const store = kept === undefined ? pageStorage() : kept;
  const system = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-color-scheme: light)');
  const now = () => appearanceOf(app.settingValues.get<string>(APPEARANCE_SETTING));
  if (!app.settings.get(APPEARANCE_SETTING)) {
    undo.push(app.settings.add({ id: APPEARANCE_SETTING, name: 'Light or dark', init: 'system', choices: [...words.order], hint: `${words.order.map((one) => words.names[one]).join(', ')}.` }));
  }
  const keptOne = store?.read(APPEARANCE_KEY);
  if (keptOne !== null && keptOne !== undefined && appearanceOf(keptOne) === keptOne) app.settingValues.set(APPEARANCE_SETTING, keptOne);
  else if (init !== 'system') app.settingValues.set(APPEARANCE_SETTING, init);
  for (const one of words.order) {
    undo.push(app.commands.add({ id: appearanceCommand(one), name: `Theme: ${words.names[one].toLowerCase()}`, paletteOnly: true, checked: () => now() === one, run: () => app.settingValues.set(APPEARANCE_SETTING, one) }));
  }
  const round = words === KIT_APPEARANCE_WORDS ? 'Theme: dark, light or following the system, the next' : `Theme: ${words.order.map((one) => words.names[one].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1')}, the next`;
  undo.push(app.commands.add({ id: appearanceCommand('next'), name: round, paletteOnly: !keys, run: () => app.settingValues.set(APPEARANCE_SETTING, nextAppearance(now(), words.order)) }));
  if (keys) undo.push(app.keymaps.add({ id: 'moonglass.appearance', bindings: [{ keys, command: appearanceCommand('next'), context: 'anywhere', layer: 'builtin' }] }));
  let worn: Appearance = now();
  if (store?.listen) undo.push(store.listen((key, value) => {
    if (key !== APPEARANCE_KEY || appearanceOf(value) !== value) return;
    worn = appearanceOf(value);
    app.settingValues.set(APPEARANCE_SETTING, worn);
  }));
  const wear = () => {
    const appearance = now();
    if (appearance !== worn) {
      worn = appearance;
      store?.write(APPEARANCE_KEY, appearance);
    }
    if (root) applyLight(root, isLight(themeNow(), appearance, system?.matches ?? false));
  };
  undo.push(app.settingValues.listen((id) => id === APPEARANCE_SETTING && wear()));
  if (listen) undo.push(listen(wear));
  else if (root && typeof MutationObserver !== 'undefined') {
    const watch = new MutationObserver(wear);
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    undo.push(() => watch.disconnect());
  }
  if (system) {
    system.addEventListener('change', wear);
    undo.push(() => system.removeEventListener('change', wear));
  }
  wear();
  return () => {
    for (const one of undo.reverse()) one();
  };
}

export interface WearLooks extends Pick<WearAppearance, 'order' | 'names'> {
  /** The look's name (the theme on the root), read as the page is worn. */
  theme: () => string;
  /** Hears the theme change. */
  listen?: (heard: () => void) => () => void;
  /** Where the choice of light or dark is kept (`wearAppearance`). */
  kept?: KeptWords | null;
  /** The keys going round dark, light and following the system (`wearAppearance`). */
  keys?: string | null;
  /** Where light or dark starts before the person has said (`wearAppearance`). */
  init?: Appearance;
}

/** The look the settings say. */
export function lookOfSettings(app: MoonGlass): Look {
  const look: Look = {};
  for (const { setting } of LOOK_SETTINGS) {
    const word = app.settingValues.get<string>(lookSettingId(setting));
    if (word && word !== USUAL) look[setting] = word;
  }
  return look;
}

/**
 * Wears the look switch (`wearAppearance`) and registers the look's words, a palette command for each, keeping the page
 * wearing them through `app.tokens`. The function handed back takes them away.
 */
export function wearLooks(app: MoonGlass, { theme, listen, kept, keys, init, order, names }: WearLooks): () => void {
  const undo: Array<() => void> = [wearAppearance(app, { theme, listen, kept, keys, init, order, names })];
  for (const { setting, label, says, words } of LOOK_SETTINGS) {
    const id = lookSettingId(setting);
    undo.push(app.settings.add({ id, name: label, init: USUAL, choices: words.map((one) => one.word), hint: `A look's ${label.toLowerCase()}: ${says}.` }));
    for (const word of words) undo.push(app.commands.add({ id: `look.${setting}.${word.word}`, name: `Look ${label.toLowerCase()}: ${word.label.toLowerCase()}`, paletteOnly: true, run: () => app.settingValues.set(id, word.word) }));
  }
  const wear = () => app.tokens.apply(lookTokens(lookOfSettings(app)));
  undo.push(app.settingValues.listen(wear));
  wear();
  return () => {
    for (const one of undo.reverse()) one();
  };
}

/**
 * A switch between dark, light and what the system says. The look switch drawn: the three in the app's words and
 * order (Dark, Light and Follow the system unless it said), a Segmented of three (`height` its own).
 */
export function AppearanceSwitch({ app, height }: { app: MoonGlass; height?: number }) {
  useHeard((heard) => app.settingValues.listen(heard));
  const words = appearanceWordsOf(app);
  return <Segmented label="Light or dark" options={words.order} value={appearanceOf(app.settingValues.get<string>(APPEARANCE_SETTING))} onChange={(one) => app.settingValues.set(APPEARANCE_SETTING, one)} names={words.names} height={height} />;
}

/**
 * The settings of how the app looks: light or dark, its accent, its sizes. The look's settings, a row of choices
 * each: light or dark, then the words. `look="line"` lays each as a settings section's line: its name in small
 * capitals (11.5 px, 600, faint) 64 px wide beside its choices, under them where the room is narrow, the choices 24
 * px tall in a 30 px row.
 */
export function LookSettings({ app, look }: { app: MoonGlass; look?: 'line' }) {
  useHeard((heard) => app.settingValues.listen(heard));
  const value = (id: string) => app.settingValues.get<string>(id) ?? USUAL;
  const height = look === 'line' ? 24 : undefined;
  return (
    <div class="mg-look-settings" data-look={look}>
      <div class="mg-look-row">
        <p class="mg-look-label">Light or dark</p>
        <AppearanceSwitch app={app} height={height} />
      </div>
      {LOOK_SETTINGS.map(({ setting, label, words }) => (
        <div key={setting} class="mg-look-row">
          <p class="mg-look-label">{label}</p>
          <Segmented
            label={label}
            options={words.map((one) => one.word)}
            value={value(lookSettingId(setting))}
            onChange={(one) => app.settingValues.set(lookSettingId(setting), one)}
            names={Object.fromEntries(words.map((one) => [one.word, one.label]))}
            height={height}
          />
        </div>
      ))}
    </div>
  );
}

/** What wearing colours of one's own left: the variables it said on the root, to be let go of. */
const worn = new WeakMap<HTMLElement, string[]>();

/**
 * Wears an app's own colours over the look in use (gap 146): the eight a theme of one's own is made of, worked out into
 * every colour the look says and put on `root` (the page's root where none is given), marked `data-own-colours`; null
 * takes them off, the look's own colours showing again. Colours that could not be read are refused with the sentence
 * that says why, and nothing is worn. The function handed back takes them off.
 */
export function wearOwnColours(colours: OwnColours | null, root: HTMLElement = document.documentElement): { refused: string | null; off: () => void } {
  const off = () => {
    for (const name of worn.get(root) ?? []) root.style.removeProperty(name);
    worn.delete(root);
    delete root.dataset.ownColours;
  };
  if (colours === null) return (off(), { refused: null, off });
  const refused = unreadableColours(colours);
  if (refused) return { refused, off: () => {} };
  off();
  const list = ownColourList(colours);
  for (const [name, value] of Object.entries(list)) root.style.setProperty(name, value);
  worn.set(root, Object.keys(list));
  root.dataset.ownColours = '';
  return { refused: null, off };
}
