// Places (decision 0046): an address for every view, a walk for every tab with Back and Forward along it, a set of
// tabs for each workspace, what a place keeps (its scroll, its selection, its open panels, a draft) so it is shown
// again as it was left, a breadcrumb, and a question before unsaved changes are let go of. The rules are the pure
// ones of `address.ts`; this holds them together over the app's dock. The browser's own history is a door the
// binding gives it (`hearAddress`), so all of this is tested without a page.
//
// Two ways of showing, as Mythwright's client has: `tabs` (a desktop window, an editor: a place opened from outside a
// tab is a tab of its own) and `in-place` (a web page: one thing at a time where places open, the browser's tabs
// being the tabs). Either way, a place gone on to from inside a tab (a line of a list, a crumb) is shown in that
// tab's place, a step of its walk.

import type { MoonGlass, View, ViewBody } from './app.ts';
import type { Dock, Group } from './dock.ts';
import { close, groupOf, groups, open, swap, unfolded, views as viewsOf } from './dock.ts';
import { typesText } from './keyboard.ts';
import type { Named } from './registry.ts';
import { Registry } from './registry.ts';
import type { Crumb, LeavingAnswer, Params, Walk } from './address.ts';
import { canStep, fillPath, leavingAsks, parked, readAddress, routeOf, setsTo, stepped, thingOf, trailOf, walked, walkOf } from './address.ts';

/** A place as a route reads it: its address, its route, its values, how it is shown (`#at`) and its query. */
export interface Place {
  address: string;
  route: string;
  params: Params;
  query: Params;
  at?: string;
}

/**
 * A kind of place, registered by name. `view` shows a view registered as any is (a list, a board); `make` makes a view
 * for each address of it (an order's page), whose tab is the address. `up` names the place above it, for the
 * breadcrumb.
 */
export interface Route extends Named {
  path: string;
  title: (place: Place) => string;
  view?: string;
  make?: (place: Place) => ViewBody;
  glyph?: string;
  /** The group it opens into as a tab of its own; else where places open. */
  home?: string;
  up?: (place: Place) => string | null;
  /**
   * What the app draws in a side peek's head after the place's title (gap 143, Mythwright's article drawer's site and
   * Open in browser): children of the binding's, which the core does not read.
   */
  headActs?: (place: Place) => unknown;
  /**
   * A side peek showing it says no title in its head (gap 182, Mythwright's drawer beside the page it is of): what it
   * shows heads itself, as a drawer's row of tabs (`ViewTabs look="drawer"`) does. The peek is still named by its title.
   */
  untitled?: boolean;
}

/** A workspace: a set of tabs of its own, kept while another is shown; `start` is what it shows the first time. */
export interface Workspace extends Named {
  name: string;
  start?: () => Dock;
}

/** What the browser's history is to the places: told of each step, asked to go back and on, and to open apart. */
export interface Door {
  push(address: string, depth: number): void;
  replace(address: string, depth: number): void;
  back(): void;
  forward(): void;
  apart(address: string): void;
}

/** A set of tabs as kept for a workspace: the dock and each tab's walk. */
export interface TabSet {
  dock: Dock;
  walks: Record<string, Walk>;
}

/** What the places keep across a reload, where the app keeps it: the workspace showing and every set. */
export interface PlacesSaved {
  workspace: string | null;
  sets: Record<string, TabSet>;
}

/** A question being asked before unsaved changes are let go of. */
export interface Asking {
  /** The thing with the unsaved changes, and what it is called. */
  thing: string;
  title: string;
  /** Whether it can be saved from here (it is drawn, with a way to save). */
  canSave: boolean;
  /** A refusal of the last Save, said under the question. */
  refused?: string;
  /** Whether it is asked as the thing's tab is closed, or as something else is opened in its place. */
  why: 'close' | 'go';
}

/**
 * The leaving question in the app's words (gap 136): each a function of what has the changes and why it is asked (its
 * tab closing, or something opened in its place); the kit's own words where the app gives none. `look: 'plain'` asks
 * in a small dialog with no bar, its title over its words (0114).
 */
