// Extensions (decision 0006): one module that says what it is and what it needs, and adds to the editor only through
// its registries: commands and their keys, views, settings, file sources. An extension is off until the person turns
// it on and gives what it asks for; turning it off takes away everything it added, and its `fetch` stops working.
// moon glass itself reaches no network: an extension that is on reaches only the origins it said it needs.
//
// docs/extensions.md is the guide to writing one; src/extensions/google-drive/ is the worked example.

import type { MoonGlass, View } from './app.ts';
import type { Binding, Command } from './commands.ts';
import type { FileSource } from './files.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';
import type { Setting, SettingValue } from './settings.ts';

/** What an extension may do beyond adding commands, views and settings, shown to the person before they turn it on. */
export type Permission = 'files.read' | 'files.write';

export const PERMISSION_NAMES: Record<Permission, string> = {
  'files.read': 'Open files from a place of its own',
  'files.write': 'Save files to it',
};

/** A value the person gives before an extension is turned on: an OAuth client id, a key, a bucket's name. */
export interface Ask {
  id: string;
  label: string;
  /** Kept only while the page is open, never written down (a key, a password); a client id is not secret. */
  secret?: boolean;
  /** Where the person finds it, in a sentence. */
  hint?: string;
  /** A sentence saying what is wrong with a value, or `null` for one that will do. */
  check?: (value: string) => string | null;
  /** May be left empty. */
  optional?: boolean;
}

export interface Needs {
  /** Every origin it reaches (`https://www.googleapis.com`), its scripts' included: nothing else is let through. */
  origins?: readonly string[];
  asks?: readonly Ask[];
  permissions?: readonly Permission[];
}

export interface Extension extends Named {
  name: string;
  /** What it does, in a sentence. */
  summary: string;
  needs: Needs;
  /** Adds what it contributes through `on`; a throw (or a rejection) turns it back off, with everything taken away. */
  turnOn(on: TurnedOn): void | Promise<void>;
}

/** What an extension is handed as it is turned on: what the person gave, and the only ways it adds to the editor. */
export interface TurnedOn {
  readonly app: MoonGlass;
  /** A value the person gave, by its ask's id ('' for an optional one left empty). */
  given(ask: string): string;
  /** The value of one of its settings (or the app's). */
  value<T extends SettingValue>(setting: string): T | undefined;
  /** `fetch`, held to the origins it said it needs, and refused once it is off. */
  fetch(input: string | URL, init?: RequestInit): Promise<Response>;
  /** Loads a script from an origin it said it needs (a sign-in library), once; taken out of the page when it is off. */
  script(src: string): Promise<void>;
  /** Each id is its own id or begins with it and a dot (`google-drive.connect`); one that is taken is refused. */
  command(command: Command): void;
  /** Its keys, in the package layer, so a person's own bindings still win. */
  keys(bindings: readonly Omit<Binding, 'layer'>[]): void;
  view(view: View): void;
  setting(setting: Setting): void;
  /** Needs `files.read`; without `files.write` the source is registered with no `save`. */
  fileSource(source: FileSource): void;
  /** Runs when it is turned off: a token given back, a timer stopped. */
  whenOff(undo: () => void): void;
}

export type Status = 'off' | 'turning on' | 'on' | 'failed';

export interface State {
  status: Status;
  /** Why it failed, or what it needs before it can be turned on again, as a sentence. */
  said?: string;
}

/** What is kept of the extensions that are on, between visits: what each was given, secrets left out. */
export type Kept = Record<string, { given: Record<string, string> }>;

export interface ExtensionStore {
  read(): Kept;
  write(kept: Kept): void;
}

/** Keeps nothing past the page. */
export function memoryStore(): ExtensionStore {
  let kept: Kept = {};
  return { read: () => structuredClone(kept), write: (next) => void (kept = structuredClone(next)) };
}

/** Keeps them in a `Storage` (`localStorage`) under `key`. */
export function storageStore(storage: Pick<Storage, 'getItem' | 'setItem'>, key: string): ExtensionStore {
  return {
    read() {
      try {
        const kept = JSON.parse(storage.getItem(key) ?? '{}') as Kept;
        return kept && typeof kept === 'object' ? kept : {};
      } catch {
        return {};
      }
    },
    write: (kept) => storage.setItem(key, JSON.stringify(kept)),
  };
}

type Heard = () => void;
type Fetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** The extensions an app offers (`available`), which are on, and turning them on and off. */
export class Extensions {
  readonly available = new Registry<Extension>('extensions');
  private app: MoonGlass;
  private store: ExtensionStore = memoryStore();
  private fetcher: Fetch = (input, init) => globalThis.fetch(input, init);
  private running = new Map<string, Contributions>();
  private states = new Map<string, State>();
  private heard = new Set<Heard>();

