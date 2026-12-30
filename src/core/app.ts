// One editor's registries and its dock, held together. A binding draws it; recipes and agents register into it.

import type { Binding, Command, Context, Keymap } from './commands.ts';
import { commandsWithoutKeys, keysKept, resolve } from './commands.ts';
import { Dialogs } from './dialog.ts';
import type { MenuItem } from './menu.ts';
import { Menus } from './menu.ts';
import { Toasts } from './toast.ts';
import { Drawers } from './drawer.ts';
import { askWindow, isDesktop, WINDOW_COMMANDS } from './desktop.ts';
import type { Dock, DockNode, Group, Zone } from './dock.ts';
import { activate, close, fold, groupOf, groups, known, move, open, unfolded, withStrip } from './dock.ts';
import { NAV_COMMANDS, Navigation } from './navigate.ts';
import { FrameScheduler } from './frames.ts';
import type { ImmediatePanel } from './immediate.ts';
import type { PropertyGrid } from './props.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';
import { Selection } from './selection.ts';
import { Extensions } from './extensions.ts';
import type { FileSource } from './files.ts';
import { localFiles } from './localfiles.ts';
import type { Setting } from './settings.ts';
import { SettingValues } from './settings.ts';
import type { TableSource } from './windowed.ts';
import type { RowAction } from './picking.ts';
import type { Searcher } from './finding.ts';
import { paneStep } from './hotkeys.ts';
import { firstShownStop, focusLater, modalsOpen, typesText, usesPress } from './keyboard.ts';
import { Peeks } from './peek.ts';
import { Places } from './places.ts';
import type { MotionChoice } from './presence.ts';
import { calmOf } from './presence.ts';
import { Tokens } from './tokens.ts';

/** What in a view just opened is given the keyboard. */
const VIEW_STOPS = '[tabindex="0"], button';
/** What F6 goes round: the bar, the rail, a dock's groups, and anything else an app marks as a pane. */
const PANES = '[data-pane], [data-group]';
const FOCUSABLE = '[tabindex="0"], button:not([disabled]), input:not([disabled]), textarea, select, a[href]';
const paneOf = (at: Element | null): Element | null => at?.closest?.(PANES) ?? null;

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
  /** Keeps its tab open and its group unfolded. */
  stays?: boolean;
  /**
   * What becomes of the view while its panel is folded or put away (decision 0220): kept, hidden, as it was left, unless
   * this says `down`, which takes it down and builds it anew as it is shown again. For a view that holds much and loses
   * nothing by it, or that stops its work by being taken down.
   */
  putAway?: 'down';
  title: string;
  /** A widget's or an icon's name, for tabs and the rail. */
  glyph?: string;
  body: ViewBody;
  /** Contexts that bring it forward when entered (`app.enter('crop')` shows *Properties*), opening it if it was closed. */
  forward?: string[];
  /** The group it opens into when it was not open (and was not closed from somewhere it can go back to). */
  home?: string;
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

/**
 * Lines an app adds to every tab's menu (gap 205, Mythwright's pinning a tab to a channel), before the kit's Close and
 * Move: a function of the tab's view, none where it answers none.
 */