export interface LeavingWords {
  title?: (title: string, why: 'close' | 'go') => string;
  said?: (title: string, why: 'close' | 'go') => string;
  stay?: (why: 'close' | 'go') => string;
  discard?: (why: 'close' | 'go') => string;
  save?: (why: 'close' | 'go') => string;
  look?: 'plain';
}

const KEPT_UNSAVED = 'mg.unsaved';
const KEPT_SELECTION = 'mg.selection';

/** Whether the keyboard is in a box written in, where Alt and the arrows move the caret on some systems. */
const typing = (): boolean => typeof document !== 'undefined' && typesText(document.activeElement);

type Heard = () => void;
type Then = () => void;

export class Places {
  readonly routes = new Registry<Route>('routes');
  readonly workspaces = new Registry<Workspace>('workspaces');
  /** `tabs` or `in-place`; the binding or the app sets it. */
  mode: 'tabs' | 'in-place' = 'tabs';
  /** The group places open in and go on in; the first group where it is not there. */
  group = 'main';
  private app: MoonGlass;
  private walks = new Map<string, Walk>();
  private kept = new Map<string, Map<string, unknown>>();
  private behind: string[] = [];
  private saves = new Map<string, () => Promise<true | string> | true | string>();
  /** How the leaving question is asked, in the app's words (gap 136); the kit's where the app sets none. */
  leavingWords: LeavingWords = {};
  private sets: Record<string, TabSet> = {};
  private here: string | null = null;
  private door: Door | null = null;
  private depth = 0;
  private top = 0;
  private asked: (Asking & { then: Then }) | null = null;
  private showingWas: string | null = null;
  private made = new Set<string>();
  /** Set while the places change the dock themselves, which say the address they come to as they do. */
  private going = false;
  /** The tab that walked last, whose walk the browser's Back and Forward go along. */
  private walking: string | null = null;
  private heard = new Set<Heard>();
  private madeForWorkspaces = new Map<string, () => void>();

  constructor(app: MoonGlass) {
    this.app = app;
    this.routes.listen(() => this.ensureAll());
    this.workspaces.listen(() => this.workspacesChanged());
    app.listen(() => this.dockChanged());
    const step = (way: -1 | 1) => () => (typing() ? false : this.step(way, this.withKeyboard()));
    app.commands.add({ id: 'place.back', name: 'Go back', shown: () => this.used(), run: step(-1) });
    app.commands.add({ id: 'place.forward', name: 'Go forward', shown: () => this.used(), run: step(1) });
    app.commands.add({ id: 'place.up', name: 'Go up the breadcrumb', shown: () => this.used(), run: () => (typing() ? false : this.up(this.withKeyboard())) });
    app.commands.add({ id: 'workspace.next', name: 'Go to the next workspace', shown: () => this.workspaces.list().length > 1, run: () => this.nextWorkspace() });
    app.keymaps.add({
      id: 'moonglass.places',
      bindings: [
        { keys: 'alt+left', command: 'place.back', context: 'anywhere', layer: 'builtin' },
        { keys: 'alt+right', command: 'place.forward', context: 'anywhere', layer: 'builtin' },
        { keys: 'alt+up', command: 'place.up', context: 'anywhere', layer: 'builtin' },
        { keys: 'alt+shift+w', command: 'workspace.next', context: 'anywhere', layer: 'builtin' },
      ],
    });
  }

  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  private tell(): void {
    for (const one of this.heard) one();
  }

  // ---- Addresses ----

  /** The place an address is, by the routes registered; `null` where none reads it. */
  placeAt(address: string): Place | null {
    const read = readAddress(address);
    const found = routeOf(this.routes.list(), read.path);
    if (!found) return null;
    const place: Place = { address, route: found.route.id, params: found.params, query: read.query };
    if (read.at !== undefined) place.at = read.at;
    return place;
  }

  /** The tab an address is shown in: a route's view, a view made for the address, or a view of that name (`/<id>`). */
  tabFor(address: string): string | null {
    const read = readAddress(address);
    const found = routeOf(this.routes.list(), read.path);
    if (found) return found.route.view ?? (found.route.make ? thingOf(address) : null);
    const id = read.path.slice(1);
    return id && !id.includes('/') && this.app.views.has(id) ? id : null;
  }