  constructor(app: MoonGlass) {
    this.app = app;
    // An extension taken out of what is offered while it is on is turned off first.
    this.available.listen(() => {
      for (const id of [...this.running.keys()]) if (!this.available.has(id)) this.turnOff(id);
    });
  }

  /** Where what was given is kept between visits (memory where none is said). */
  useStore(store: ExtensionStore): void {
    this.store = store;
  }

  /** The `fetch` extensions are handed, held to their origins (for an app that routes requests its own way). */
  useFetch(fetcher: Fetch): void {
    this.fetcher = fetcher;
  }

  state(id: string): State {
    return this.states.get(id) ?? { status: 'off' };
  }

  isOn(id: string): boolean {
    return this.state(id).status === 'on';
  }

  /** What is wrong with what was given, as a sentence, or `null` when it will do. */
  refusal(extension: Extension, given: Record<string, string>): string | null {
    for (const ask of extension.needs.asks ?? []) {
      const value = (given[ask.id] ?? '').trim();
      if (!value) {
        if (ask.optional) continue;
        return `${extension.name} needs ${ask.label} before it can be turned on${ask.hint ? `: ${ask.hint}` : '.'}`;
      }
      const wrong = ask.check?.(value);
      if (wrong) return wrong;
    }
    return null;
  }

  /** Turns an extension on with what the person gave; refused, with a sentence, if anything it asks for is missing. */
  async turnOn(id: string, given: Record<string, string> = {}): Promise<void> {
    const extension = this.available.get(id);
    if (!extension) throw new Error(`There is no extension "${id}" to turn on: it has to be offered (added to app.extensions.available) first.`);
    if (this.running.has(id)) return;
    const refused = this.refusal(extension, given);
    if (refused) {
      this.setState(id, { status: 'off', said: refused });
      throw new Error(refused);
    }
    const trimmed = Object.fromEntries(Object.entries(given).map(([key, value]) => [key, value.trim()]));
    const on = new Contributions(this.app, extension, trimmed, this.fetcher);
    this.running.set(id, on);
    this.setState(id, { status: 'turning on' });
    try {
      await extension.turnOn(on);
    } catch (error) {
      on.undoAll();
      if (this.running.get(id) !== on) return; // turned off while it was turning on: nothing more to say
      this.running.delete(id);
      const said = `${extension.name} could not be turned on: ${error instanceof Error ? error.message : String(error)}`;
      this.setState(id, { status: 'failed', said });
      throw new Error(said, { cause: error });
    }
    if (this.running.get(id) !== on) return; // turned off while it was turning on
    this.keep(id, extension, trimmed);
    this.setState(id, { status: 'on' });
  }

  /** Turns it off: everything it added is taken away, and it is no longer kept as on. */
  turnOff(id: string): void {
    const on = this.running.get(id);
    if (on) {
      this.running.delete(id);
      on.undoAll();
    }
    const kept = this.store.read();
    if (kept[id]) {
      delete kept[id];
      this.store.write(kept);
    }
    this.setState(id, { status: 'off' });
  }

  /**
   * Turns on again those kept as on, with what they were given. One whose secret was not kept stays off, saying what
   * it needs; one that fails says why. Neither stops the others.
   */
  async restore(): Promise<void> {
    for (const [id, { given }] of Object.entries(this.store.read())) {
      const extension = this.available.get(id);
      if (!extension || this.running.has(id)) continue;
      const refused = this.refusal(extension, given);
      if (refused) {
        this.setState(id, { status: 'off', said: refused });
        continue;
      }
      await this.turnOn(id, given).catch(() => {});
    }
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private keep(id: string, extension: Extension, given: Record<string, string>): void {
    const secret = new Set((extension.needs.asks ?? []).filter((ask) => ask.secret).map((ask) => ask.id));
    const kept = this.store.read();
    kept[id] = { given: Object.fromEntries(Object.entries(given).filter(([key]) => !secret.has(key))) };
    this.store.write(kept);
  }

  private setState(id: string, state: State): void {
    this.states.set(id, state);
    for (const one of this.heard) one();
  }
}

/** One extension's time on: what it added, each with what takes it away, and the ways it was handed to add more. */
class Contributions implements TurnedOn {
  readonly app: MoonGlass;
  private extension: Extension;
  private values: Record<string, string>;
  private fetcher: Fetch;
  private undo: (() => void)[] = [];
  private keymaps = 0;
  private off = false;

