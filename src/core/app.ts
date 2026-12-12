// One editor's registries and its dock, held together. A binding draws it; recipes and agents register into it.

import type { Binding, Command, Context, Keymap } from './commands.ts';
import { keysKept, resolve } from './commands.ts';
import type { Dock } from './dock.ts';
import { groupOf, known, open } from './dock.ts';
import { FrameScheduler } from './frames.ts';
import type { ImmediatePanel } from './immediate.ts';
import type { PropertyGrid } from './props.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';
import { Selection } from './selection.ts';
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
  | {
      kind: 'table';
      source: TableSource;
      /** Told the row chosen (a click, the arrow keys). */
      onChoose?: (index: number) => void;
      /** The row chosen from outside (a selection made elsewhere), read each time the table is drawn. */
      chosen?: () => number | null;
      /** Keeps the newest rows in sight as they come, while the table is scrolled to its end. */
      follow?: boolean;
    }
  /** A property grid bound to a model (`props.ts`). */
  | { kind: 'props'; grid: PropertyGrid }
  | { kind: 'surface'; mount: (into: HTMLElement) => Surface }
  /** Drawn by the binding's own component, kept as it was given. */
  | { kind: 'custom'; component: unknown };

export interface View extends Named {
  title: string;
  /** A widget's or an icon's name, for tabs and the rail. */
  glyph?: string;
  body: ViewBody;
  /** Contexts that bring it forward when entered (`app.enter('crop')` shows *Properties*), opening it if it was closed. */
  forward?: string[];
}

/** A control kind the immediate API can describe; the binding draws it. */
export interface Widget extends Named {
  name: string;
}

/**
 * A tool: what the pointer does in a viewport. Registered, it is given a command `tool.<id>` that chooses it (unless
 * the app registered one of that id itself) and its key, if it has one, in the built-in layer; `ToolStrip` draws
 * every tool registered.
 */
export interface Tool extends Named {
  name: string;
  key?: string;
  /** An icon's name, for the strip. */
  glyph?: string;
}

type Heard = () => void;

export class MoonGlass {
  readonly views = new Registry<View>('views');
  readonly widgets = new Registry<Widget>('widgets');
  readonly tools = new Registry<Tool>('tools');
  readonly commands = new Registry<Command>('commands');
  readonly keymaps = new Registry<Keymap>('keymaps');
  readonly contexts = new Registry<Context>('contexts');
  /** The one selection every view that shows what is chosen follows. */
  readonly selection = new Selection();
  /** The one frame loop: surfaces draw in it, and only when something asked. */
  readonly frames = new FrameScheduler();
  private layout: Dock;
  private heard = new Set<Heard>();
  private chosenTool: string | null = null;
  private inside = new Set<string>();
  /** The commands made for tools, each with what takes it away again. */
  private madeForTools = new Map<string, () => void>();

  constructor(layout: Dock) {
    this.layout = layout;
    this.contexts.add({ id: 'anywhere', name: 'Anywhere', depth: 0, applies: () => true });
    for (const kind of ['heading', 'slider', 'toggle', 'button', 'choice', 'readout']) this.widgets.add({ id: kind, name: kind });
    this.tools.listen(() => this.toolsChanged());
  }

  /** The tool chosen, or none. */
  get tool(): string | null {
    return this.chosenTool;
  }

  /** Chooses a tool by its id; `null` chooses none. */
  useTool(id: string | null): void {
    if (id !== null && !this.tools.has(id)) return;
    if (id === this.chosenTool) return;
    this.chosenTool = id;
    this.tell();
  }

  /** Keeps each tool's command and key as the tools registry changes. */
  private toolsChanged(): void {
    const tools = this.tools.list();
    for (const tool of tools) {
      const id = `tool.${tool.id}`;
      if (this.commands.has(id)) continue;
      this.madeForTools.set(id, this.commands.add({ id, name: `Tool: ${tool.name}`, run: () => this.useTool(tool.id) }));
    }
    for (const [id, remove] of this.madeForTools) {
      if (tools.some((tool) => `tool.${tool.id}` === id)) continue;
      remove();
      this.madeForTools.delete(id);
    }
    if (this.chosenTool && !this.tools.has(this.chosenTool)) this.useTool(null);
    const bindings: Binding[] = tools.flatMap((tool) => {
      const keys = tool.key ? keysKept(tool.key) : null;
      return keys ? [{ keys, command: `tool.${tool.id}`, context: 'anywhere', layer: 'builtin' as const }] : [];
    });
    this.keymaps.add({ id: 'moonglass.tools', bindings });
  }

  /**
   * Enters a context the app is in (cropping, playing), beside those where the keyboard is: its keys are heard, and
   * the views that name it in `forward` come forward.
   */
  enter(context: string): void {
    if (this.inside.has(context)) return;
    this.inside.add(context);
    const coming = this.views.list().filter((view) => view.forward?.includes(context));
    if (coming.length) this.setDock((was) => coming.reduce((dock, view) => open(dock, view.id, groupOf(dock.root, view.id)?.id), was));
    this.tell();
  }

  leave(context: string): void {
    if (this.inside.delete(context)) this.tell();
  }

  /** The contexts the app has entered. */
  entered(): ReadonlySet<string> {
    return this.inside;
  }

  private tell(): void {
    for (const one of this.heard) one();
  }

  get dock(): Dock {
    return this.layout;
  }

  /** Changes the dock, keeping only views the registry knows, and tells whoever draws it. */
  setDock(change: (was: Dock) => Dock): void {
    const next = known(change(this.layout), (view) => this.views.has(view));
    if (next === this.layout) return;
    this.layout = next;
    this.tell();
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** Every binding of every keymap. */
  bindings(): Binding[] {
    return this.keymaps.list().flatMap((one) => one.bindings);
  }

  /** The contexts that apply where the keyboard is, and those the app has entered. */
  contextsAt(at: Element | null): Set<string> {
    return new Set([...this.contexts.list().filter((one) => one.applies(at)).map((one) => one.id), ...this.inside]);
  }

  /** Runs what `press` is bound to where the keyboard is; whether anything ran. */
  press(press: string, at: Element | null, mac = false): boolean {
    return this.pressed(press, at, mac) !== null;
  }

  /** Runs what `press` is bound to where the keyboard is, and hands back the binding that ran, if one did. */
  pressed(press: string, at: Element | null, mac = false): Binding | null {
    const depth = (id: string) => this.contexts.get(id)?.depth ?? 0;
    for (const binding of resolve(this.bindings(), press, this.contextsAt(at), depth, mac)) {
      if (this.run(binding.command!)) return binding;
    }
    return null;
  }

  /** Runs a command by its id; whether it did anything. */
  run(id: string): boolean {
    const command = this.commands.get(id);
    return command ? command.run() !== false : false;
  }
}