  /** The address of what a tab shows: where its walk is, else its route's path, else `/<id>`. */
  addressOf(tab: string): string {
    const walk = this.walks.get(tab);
    if (walk) return walk.steps[walk.at]!;
    if (tab.startsWith('/')) return tab;
    const route = this.routes.list().find((one) => one.view === tab);
    return (route && fillPath(route.path, {})) ?? `/${tab}`;
  }

  /** What an address is called: its route's title, else its view's. */
  titleOf(address: string): string {
    const place = this.placeAt(address);
    const route = place && this.routes.get(place.route);
    if (route && place) return route.title(place);
    const tab = this.tabFor(address);
    return (tab && this.app.views.get(tab)?.title) ?? address;
  }

  /** The breadcrumb's trail to an address: where it was opened from, else the places above it. */
  trail(address: string): Crumb[] {
    return trailOf(address, (at) => {
      const place = this.placeAt(at);
      return (place && this.routes.get(place.route)?.up?.(place)) ?? null;
    }, (at) => this.titleOf(at));
  }

  /** Registers the view a made tab is, where it is not; whether the tab is a view now. */
  private ensure(tab: string): boolean {
    if (this.app.views.has(tab)) return true;
    if (!tab.startsWith('/')) return false;
    const place = this.placeAt(tab);
    const route = place && this.routes.get(place.route);
    if (!place || !route?.make) return false;
    const view: View = { id: tab, title: route.title(place), body: route.make(place) };
    if (route.glyph) view.glyph = route.glyph;
    this.made.add(tab);
    this.app.views.add(view);
    return true;
  }

  /** Every made tab of the dock and of the sets kept, made where it can be (the routes registered after a layout was read). */
  private ensureAll(): void {
    for (const tab of this.tabsEverywhere()) this.ensure(tab);
  }

  private tabsEverywhere(): Set<string> {
    const all = new Set(viewsOf(this.app.dock.root));
    for (const [workspace, set] of Object.entries(this.sets)) if (workspace !== this.here) for (const tab of viewsOf(set.dock.root)) all.add(tab);
    return all;
  }

  /** Lets go of made views no set shows, and of what was kept for things neither shown nor lately left. */
  private tidy(): void {
    const tabs = this.tabsEverywhere();
    for (const tab of [...this.made]) {
      if (tabs.has(tab)) continue;
      this.made.delete(tab);
      this.app.views.remove(tab);
    }
    const things = new Set<string>(this.behind);
    for (const tab of tabs) things.add(thingOf(this.addressOf(tab)));
    for (const set of Object.values(this.sets)) for (const walk of Object.values(set.walks)) things.add(thingOf(walk.steps[walk.at]!));
    for (const thing of [...this.kept.keys()]) if (!things.has(thing)) this.kept.delete(thing);
  }

  /** The group places go on in. */
  private placeGroup(): Group | undefined {
    const all = groups(this.app.dock.root);
    return all.find((one) => one.id === this.group) ?? all[0];
  }

  /** The tab showing where places go on. */
  showing(): string | null {
    return this.placeGroup()?.active ?? null;
  }

  /** The address showing where places go on. */
  current(): string | null {
    const tab = this.showing();
    return tab === null ? null : this.addressOf(tab);
  }

  /** A tab's walk, as it is now. */
  walkOf(tab: string): Walk {
    return this.walks.get(tab) ?? walkOf(this.addressOf(tab));
  }

  /** Place commands belong to an app with routes, walks or a peek, wherever the keyboard is. */
  used(): boolean {
    return this.routes.list().length > 0 || this.mode === 'in-place' || this.walks.size > 0 || this.app.peeks.tabs().length > 0;
  }

  // ---- Going ----

  /**
   * Goes to an address: `here` in the place of the tab showing (a step of its walk), `tab` in a tab of its own (shown
   * where it is open), `apart` in a tab of the browser's own. The default is `here` in place, `tab` in tabs. Leaving
   * unsaved changes asks first. True where it went, false where it waits on the question, a sentence where nothing is
   * at the address.
   */
  go(address: string, how?: 'here' | 'tab' | 'apart', within?: string): true | false | string {
    return this.gone(address, how, within, false);
  }