export interface TabLines extends Named {
  items: (view: string) => readonly MenuItem[];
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
  /** The surface the person is navigating (zoom, pan, drag), which the navigation commands act on. */
  readonly navigation = new Navigation();
  /** What a person may change; the app's own and those of the extensions that are on (decision 0006). */
  readonly settings = new Registry<Setting>('settings');
  readonly settingValues = new SettingValues(this.settings);
  /** Where files are opened from and saved to: `local` (this computer) is built in; extensions add more. */
  readonly fileSources = new Registry<FileSource>('file sources');
  /** The drawers (side menus, sheets) and which is open; each is given a command `drawer.<id>` and its key. */
  readonly drawers = new Drawers();
  /** The dialogs (a sheet over the page, with sections) and which is open; each is given `dialog.<id>` and its key. */
  readonly dialogs = new Dialogs();
  /** The menus (on a right-click, Shift+F10 or the menu key over what says `data-menu`), by name, and the one open. */
  readonly menus = new Menus();
  /** The toasts in the corner, and whether the page is waiting for its server. */
  readonly toasts = new Toasts();
  /**
   * The layout tokens (decision 0052): the values an app tunes by eye, applied while it runs (`apply`), on the page's
   * root as CSS variables and told to whoever listens, a value refused keeping the last good one.
   */
  readonly tokens = new Tokens();
  /** What looks through the app's things for the search of everything (decision 0043). */
  readonly searches = new Registry<Searcher>('searches');
  /** What may be done with the rows chosen in a table, offered in its bar (decision 0034). */
  readonly rowActions = new Registry<RowAction>('row actions');
  /** What an app adds to every tab's menu (gap 205), each a function of the tab's view. */
  readonly tabLines = new Registry<TabLines>('tab lines');
  /** The extensions offered, and those the person turned on (`docs/extensions.md`). */
  readonly extensions: Extensions = new Extensions(this);
  /** Addresses, each tab's walk, what a place keeps, the sets of tabs of each workspace (decision 0046). */
  readonly places: Places;
  /** Each tab's side peek (decision 0058): one thing more at its right, with a trail of its own. */
  readonly peeks = new Peeks();
  private layout: Dock;
  private readonly starting: Dock;
  private heard = new Set<Heard>();
  private chosenTool: string | null = null;
  private inside = new Set<string>();
  /** The commands made for tools, each with what takes it away again. */
  private madeForTools = new Map<string, () => void>();
  /** The commands made for drawers, each with what takes it away again. */
  private madeForDrawers = new Map<string, () => void>();
  /** The commands made for dialogs, each with what takes it away again. */
  private madeForDialogs = new Map<string, () => void>();

  constructor(layout: Dock) {
    this.layout = layout;
    this.starting = layout;
    this.contexts.add({ id: 'anywhere', name: 'Anywhere', depth: 0, applies: () => true });
    this.contexts.add({
      id: 'not-typing', name: 'Not typing in a box', depth: 1,
      applies: (at, press) => !typesText(at) && at?.tagName !== 'SELECT' && !(press && usesPress(at, press)),
    });
    this.fileSources.add(localFiles());
    for (const kind of ['heading', 'slider', 'toggle', 'button', 'choice', 'readout']) this.widgets.add({ id: kind, name: kind });
    this.tools.listen(() => this.toolsChanged());
    this.drawers.registry.listen(() => this.drawersChanged());
    this.dialogs.registry.listen(() => this.dialogsChanged());
    this.views.listen(() => this.viewsChanged());
    this.builtIns();
    this.places = new Places(this);
    this.peeksAdded();
    // In the desktop window, its buttons as commands of the palette (moonglass-136).
    if (isDesktop()) for (const one of WINDOW_COMMANDS) this.commands.add({ id: one.id, name: one.name, paletteOnly: true, run: () => askWindow(one.ask) });
  }

  /**
   * The side peek's commands, heard while the keyboard is in a peek (Esc shuts it, Alt and the arrows walk its trail,
   * Ctrl+Enter opens what it shows as a tab), and a tab's peek shut with the tab (decision 0058).
   */
  private peeksAdded(): void {
    const peekNow = (): string | null => (typeof document === 'undefined' ? null : (document.activeElement?.closest<HTMLElement>('[data-peek]')?.dataset.peek ?? null));
    this.contexts.add({ id: 'peek', name: 'In a side peek', depth: 3, applies: (at) => Boolean(at?.closest('[data-peek]')) });
    const shutting = (tab: string) => {
      this.peeks.close(tab);
      focusLater(() => document.querySelector<HTMLElement>(`[data-view="${CSS.escape(tab)}"] [data-peeked-from]`) ?? firstShownStop(document.querySelector(`[data-view="${CSS.escape(tab)}"]`), '[tabindex="0"], a, button'));
    };
    this.commands.add({ id: 'peek.close', name: 'Close the side peek', context: 'peek', shown: () => this.places.used(), run: () => (peekNow() ? (shutting(peekNow()!), true) : false) });
    this.commands.add({ id: 'peek.back', name: 'Side peek: go back', context: 'peek', shown: () => this.places.used(), run: () => this.peeks.step(peekNow() ?? '', -1) });
    this.commands.add({ id: 'peek.forward', name: 'Side peek: go forward', context: 'peek', shown: () => this.places.used(), run: () => this.peeks.step(peekNow() ?? '', 1) });
    this.commands.add({
      id: 'peek.tab',
      name: 'Open the side peek as a tab',
      shown: () => this.places.used(),
      context: 'peek',
      run: () => {
        const tab = peekNow();
        const address = tab && this.peeks.shown(tab);
        if (!tab || !address) return false;
        this.peeks.close(tab);
        return this.places.go(address, 'tab') === true;
      },
    });
    this.keymaps.add({
      id: 'moonglass.peek',
      bindings: [
        { keys: 'escape', command: 'peek.close', context: 'peek', layer: 'builtin' },
        { keys: 'alt+left', command: 'peek.back', context: 'peek', layer: 'builtin' },
        { keys: 'alt+right', command: 'peek.forward', context: 'peek', layer: 'builtin' },
        { keys: 'mod+enter', command: 'peek.tab', context: 'peek', layer: 'builtin' },
      ],
    });
    this.listen(() => {
      for (const tab of this.peeks.tabs()) if (!groupOf(this.dock.root, tab)) this.peeks.close(tab);
    });
  }