  constructor(app: MoonGlass, extension: Extension, given: Record<string, string>, fetcher: Fetch) {
    this.app = app;
    this.extension = extension;
    this.values = given;
    this.fetcher = fetcher;
  }

  given(ask: string): string {
    return this.values[ask] ?? '';
  }

  value<T extends SettingValue>(setting: string): T | undefined {
    return this.app.settingValues.get<T>(setting);
  }

  private reachable(address: string): URL {
    const url = new URL(address, typeof location === 'undefined' ? undefined : location.href);
    const origins = this.extension.needs.origins ?? [];
    if (this.off) throw new Error(`${this.extension.name} is off: turn it on again to use it.`);
    if (!origins.includes(url.origin)) {
      throw new Error(`${this.extension.name} may reach only ${origins.length ? origins.join(', ') : 'nothing'}; ${url.origin} is not among the origins it said it needs.`);
    }
    return url;
  }

  async fetch(input: string | URL, init?: RequestInit): Promise<Response> {
    return this.fetcher(this.reachable(String(input)), init);
  }

  script(src: string): Promise<void> {
    let url: URL;
    try {
      url = this.reachable(src);
    } catch (error) {
      return Promise.reject(error);
    }
    const already = document.querySelector<HTMLScriptElement>(`script[data-extension="${CSS.escape(this.extension.id)}"][src="${CSS.escape(url.href)}"]`);
    if (already) return Promise.resolve();
    const element = document.createElement('script');
    element.src = url.href;
    element.async = true;
    element.dataset.extension = this.extension.id;
    this.undo.push(() => element.remove());
    return new Promise((done, fail) => {
      element.addEventListener('load', () => done());
      element.addEventListener('error', () => fail(new Error(`${url.href} did not load: check the connection, and that nothing on the page blocks it.`)));
      document.head.append(element);
    });
  }

  /** Refuses an id that is not under the extension's own, or that something else already registered. */
  private claim(kind: string, id: string, registry: { has(id: string): boolean }): void {
    const own = this.extension.id;
    if (this.off) throw new Error(`${this.extension.name} is off, so its ${kind} "${id}" was not added.`);
    if (id !== own && !id.startsWith(`${own}.`)) throw new Error(`${this.extension.name}'s ${kind} "${id}" is not named under its id: call it "${own}.${id}".`);
    if (registry.has(id)) throw new Error(`${this.extension.name}'s ${kind} "${id}" is taken: something else registered a ${kind} of that id.`);
  }

  command(command: Command): void {
    this.claim('command', command.id, this.app.commands);
    this.undo.push(this.app.commands.add(command));
  }

  keys(bindings: readonly Omit<Binding, 'layer'>[]): void {
    if (this.off) throw new Error(`${this.extension.name} is off, so its keys were not added.`);
    this.keymaps += 1;
    const keymap = { id: `extension.${this.extension.id}.${this.keymaps}`, bindings: bindings.map((one) => ({ ...one, layer: 'package' as const })) };
    this.undo.push(this.app.keymaps.add(keymap));
  }

  view(view: View): void {
    this.claim('view', view.id, this.app.views);
    const remove = this.app.views.add(view);
    this.undo.push(() => {
      remove();
      // Its tab goes with it: the dock keeps only views the registry knows.
      this.app.setDock((was) => was);
    });
  }

  setting(setting: Setting): void {
    this.claim('setting', setting.id, this.app.settings);
    this.undo.push(this.app.settings.add({ ...setting, owner: this.extension.id }));
  }

  fileSource(source: FileSource): void {
    const permissions = this.extension.needs.permissions ?? [];
    if (!permissions.includes('files.read')) throw new Error(`${this.extension.name} adds a file source, so it has to say it needs the files.read permission.`);
    this.claim('file source', source.id, this.app.fileSources);
    const held: FileSource = permissions.includes('files.write') ? source : readOnly(source);
    this.undo.push(this.app.fileSources.add(held));
  }

  whenOff(undo: () => void): void {
    this.undo.push(undo);
  }

  /** Takes away everything, the last added first; one undo that throws does not stop the rest. */
  undoAll(): void {
    this.off = true;
    for (const one of this.undo.splice(0).reverse()) {
      try {
        one();
      } catch (error) {
        console.error(`Turning ${this.extension.name} off:`, error);
      }
    }
  }
}

/** A source with no way to save, for an extension that did not say it needs `files.write`. */
function readOnly(source: FileSource): FileSource {
  return {
    id: source.id,
    name: source.name,
    ready: source.ready?.bind(source),
    connect: source.connect?.bind(source),
    listen: source.listen?.bind(source),
    list: source.list.bind(source),
    pick: source.pick?.bind(source),
    open: source.open.bind(source),
  };
}