  /** `go` in place for what is opened behind (`app.openView`): a panel shown over the middle stays, and the keyboard. */
  goBehind(address: string): true | false | string {
    return this.gone(address, 'here', undefined, true);
  }

  private gone(address: string, how: 'here' | 'tab' | 'apart' | undefined, within: string | undefined, behind: boolean): true | false | string {
    const tab = this.tabFor(address);
    if (!tab || !this.ensure(tab)) return `Nothing is at ${address}: it may have been moved or taken away. Go back, or choose it again where it is listed.`;
    const way = how ?? (this.mode === 'in-place' ? 'here' : 'tab');
    if (way === 'apart') {
      this.door?.apart(address);
      return true;
    }
    if (way === 'tab' && this.mode === 'tabs') return this.openTab(tab, address);
    const showing = this.open(within) ?? this.showing();
    if (showing && thingOf(this.addressOf(showing)) !== thingOf(address)) {
      const left = thingOf(this.addressOf(showing));
      if (leavingAsks('go', this.unsaved(left))) {
        this.ask(left, () => this.goHere(tab, address, true, showing, behind), 'go');
        return false;
      }
    }
    this.goHere(tab, address, true, showing ?? undefined, behind);
    return true;
  }

  /**
   * Whether going to `address` in `tab` changes only how the thing showing there is shown (its `#`): nobody opened
   * anything then, and a panel over the middle may be the very one that changes it, so it stays (decision 0186).
   */
  private onlyShownAnew(tab: string, address: string): boolean {
    const away = this.app.away.get(tab);
    if (groupOf(this.app.dock.root, tab)?.active !== tab || (away !== undefined && away !== this.app.shownAway)) return false;
    const was = this.addressOf(tab);
    return was !== address && thingOf(was) === thingOf(address);
  }

  /** Opens a place in a tab of its own, or shows the tab it is in, how it is shown changed in its walk. */
  private openTab(tab: string, address: string): true {
    this.showTab(tab, address, this.walks.get(tab), true);
    this.pushed(address);
    return true;
  }

  /** Somebody who goes to a place unfolds its panel (`unfold`). A reload, Back or Forward leaves a panel the person folded. */
  private showTab(tab: string, address: string, walk: Walk | undefined, unfold: boolean): void {
    const home = this.homeOf(tab, address);
    const anew = this.onlyShownAnew(tab, address);
    this.walks.set(tab, walk ? walked(walk, address) : walkOf(address));
    this.quietly(() => this.app.setDock(was => {
      const next = open(was, tab, home);
      return unfold ? unfolded(next, tab) : next;
    }));
    if (!anew) this.app.revealPanel(tab, false);
  }

  /** Walking away from a staying tab keeps it beside the destination. */
  private replaceTab(showing: string, tab: string): void {
    this.quietly(() => this.app.setDock(was => {
      const next = this.app.stays(showing) ? open(was, tab, groupOf(was.root, showing)?.id) : swap(was, showing, tab);
      return unfolded(next, tab);
    }));
  }

  /** Shows a place in the place of the tab showing, a step of its walk (`push`), or where the walk already is. */
  private goHere(tab: string, address: string, push: boolean, within?: string, behind = false): void {
    const showing = this.open(within) ?? this.showing();
    const anew = showing === tab && this.onlyShownAnew(tab, address);
    this.walking = tab;
    if (showing === null) {
      this.walks.set(tab, walkOf(address));
      this.quietly(() => this.app.setDock((was) => unfolded(open(was, tab, this.placeGroup()?.id), tab)));
    } else {
      const walk = walked(this.walkOf(showing), address);
      // How a thing is shown (its `#`) changed in place is no step of the browser's.
      if (walk.steps.length === this.walkOf(showing).steps.length && walk.at === this.walkOf(showing).at) push = false;
      this.walks.delete(showing);
      this.walks.set(tab, walk);
      if (showing !== tab) this.replaceTab(showing, tab);
      else this.tell();
    }
    if (push) this.pushed(address);
    else this.door?.replace(address, this.depth);
    this.tidy();
    if (!anew && !behind) this.app.revealPanel(tab, false);
  }