  /**
   * What every app is given: zoom, pan and nudge in the surface the person is in (`navigable`, any element marked
   * `data-navigable`), the tab keys of the group that has the keyboard, and their keys in the built-in layer, so a
   * person rebinds them in their own.
   */
  private builtIns(): void {
    // A tab's menu (what every dock's tab says it has): close it or the others in its group, or move it to another.
    this.menus.add({
      id: 'mg.tab',
      title: 'Tab',
      items: (view) => {
        if (!view) return [];
        const holder = groupOf(this.dock.root, view);
        const others = holder?.tabs.filter((one) => one !== view && !this.stays(one)) ?? [];
        const elsewhere = groups(this.dock.root).filter((one) => one.id !== holder?.id);
        const named = (id: string) => this.views.get(id)?.title ?? id;
        const own = this.tabLines.list().flatMap((one) => one.items(view));
        return [
          ...own,
          ...(own.length ? [{ kind: 'separator' as const }] : []),
          ...(this.stays(view) ? [] : [{ id: 'close', label: `Close ${named(view)}`, run: () => void this.closeTab(view) }]),
          // Each closed as its own close button would, stopping at one that asks first.
          { id: 'close-others', label: 'Close the others', disabled: !others.length, run: () => void others.every((one) => this.closeTab(one)) },
          { kind: 'separator' },
          {
            id: 'move',
            label: 'Move to',
            disabled: !elsewhere.length,
            items: elsewhere.map((one) => ({ id: `to-${one.id}`, label: `Beside ${one.tabs.map(named).slice(0, 2).join(', ') || one.id}`, run: () => this.moveTab(view, one.id, 'center', undefined) })),
          },
        ];
      },
    });
    this.contexts.add({ id: 'navigable', name: 'In a surface that zooms and pans', depth: 2, applies: (at) => Boolean(at?.closest('[data-navigable]')) && !at?.closest('[data-frame-board] [data-frame]') });
    const bindings: Binding[] = [];
    // Entering a surface chooses the target for a key. Listing its keys needs only the surface itself.
    const surface = () => typeof document !== 'undefined' && !!document.querySelector('[data-navigable]');
    const board = () => typeof document !== 'undefined' && !!document.querySelector('[data-frame-board]');
    for (const one of NAV_COMMANDS) {
      this.commands.add({ id: one.id, name: one.name, context: 'navigable', shown: surface, run: () => (this.navigation.active ? one.act(this.navigation.active) : false) });
      for (const keys of one.keys) bindings.push({ keys, command: one.id, context: 'navigable', layer: 'builtin' });
    }
    this.contexts.add({ id: 'frame-board', name: 'On a board of pages', depth: 3, applies: (at) => !!at && at.closest('[data-frame-board]') === at });
    this.contexts.add({ id: 'frame-page', name: 'Inside a board page', depth: 3, applies: (at) => !!at?.closest('[data-frame-board] [data-frame]') });
    for (const [action, name, keys] of [
      ['enter', 'Choose the page nearest the centre or enter the chosen page', 'enter'],
      ['back', 'Return to the board from the page', 'escape'],
      ['clear', 'Clear the chosen pages', 'escape'],
      ['next', 'Choose the next page', 'shift+pagedown'],
      ['previous', 'Choose the previous page', 'shift+pageup'],
      ['leave', 'Leave the board in one press', 'tab'],
    ] as const) {
      const command = 'board.' + action;
      const context = action === 'back' ? 'frame-page' : 'frame-board';
      this.commands.add({ id: command, name, context, shown: board, run: () => this.navigation.active?.boardKey?.(action) ?? false });
      bindings.push({ keys, command, context, layer: 'builtin' });
    }
    const groupNow = (): Group | undefined => {
      const at = typeof document === 'undefined' ? null : document.activeElement?.closest<HTMLElement>('[data-group]')?.dataset.group;
      const all = groups(this.dock.root);
      return all.find((one) => one.id === at) ?? all.find((one) => one.tabs.length > 1) ?? all[0];
    };
    const turn = (by: number) => () => {
      const holder = groupNow();
      if (!holder || holder.tabs.length < 2) return false;
      const at = holder.tabs.indexOf(holder.active ?? '');
      this.setDock((was) => activate(was, holder.tabs[(at + by + holder.tabs.length) % holder.tabs.length]!));
    };
    const several = () => groups(this.dock.root).some(one => one.tabs.length > 1);
    this.commands.add({ id: 'tabs.next', name: 'Next tab', shown: several, run: turn(1) });
    this.commands.add({ id: 'tabs.previous', name: 'Previous tab', shown: several, run: turn(-1) });
    this.commands.add({
      id: 'tabs.close',
      name: 'Close the tab showing',
      shown: () => groups(this.dock.root).some(one => one.tabs.some(tab => !this.stays(tab))),
      run: () => {
        const holder = groupNow();
        if (!holder?.active) return false;
        this.closeTab(holder.active);
      },
    });
    // Browsers keep Ctrl+Tab, Ctrl+W and Ctrl+PgUp/PgDn for their own tabs: those reach a desktop window only, and
    // the Alt keys beside them work everywhere.
    const tabKeys: [string, string][] = [
      ['ctrl+tab', 'tabs.next'],
      ['ctrl+shift+tab', 'tabs.previous'],
      ['ctrl+pagedown', 'tabs.next'],
      ['ctrl+pageup', 'tabs.previous'],
      ['alt+pagedown', 'tabs.next'],
      ['alt+pageup', 'tabs.previous'],
      ['mod+w', 'tabs.close'],
    ];
    for (const [keys, command] of tabKeys) bindings.push({ keys, command, context: 'anywhere', layer: 'builtin' });
    // A panel folded to a strip at its edge, and back: the group the keyboard is in, else the first.
    this.commands.add({
      id: 'panel.fold',
      name: 'Fold or unfold the panel',
      shown: () => groups(this.dock.root).some(one => this.canFold(one)),
      run: () => {
        const at = typeof document === 'undefined' ? null : document.activeElement?.closest<HTMLElement>('[data-group]')?.dataset.group;
        const all = groups(this.dock.root);
        const holder = all.find((one) => one.id === at) ?? all[0];
        if (!holder) return false;
        this.foldGroup(holder.id);
      },
    });
    bindings.push({ keys: 'mod+\\', command: 'panel.fold', context: 'anywhere', layer: 'builtin' });
    // F6 round the panes (the bar, the rail, each group of the dock), the keyboard going back where it was in each.
    this.commands.add({ id: 'panes.next', name: 'Go to the next pane', run: () => this.focusPane(1) });
    this.commands.add({ id: 'panes.previous', name: 'Go to the pane before', run: () => this.focusPane(-1) });
    bindings.push({ keys: 'f6', command: 'panes.next', context: 'anywhere', layer: 'builtin' }, { keys: 'shift+f6', command: 'panes.previous', context: 'anywhere', layer: 'builtin' });
    this.keymaps.add({ id: 'moonglass.builtin', bindings });
    if (typeof document !== 'undefined') document.addEventListener('focusin', (event) => this.remembered.set(paneOf(event.target as Element) ?? document.body, event.target as HTMLElement));
  }

