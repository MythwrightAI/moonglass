// One editor's registries and its dock, held together. A binding draws it; recipes and agents register into it.

import type { Binding, Command, Context, Keymap } from './commands.ts';
import { resolve } from './commands.ts';
import type { Dock } from './dock.ts';
import { known } from './dock.ts';
import type { ImmediatePanel } from './immediate.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';
import type { TableSource } from './windowed.ts';

/**
 * A surface a viewport shows, behind one interface whatever draws it (a carmack-canvas surface, a Canvas 2D stand-in):
 * mounted into an element the dock gives it, told its size, and taken down when its tab goes.
 */
export interface Surface {
  resize(width: number, height: number, ratio: number): void;
  /** Shown or hidden as its tab is: a hidden surface draws nothing. */
  shown(shown: boolean): void;
  dispose(): void;
}

/** What a view is; a binding has a renderer for each kind. */
export type ViewBody =
  | { kind: 'immediate'; panel: ImmediatePanel }
  | { kind: 'table'; source: TableSource }
  | { kind: 'surface'; mount: (into: HTMLElement) => Surface }
  /** Drawn by the binding's own component, kept as it was given. */
  | { kind: 'custom'; component: unknown };

export interface View extends Named {
  title: string;
  /** A widget's or an icon's name, for tabs and the rail. */
  glyph?: string;
  body: ViewBody;
}

/** A control kind the immediate API can describe; the binding draws it. */
export interface Widget extends Named {
  name: string;
}

/** A tool: what the pointer does in a viewport. */
export interface Tool extends Named {
  name: string;
  key?: string;
}

type Heard = () => void;

export class MoonGlass {
  readonly views = new Registry<View>('views');
  readonly widgets = new Registry<Widget>('widgets');
  readonly tools = new Registry<Tool>('tools');
  readonly commands = new Registry<Command>('commands');
  readonly keymaps = new Registry<Keymap>('keymaps');
  readonly contexts = new Registry<Context>('contexts');
  private layout: Dock;
  private heard = new Set<Heard>();

  constructor(layout: Dock) {
    this.layout = layout;
    this.contexts.add({ id: 'anywhere', name: 'Anywhere', depth: 0, applies: () => true });
    for (const kind of ['heading', 'slider', 'toggle', 'button', 'choice', 'readout']) this.widgets.add({ id: kind, name: kind });
  }

  get dock(): Dock {
    return this.layout;
  }

  /** Changes the dock, keeping only views the registry knows, and tells whoever draws it. */
  setDock(change: (was: Dock) => Dock): void {
    const next = known(change(this.layout), (view) => this.views.has(view));
    if (next === this.layout) return;
    this.layout = next;
    for (const one of this.heard) one();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** Every binding of every keymap. */
  bindings(): Binding[] {
    return this.keymaps.list().flatMap((one) => one.bindings);
  }

  /** The contexts that apply where the keyboard is. */
  contextsAt(at: Element | null): Set<string> {
    return new Set(this.contexts.list().filter((one) => one.applies(at)).map((one) => one.id));
  }

  /** Runs what `press` is bound to where the keyboard is; whether anything ran. */
  press(press: string, at: Element | null, mac = false): boolean {
    const depth = (id: string) => this.contexts.get(id)?.depth ?? 0;
    for (const binding of resolve(this.bindings(), press, this.contextsAt(at), depth, mac)) {
      if (this.run(binding.command!)) return true;
    }
    return false;
  }

  /** Runs a command by its id; whether it did anything. */
  run(id: string): boolean {
    const command = this.commands.get(id);
    return command ? command.run() !== false : false;
  }
}