  private quietly(change: () => void): void {
    const was = this.going;
    this.going = true;
    try {
      change();
    } finally {
      this.going = was;
    }
  }

  private pushed(address: string): void {
    if (!this.door) return;
    this.depth += 1;
    this.top = this.depth;
    this.door.push(address, this.depth);
  }

  /** Goes a step back (`-1`) or on (`1`) along the walk of the tab showing; whether there was one. Nothing is asked. */
  step(way: -1 | 1, within?: string): boolean {
    const showing = this.open(within) ?? this.showing();
    if (!showing || !canStep(this.walkOf(showing), way)) return false;
    this.walking = showing;
    // With the browser's history, its own step is taken, and heard as the address it comes to (`arrived`).
    if (this.door && (way === -1 ? this.depth > 0 : this.depth < this.top)) {
      if (way === -1) this.door.back();
      else this.door.forward();
      return true;
    }
    return this.stepNow(way, showing);
  }

  private stepNow(way: -1 | 1, within?: string): boolean {
    const showing = this.open(within) ?? this.showing();
    if (!showing) return false;
    const walk = stepped(this.walkOf(showing), way);
    const address = walk.steps[walk.at]!;
    const tab = this.tabFor(address);
    if (!tab || !this.ensure(tab)) return false;
    const anew = tab === showing && this.onlyShownAnew(tab, address);
    this.walks.delete(showing);
    this.walks.set(tab, walk);
    this.walking = tab;
    if (tab !== showing) this.replaceTab(showing, tab);
    else this.tell();
    this.door?.replace(address, this.depth);
    this.tidy();
    if (!anew) this.app.revealPanel(tab, false);
    return true;
  }

  /**
   * The browser came to an address by itself: Back or Forward (`depth` said, the step it was), an address typed or a
   * reload (`depth` null). Shown where the walk is, a step back or on where it is that, and in place otherwise; no
   * step of the browser's history is made, and nothing is asked.
   */
  arrived(address: string, depth: number | null): void {
    // A step of the browser's is a step along the walk of the tab that walked last (else the one showing where places
    // go), whatever tab made the step it comes to.
    if (depth !== null) {
      const way: -1 | 1 = depth < this.depth ? -1 : 1;
      this.depth = depth;
      const showing = this.open(this.walking ?? undefined) ?? this.showing();
      if (showing && canStep(this.walkOf(showing), way)) {
        this.stepNow(way, showing);
        return;
      }
    }
    const tab = this.tabFor(address);
    if (tab === null || !this.ensure(tab)) return;
    // In tabs, an address come to by itself is a tab, shown where it is open and opened where it is not.
    if (this.mode === 'tabs') {
      this.showTab(tab, address, this.walkOf(tab), false);
      this.door?.replace(this.addressOf(tab), this.depth);
      this.tidy();
      return;
    }
    this.goHere(tab, address, false);
  }

  /**
   * Shows `address` in a tab as if it had just been opened (decision 0232: nobody is signed in any more): no step stands
   * before it, and what each place walked kept is let go of. The browser's own steps stay the browser's.
   */
  restart(tab: string, address: string): void {
    for (const step of this.walkOf(tab).steps) this.forget(step);
    this.walks.set(tab, walkOf(address));
    this.top = this.depth;
    this.door?.replace(address, this.depth);
    this.tidy();
    this.tell();
  }

  /** Goes up the breadcrumb, in the same tab; whether there was a place above. */
  up(within?: string): boolean {
    const tab = this.open(within) ?? this.showing();
    const trail = tab ? this.trail(this.addressOf(tab)) : [];
    const above = trail[trail.length - 2];
    if (!above) return false;
    return this.go(above.address, 'here', tab ?? undefined) !== false;
  }

  /** The group a tab opens into: its route's home, else where places go for a made one, else its view's home. */
  private homeOf(tab: string, address: string): string | undefined {
    const route = this.placeAt(address);
    return (route && this.routes.get(route.route)?.home) ?? (tab.startsWith('/') ? this.placeGroup()?.id : this.app.views.get(tab)?.home);
  }

