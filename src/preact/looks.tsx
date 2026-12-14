// A person's look beyond its colours (decision 0061): light or dark, and the words of Mythwright's client's looks
// (letters, size, density, corners), kept as the app's settings and worn through the layout tokens. `wearLooks`
// registers the settings and their commands and keeps the page wearing them; `LookSettings` draws them, a row of
// choices each, for a settings section.

import type { MoonGlass } from '../core/app.ts';
import type { Appearance, Look, LookSetting } from '../core/looks.ts';
import { APPEARANCES, applyLight, isLight, LOOK_SETTINGS, lookTokens, USUAL } from '../core/looks.ts';
import type { OwnColours } from '../core/owncolours.ts';
import { ownColourList, unreadableColours } from '../core/owncolours.ts';
import { Segmented } from './tabstrip.tsx';
import { useHeard } from './workbench.tsx';

/** The setting that says light or dark. */
export const APPEARANCE_SETTING = 'look.appearance';
/** The setting of a look's word, as `look.size`. */
export const lookSettingId = (setting: LookSetting): string => `look.${setting}`;

const APPEARANCE_NAMES: Record<Appearance, string> = { system: 'As the system', light: 'Light', dark: 'Dark' };

export interface WearLooks {
  /** The look's name (the theme on the root), read as the page is worn. */
  theme: () => string;
  /** Hears the theme change. */
  listen?: (heard: () => void) => () => void;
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
 * Registers the look's settings (light or dark, and each word) and a palette command for each choice, and keeps the
 * page wearing them: the words through `app.tokens`, light on the root where the theme has a light variant. The
 * function handed back takes them away.
 */
export function wearLooks(app: MoonGlass, { theme, listen }: WearLooks): () => void {
  const undo: Array<() => void> = [];
  const system = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-color-scheme: light)');
  undo.push(app.settings.add({ id: APPEARANCE_SETTING, name: 'Light or dark', init: 'system', choices: [...APPEARANCES], hint: 'Light where the look has a light variant: as the system says, or always one.' }));
  for (const one of APPEARANCES) undo.push(app.commands.add({ id: `look.appearance.${one}`, name: `Look: ${APPEARANCE_NAMES[one].toLowerCase()}`, paletteOnly: true, run: () => app.settingValues.set(APPEARANCE_SETTING, one) }));
  for (const { setting, label, says, words } of LOOK_SETTINGS) {
    const id = lookSettingId(setting);
    undo.push(app.settings.add({ id, name: label, init: USUAL, choices: words.map((one) => one.word), hint: `A look's ${label.toLowerCase()}: ${says}.` }));
    for (const word of words) undo.push(app.commands.add({ id: `look.${setting}.${word.word}`, name: `Look ${label.toLowerCase()}: ${word.label.toLowerCase()}`, paletteOnly: true, run: () => app.settingValues.set(id, word.word) }));
  }
  const wear = () => {
    app.tokens.apply(lookTokens(lookOfSettings(app)));
    const appearance = (app.settingValues.get<string>(APPEARANCE_SETTING) ?? 'system') as Appearance;
    if (typeof document !== 'undefined') applyLight(document.documentElement, isLight(theme(), appearance, system?.matches ?? false));
  };
  undo.push(app.settingValues.listen(wear));
  if (listen) undo.push(listen(wear));
  if (system) {
    system.addEventListener('change', wear);
    undo.push(() => system.removeEventListener('change', wear));
  }
  wear();
  return () => {
    for (const one of undo.reverse()) one();
  };
}

/**
 * The look's settings, a row of choices each: light or dark, then the words. `look="line"` lays each as a settings
 * section's line: its name in small capitals (11.5 px, 600, faint) 64 px wide beside its choices, under them where the
 * room is narrow, the choices 24 px tall in a 30 px row.
 */
export function LookSettings({ app, look }: { app: MoonGlass; look?: 'line' }) {
  useHeard((heard) => app.settingValues.listen(heard));
  const value = (id: string) => app.settingValues.get<string>(id) ?? USUAL;
  const height = look === 'line' ? 24 : undefined;
  return (
    <div class="mg-look-settings" data-look={look}>
      <div class="mg-look-row">
        <p class="mg-look-label">Light or dark</p>
        <Segmented label="Light or dark" options={APPEARANCES} value={value(APPEARANCE_SETTING) as Appearance} onChange={(one) => app.settingValues.set(APPEARANCE_SETTING, one)} names={APPEARANCE_NAMES} height={height} />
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
