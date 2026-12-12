// Settings: what a person may change about an editor, registered by name like everything else (decision 0006). The
// app registers its own; an extension registers its own under its id, and they go when it is turned off. A value is
// kept apart from its setting, so a choice a person made outlives the extension being off for a while.

import type { Named } from './registry.ts';
import type { Registry } from './registry.ts';

export type SettingValue = string | number | boolean;

export interface Setting extends Named {
  name: string;
  /** The value before the person sets one; its kind (text, a number, on or off) is the setting's kind. */
  init: SettingValue;
  /** The values a text setting may take, for a choice. */
  choices?: readonly string[];
  min?: number;
  max?: number;
  hint?: string;
  /** The extension that added it, if one did (set by the extensions, not by the extension itself). */
  owner?: string;
}

type Heard = (id: string) => void;

/** The values of the settings registered, each its `init` until it is set. */
export class SettingValues {
  private settings: Registry<Setting>;
  private kept = new Map<string, SettingValue>();
  private heard = new Set<Heard>();

  constructor(settings: Registry<Setting>) {
    this.settings = settings;
  }

  /** The value of a setting: what was set, else its `init`; `undefined` for a setting nobody registered. */
  get<T extends SettingValue>(id: string): T | undefined {
    const setting = this.settings.get(id);
    if (!setting) return this.kept.get(id) as T | undefined;
    return (this.kept.get(id) ?? setting.init) as T;
  }

  /** Sets a setting's value; a value of the wrong kind, out of its range or not among its choices is refused. */
  set(id: string, value: SettingValue): void {
    const setting = this.settings.get(id);
    if (!setting) throw new Error(`There is no setting "${id}": register it before giving it a value.`);
    if (typeof value !== typeof setting.init) throw new Error(`"${setting.name}" takes ${kindOf(setting.init)}, not ${kindOf(value)}.`);
    if (setting.choices && !setting.choices.includes(value as string)) throw new Error(`"${setting.name}" is one of ${setting.choices.join(', ')}; "${value}" is not among them.`);
    if (typeof value === 'number' && ((setting.min !== undefined && value < setting.min) || (setting.max !== undefined && value > setting.max))) {
      throw new Error(`"${setting.name}" is from ${setting.min ?? 'any'} to ${setting.max ?? 'any'}; ${value} is outside that.`);
    }
    if (this.kept.get(id) === value) return;
    this.kept.set(id, value);
    for (const one of this.heard) one(id);
  }

  /** Every value set, for an app to keep; `restore` takes them back. */
  values(): Record<string, SettingValue> {
    return Object.fromEntries(this.kept);
  }

  restore(values: Record<string, SettingValue>): void {
    for (const [id, value] of Object.entries(values)) this.kept.set(id, value);
  }

  /** Hears each value set, with the setting's id; the function handed back stops hearing. */
  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }
}

const kindOf = (value: SettingValue) => (typeof value === 'boolean' ? 'on or off' : typeof value === 'number' ? 'a number' : 'text');