  /** `tab` where it is a tab of the dock, else nothing. */
  private open(tab: string | undefined | null): string | null {
    return tab && groupOf(this.app.dock.root, tab) ? tab : null;
  }

  /** The tab showing where the keyboard is (a view's), else nothing. */
  private withKeyboard(): string | undefined {
    if (typeof document === 'undefined') return undefined;
    const view = document.activeElement?.closest<HTMLElement>('[data-view]')?.dataset.view;
    return view && groupOf(this.app.dock.root, view)?.active === view ? view : undefined;
  }

  /** Gives the places the browser's history (the binding does), the step it is at counted from here. */
  useDoor(door: Door | null): void {
    this.door = door;
    this.depth = 0;
    this.top = 0;
    const now = this.current();
    if (door && now) door.replace(now, 0);
  }

  // ---- What a place keeps ----

  /** What a thing keeps under `name`, where it keeps anything. */
  recall<T>(thing: string, name: string): T | undefined {
    return this.kept.get(thingOf(thing))?.get(name) as T | undefined;
  }

  /** Keeps `value` under `name` for a thing, until the thing is let go of. */
  keep(thing: string, name: string, value: unknown): void {
    const key = thingOf(thing);
    let kept = this.kept.get(key);
    if (!kept) this.kept.set(key, (kept = new Map()));
    kept.set(name, value);
  }

  /** Lets go of everything a thing kept: it is drawn afresh next time. */
  forget(thing: string): void {
    this.kept.delete(thingOf(thing));
    this.saves.delete(thingOf(thing));
  }

  /** Says whether a thing has unsaved changes, with what saves them while it is drawn. */
  setUnsaved(thing: string, unsaved: boolean, save?: () => Promise<true | string> | true | string): void {
    const key = thingOf(thing);
    if (this.unsaved(key) !== unsaved) {
      this.keep(key, KEPT_UNSAVED, unsaved);
      this.tell();
    }
    if (save) this.saves.set(key, save);
  }

  /** Lets go of what saves a thing (it is no longer drawn); whether it is unsaved is kept. */
  dropSave(thing: string): void {
    this.saves.delete(thingOf(thing));
  }

  unsaved(thing: string): boolean {
    return this.recall<boolean>(thing, KEPT_UNSAVED) === true;
  }

  /** Whether anything open has unsaved changes (the page asks before it is unloaded). */
  anyUnsaved(): boolean {
    return [...this.kept.keys()].some((thing) => this.unsaved(thing));
  }

  // ---- Asking ----

  get asking(): Asking | null {
    return this.asked;
  }

  private ask(thing: string, then: Then, why: 'close' | 'go'): void {
    this.asked = { thing, title: this.titleOf(thing), canSave: this.saves.has(thing), why, then };
    this.tell();
  }

  /** Answers the question: stay where it is, let the changes go, or save them and go on (a refusal is said, and it stays). */
  async answer(answer: LeavingAnswer): Promise<void> {
    const asked = this.asked;
    if (!asked) return;
    if (answer === 'stay') {
      this.asked = null;
      this.tell();
      return;
    }
    if (answer === 'save') {
      const save = this.saves.get(asked.thing);
      const saved = save ? await save() : 'It cannot be saved from here: show it, and save it there.';
      if (saved !== true) {
        this.asked = { ...asked, refused: saved };
        this.tell();
        return;
      }
      this.setUnsaved(asked.thing, false);
    } else this.forget(asked.thing);
    this.asked = null;
    asked.then();
    this.tell();
  }

  // ---- Tabs ----

  /** Closes a tab, asking first where anything along its walk is unsaved; what it kept is let go of. */
  close(tab: string): boolean {
    if (this.app.stays(tab)) return false;
    const things = this.walkOf(tab).steps.map(thingOf);
    const unsaved = things.find((thing) => leavingAsks('close', this.unsaved(thing)));
    const closing = () => {
      for (const thing of things) this.forget(thing);
      this.walks.delete(tab);
      this.behind = this.behind.filter((one) => !things.includes(one));
      this.app.setDock((was) => close(was, tab));
    };
    if (unsaved) {
      this.ask(unsaved, closing, 'close');
      return false;
    }
    closing();
    return true;
  }