  /** Whether this tab stays open and its group stays unfolded. */
  stays(id: string): boolean {
    return this.views.get(id)?.stays === true;
  }

  private canFold(group: Group): boolean {
    return group.tabs.length > 0 && !group.tabs.some(tab => this.stays(tab));
  }

  /** A move by drag or menu can land in a folded group. */
  moveTab(view: string, target: string, zone: Zone, index: number | undefined): void {
    this.setDock(was => {
      const next = move(was, view, target, zone, index);
      return this.stays(view) ? unfolded(next, view) : next;
    });
  }

  /**
   * Folds a group of the dock to a strip at its edge, or unfolds it (and shows `show` in it), sliding as it goes:
   * the slide is on only while it folds, so no other change of the dock moves.
   */
  foldGroup(id: string, to?: boolean, show?: string): void {
    const holder = groups(this.dock.root).find(one => one.id === id);
    if (!holder || ((to ?? !holder.folded) && !this.canFold(holder))) return;
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.add('mg-folding');
      clearTimeout(this.folding);
      this.folding = setTimeout(() => root.classList.remove('mg-folding'), 600);
    }
    this.setDock((was) => (show ? activate(fold(was, id, to), show) : fold(was, id, to)));
  }

  private folding: ReturnType<typeof setTimeout> | undefined;

  /**
   * The views in panels the dock has put away for want of room (decision 0186), each with the split whose part it is in:
   * `Workbench` says them as its window narrows and widens.
   */
  away: ReadonlyMap<string, string> = new Map();
  /** The split whose panel put away is shown over the middle just now, or none. */
  shownAway: string | null = null;

  // An address can arrive before the first measurement, and opening can restore a whole missing split.
  private awaitingPanel: string | null = null;

  /** Tell views outside the workbench (the rail in particular) when a resize changes which panels are visible. */
  setAway(away: ReadonlyMap<string, string>): void {
    const requested = this.awaitingPanel;
    this.awaitingPanel = null;
    const split = requested !== null ? away.get(requested) : undefined;
    if (requested !== null && split !== undefined && split !== this.shownAway) {
      this.away = away;
      if (this.shownAway !== null) this.handOn(requested);
      this.showAway(split);
      this.focusView(requested);
      return;
    }
    // What was opened stands in no part put away, so nothing is to stay over it (decision 0186).
    const covered = requested !== null && split === undefined && this.shownAway !== null && groupOf(this.dock.root, requested) !== null;
    const closed = covered || (this.shownAway !== null && ![...away.values()].includes(this.shownAway));
    if (!closed && away.size === this.away.size && [...away].every(([view, split]) => this.away.get(view) === split)) return;
    this.away = away;
    if (covered) this.handOn(requested);
    if (closed) this.shownAway = null;
    this.tell();
  }

  /**
   * The panel over the middle goes because something was opened: the keyboard leaves it at once, for what was opened
   * where that is drawn, so that no letter lands in what is going; and the panel does not give it back to its mark.
   * A keyboard somewhere else, or in a dialog, is left where it is.
   */
  private handOn(id: string): void {
    if (typeof document === 'undefined' || modalsOpen().length) return;
    const at = document.activeElement as HTMLElement | null;
    const over = document.querySelector('.mg-part-over:not([data-presence="leaving"], [hidden])');
    if (!over || (at && at !== document.body && !over.contains(at))) return;
    over.setAttribute('data-handed', '');
    const view = document.querySelector<HTMLElement>(`[data-view="${CSS.escape(id)}"]`);
    if (view && !over.contains(view) && view.getClientRects().length > 0) {
      const stop = firstShownStop(view, VIEW_STOPS);
      if (!stop && !view.hasAttribute('tabindex')) view.tabIndex = -1;
      const target = stop ?? view;
      target.setAttribute('data-opened', '');
      target.addEventListener('blur', () => target.removeAttribute('data-opened'), { once: true });
      target.focus({ preventScroll: true });
      // What it holds may be drawn a frame later: the keyboard goes on to it, unless it has been moved.
      if (!stop) focusLater(() => firstShownStop(view, VIEW_STOPS), { still: true, opened: true });
    }
    if (over.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  /** Shows a panel put away over the middle (and `view` in it), or none. */
  showAway(split: string | null, view?: string): void {
    this.awaitingPanel = null;
    this.shownAway = split;
    this.setDock((was) => (view ? activate(was, view) : { ...was }));
  }

  /** Draws a group's tab strip, or not (decision 0070): a group with none shows one view at a time in place. */
  stripGroup(id: string, on: boolean): void {
    this.setDock((was) => withStrip(was, id, on));
  }

  /** Where the keyboard last was in each pane, so F6 goes back to it. */
  private remembered = new WeakMap<Element, HTMLElement>();

  /** Gives the keyboard to the next pane (`1`) or the one before (`-1`); whether there was one. */
  focusPane(way: 1 | -1): boolean {
    if (typeof document === 'undefined' || modalsOpen().length) return false;
    const panes = [...document.querySelectorAll<HTMLElement>(PANES)].filter((one) => one.getClientRects().length > 0 && !one.parentElement?.closest(PANES));
    const at = paneStep(panes.length, panes.indexOf(paneOf(document.activeElement) as HTMLElement), way);
    const pane = at === null ? undefined : panes[at];
    if (!pane) return false;
    const was = this.remembered.get(pane);
    const to = was?.isConnected && pane.contains(was) ? was : pane.querySelector<HTMLElement>(FOCUSABLE);
    (to ?? pane).focus();
    return true;
  }

  /** What the app says of motion (decision 0048): `system` (the default), `on` or `off`. */
  get motion(): MotionChoice {
    return this.motionChoice;
  }

  /**
   * Says how things move, for every part at once: presence, the glide, the slide stage, the backdrop and the style
   * sheet's tokens (`data-motion`). `on` moves whatever the system asks; `off` never moves; `system` follows it.
   */
  setMotion(choice: MotionChoice): void {
    this.motionChoice = choice;
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.dataset.motionChoice = choice;
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      root.dataset.motion = calmOf(choice, reduced) ? 'calm' : 'eased';
    }
    this.tell();
  }

  private motionChoice: MotionChoice = 'system';

  /** The person's own keys: the last layer, over a package's and the built-in. */
  ownKeys(): readonly Binding[] {
    return this.own;
  }

  /** Sets the person's own keys (the app keeps them where it keeps a person's settings, told by `listen`). */
  setOwnKeys(next: readonly Binding[]): void {
    this.own = next.map((one) => ({ ...one, layer: 'own' }));
    this.ownTaken?.();
    this.ownTaken = this.keymaps.add({ id: 'moonglass.own', bindings: this.own });
    this.tell();
  }

  private own: Binding[] = [];
  private ownTaken: (() => void) | null = null;

  /** The commands made for views: `view.open.<id>`, unless the app registered its own. */
  private madeForViews = new Map<string, () => void>();

  private viewsChanged(): void {
    const views = this.views.list();
    for (const view of views) {
      // A view made for an address (an order's page) is reached by its address, not a command of its own.
      if (view.id.startsWith('/')) continue;
      const id = `view.open.${view.id}`;
      if (this.commands.has(id)) continue;
      this.madeForViews.set(id, this.commands.add({ id, name: `Open view: ${view.title}`, run: () => this.openView(view.id) }));
    }
    for (const [id, remove] of this.madeForViews) {
      if (views.some((view) => `view.open.${view.id}` === id)) continue;
      remove();
      this.madeForViews.delete(id);
    }
  }

  /**
   * Opens a view and shows it: where it was, or in its home group, or the first; the keyboard is given to it, and a panel
   * put away that is shown over the middle goes (decision 0186), unless the view is in it. In place, one of the group
   * places go in is gone to there. `behind` is for what an app opens by itself while somebody is writing: the view is
   * opened and chosen where it belongs, the panel over the middle stays, and the keyboard stays where it is. In the very
   * group that has the keyboard it is a tab there and not chosen, or what is written in would go out of sight.
   */
  openView(id: string, { behind = false }: { behind?: boolean } = {}): void {
    // Shown one thing at a time (decision 0046), a view of the group places go in is gone to there, a step back from.
    const home = this.views.get(id)?.home;
    if (this.places.mode === 'in-place' && (home === undefined || home === this.places.group) && !groupOf(this.dock.root, id)) {
      if (behind) this.places.goBehind(this.places.addressOf(id));
      else this.places.go(this.places.addressOf(id), 'here');
    } else {
      const writing = behind && typeof document !== 'undefined' ? document.activeElement?.closest<HTMLElement>('[data-view]')?.dataset.view : undefined;
      this.setDock(was => {
        const next = unfolded(open(was, id, home, this.starting.places ?? this.starting.root), id);
        const kept = writing !== undefined && groupOf(was.root, writing)?.active === writing && groupOf(next.root, writing)?.tabs.includes(id);
        return kept ? activate(next, writing) : next;
      });
    }
    if (!behind) this.revealPanel(id, true);
  }

  private panelOf(holder: Group | null): string | undefined {
    if (!holder) return;
    for (const tab of holder.tabs) {
      const split = this.away.get(tab);
      if (split !== undefined) return split;
    }
  }

  /** Reveal an opened tab even if its panel is a strip. A new tab can use a neighbour's mark. */
  revealPanel(id: string, focus: boolean): void {
    const split = this.panelOf(groupOf(this.dock.root, id));
    if (split !== undefined && this.shownAway !== split) {
      if (this.shownAway !== null) this.handOn(id);
      this.showAway(split);
    }
    this.awaitingPanel = split === undefined ? id : null;
    if (focus || split !== undefined) this.focusView(id);
    // The dock says at its next drawing whether the panel over the middle goes: a place shown anew in its own tab draws none.
    if (split === undefined && this.shownAway !== null) this.tell();
  }

  /** Whether a view of the dock stands under the panel shown over the middle. */
  private covered(id: string): boolean {
    const find = (node: DockNode): DockNode | undefined => (node.kind === 'group' ? undefined : node.id === this.shownAway ? node : (find(node.first) ?? find(node.second)));
    const under = this.shownAway === null ? undefined : find(this.dock.root);
    return under !== undefined && groupOf(under, id) !== null;
  }

  private focusView(id: string): void {
    // Given in the next frame, as the view is drawn, unless the keyboard has gone somewhere chosen since (0056), or is in
    // the view already: a field of it given the keyboard in between (even the one that held it before the view was
    // shown again) keeps it. Given still: the view opens where it stands (its top, or where it was left), never scrolled
    // to its first stop, which in a page of prose may be a table far down (0.72.0).
    focusLater(
      () => {
        const view = document.querySelector<HTMLElement>(`[data-view="${CSS.escape(id)}"]`);
        if (view?.contains(document.activeElement)) return null;
        // The first it can take, shown: never one hidden until something else is (a full screen's Exit).
        const stop = firstShownStop(view, VIEW_STOPS);
        if (stop || !view?.closest('.mg-part-over:not([hidden])')) return stop;
        // An empty Inspector has no controls. Keep the keyboard in its tab without adding a Tab stop.
        view.tabIndex = -1;
        return view;
      },
      { still: true, opened: true },
    );
  }

  /** Closes a tab, asking first where it holds unsaved changes (decision 0046); whether it closed. */
  closeTab(id: string): boolean {
    return this.places.close(id);
  }

  /** Closes an open view unless it stays or is folded away. Otherwise shows it. */
  toggleView(id: string, into?: string): void {
    const holder = groupOf(this.dock.root, id);
    const split = this.panelOf(holder);
    const hidden = split !== undefined ? this.shownAway !== split || holder?.active !== id : this.covered(id);
    if (this.stays(id) || holder?.folded || hidden) return this.openView(id);
    if (holder) return this.setDock(was => close(was, id));
    this.setDock(was => unfolded(open(was, id, into ?? this.views.get(id)?.home, this.starting.places ?? this.starting.root), id));
    this.revealPanel(id, false);
  }

  /** The commands no key reaches, that are not palette-only: none, where every command is reachable by keyboard. */
  unreachable(): Command[] {
    return commandsWithoutKeys(this.commands.list(), this.bindings());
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

  /** Keeps each drawer's command (open it, or close it if open) and its key as the drawers registry changes. */
  private drawersChanged(): void {
    const drawers = this.drawers.list();
    for (const drawer of drawers) {
      const id = `drawer.${drawer.id}`;
      if (this.commands.has(id)) continue;
      this.madeForDrawers.set(id, this.commands.add({ id, name: `Open or close the ${drawer.title}`, run: () => this.drawers.toggle(drawer.id) }));
    }
    for (const [id, remove] of this.madeForDrawers) {
      if (drawers.some((drawer) => `drawer.${drawer.id}` === id)) continue;
      remove();
      this.madeForDrawers.delete(id);
    }
    const bindings: Binding[] = drawers.flatMap((drawer) => {
      const keys = drawer.key ? keysKept(drawer.key) : null;
      return keys ? [{ keys, command: `drawer.${drawer.id}`, context: 'anywhere', layer: 'builtin' as const }] : [];
    });
    this.keymaps.add({ id: 'moonglass.drawers', bindings });
  }

  /** Keeps each dialog's command (open it, or close it if open) and its key as the dialogs registry changes. */
  private dialogsChanged(): void {
    const dialogs = this.dialogs.list();
    for (const dialog of dialogs) {
      const id = `dialog.${dialog.id}`;
      if (this.commands.has(id)) continue;
      this.madeForDialogs.set(id, this.commands.add({ id, name: `Open or close ${dialog.title}`, run: () => this.dialogs.toggle(dialog.id) }));
    }
    for (const [id, remove] of this.madeForDialogs) {
      if (dialogs.some((dialog) => `dialog.${dialog.id}` === id)) continue;
      remove();
      this.madeForDialogs.delete(id);
    }
    const bindings: Binding[] = dialogs.flatMap((dialog) => {
      const keys = dialog.key ? keysKept(dialog.key) : null;
      return keys ? [{ keys, command: `dialog.${dialog.id}`, context: 'anywhere', layer: 'builtin' as const }] : [];
    });
    this.keymaps.add({ id: 'moonglass.dialogs', bindings });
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

  private revision = 0;

  /** Changes only when a whole layout takes the place of the last one, even at identical sizes. */
  get layoutRevision(): number {
    return this.revision;
  }

  /** Changes the dock, keeping only views the registry knows, and tells whoever draws it. */
  setDock(change: (was: Dock) => Dock): void {
    // Dock edits spread their input. A fresh mark for this call distinguishes them from a saved
    // dock (even one from this window). Keep the mark out of the result and of saved layouts.
    const edit = Symbol();
    const current = { ...this.layout, [edit]: true };
    const result: Dock & { [edit]?: boolean } = change(current);
    const { [edit]: continued, ...dock } = result;
    const next = known(dock, (view) => this.views.has(view));
    if (!continued) this.revision++;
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
  contextsAt(at: Element | null, press?: string): Set<string> {
    return new Set([...this.contexts.list().filter((one) => one.applies(at, press)).map((one) => one.id), ...this.inside]);
  }

  /** Runs what `press` is bound to where the keyboard is; whether anything ran. */
  press(press: string, at: Element | null, mac = false): boolean {
    return this.pressed(press, at, mac) !== null;
  }

  /** Runs what `press` is bound to where the keyboard is, and hands back the binding that ran, if one did. */
  pressed(press: string, at: Element | null, mac = false): Binding | null {
    const depth = (id: string) => this.contexts.get(id)?.depth ?? 0;
    for (const binding of resolve(this.bindings(), press, this.contextsAt(at, press), depth, mac)) {
      // Only unmodified and Shift function keys newly reach us from a box (0.365.0).
      if (this.madeForDialogs.has(binding.command!) && binding.command !== `dialog.${this.dialogs.open}` &&
          typesText(at) && /^(shift\+)?f([1-9]|1[0-9]|2[0-4])$/.test(press) &&
          typeof document !== 'undefined' && modalsOpen().length) return null;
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