  /** The dock changed: a place left keeps its selection and is parked; one come back to is given its own. */
  private dockChanged(): void {
    const now = this.showing();
    if (now === this.showingWas) return;
    const was = this.showingWas;
    this.showingWas = now;
    const left = was ? thingOf(this.addressOf(was)) : null;
    const coming = now ? thingOf(this.addressOf(now)) : null;
    // The shared selection is a place's own for the places made by routes; other views keep theirs as they are drawn.
    if (left && was?.startsWith('/')) this.keep(left, KEPT_SELECTION, this.app.selection.current);
    if (coming && now?.startsWith('/')) {
      const selected = this.recall<string | null>(coming, KEPT_SELECTION);
      if (selected !== undefined) this.app.selection.select(selected, 'places');
    }
    if (left && coming) this.behind = parked(this.behind, left, coming).behind;
    // A tab chosen by a press of its own (not a step of a walk) is said in the bar as the place showing.
    if (now && this.door && !this.going) this.door.replace(this.addressOf(now), this.depth);
    this.tidy();
    this.tell();
  }

  // ---- Workspaces ----

  /** The workspace showing. */
  get workspace(): string | null {
    return this.here;
  }

  /** Shows a workspace's set of tabs, keeping the one showing as the workspace left's (nothing is closed or asked). */
  switchTo(id: string): void {
    if (id === this.here || !this.workspaces.has(id)) return;
    const showing: TabSet = { dock: this.app.dock, walks: Object.fromEntries(this.walks) };
    const { sets, show } = setsTo(this.sets, showing, this.here, id, (one) => ({ dock: this.workspaces.get(one)?.start?.() ?? this.app.dock, walks: {} }));
    this.sets = sets;
    this.here = id;
    if (show) {
      for (const tab of viewsOf(show.dock.root)) this.ensure(tab);
      this.walks = new Map(Object.entries(show.walks));
      this.quietly(() => this.app.setDock(() => show.dock));
    }
    const now = this.current();
    if (now) this.door?.replace(now, this.depth);
    this.tidy();
    this.tell();
  }

  private nextWorkspace(): boolean {
    const all = this.workspaces.list();
    if (all.length < 2) return false;
    const at = all.findIndex((one) => one.id === this.here);
    this.switchTo(all[(at + 1) % all.length]!.id);
    return true;
  }

  private workspacesChanged(): void {
    const all = this.workspaces.list();
    for (const one of all) {
      const id = `workspace.${one.id}`;
      if (this.app.commands.has(id)) continue;
      this.madeForWorkspaces.set(id, this.app.commands.add({ id, name: `Go to the workspace ${one.name}`, paletteOnly: true, run: () => this.switchTo(one.id) }));
    }
    for (const [id, remove] of this.madeForWorkspaces) {
      if (all.some((one) => `workspace.${one.id}` === id)) continue;
      remove();
      this.madeForWorkspaces.delete(id);
    }
    if (this.here === null && all[0]) this.here = all[0].id;
    this.tell();
  }

  /** What to keep across a reload: the workspace showing and every set, the showing one as it is now. */
  saved(): PlacesSaved {
    const sets = { ...this.sets };
    if (this.here !== null) sets[this.here] = { dock: this.app.dock, walks: Object.fromEntries(this.walks) };
    return { workspace: this.here, sets };
  }

  /** Puts back what was kept: the sets, and the workspace showing (its set as the dock is, which the app read). */
  restore(saved: PlacesSaved | null): void {
    if (!saved || typeof saved !== 'object' || !saved.sets) return;
    this.sets = { ...saved.sets };
    if (saved.workspace && this.workspaces.has(saved.workspace)) this.here = saved.workspace;
    const mine = this.here ? this.sets[this.here] : undefined;
    if (mine) this.walks = new Map(Object.entries(mine.walks ?? {}).filter(([tab]) => viewsOf(this.app.dock.root).includes(tab)));
    this.ensureAll();
    this.showingWas = this.showing();
    this.tell();
  }
}
