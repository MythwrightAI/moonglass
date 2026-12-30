// Places in Preact (decision 0046): the browser's history as the places' door, each view drawn with what it keeps
// (its scroll, the state a part keeps through `useKept`, whether it is unsaved through `useUnsaved`), a breadcrumb in
// the tab, links that go in place or apart, and the question asked before unsaved changes are let go of. The rules
// are the core's (`src/core/address.ts`, `src/core/places.ts`).
//
//   hearAddress(app);                                       // the address bar, Back and Forward, a reload
//   app.places.routes.add({ id: 'order', path: '/orders/:order', title: (p) => p.params.order, make: (p) => … });
//   const [open, setOpen] = useKept('history', false);     // kept while the place is left, and back as it comes again
//   useUnsaved(text !== saved, () => save(text));            // asked about before it is let go of
//   <a {...placeLink(app, '/orders/SO-52004')}>SO-52004</a>  // in place; Ctrl or the middle button, apart

import type { ComponentChildren } from 'preact';
import { createContext } from 'preact';
import { useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { LeavingAnswer } from '../core/address.ts';
import { opensApart, thingOf } from '../core/address.ts';
import type { Place } from '../core/places.ts';
import { Dialog } from './dialog.tsx';
import { useHeard } from './workbench.tsx';
import { TabPeek } from './peek.tsx';
import type { PeekOpening } from '../core/peek.ts';

/** Where the address is kept in the browser's bar: after the `#` (any server will do) or as the path (one that serves every path). */
export type AddressIn = 'hash' | 'path';

/** The address the browser's bar says, or none. */
export function addressInBar(addressIn: AddressIn = 'hash'): string | null {
  if (addressIn === 'path') return `${location.pathname}${location.search}${location.hash}`;
  return location.hash.startsWith('#/') ? location.hash.slice(1) : null;
}

/** What the browser's bar says for an address. */
export function hrefOf(address: string, addressIn: AddressIn = 'hash'): string {
  return addressIn === 'path' ? address : `${location.pathname}${location.search}#${address}`;
}

let heardIn: AddressIn = 'hash';

/**
 * Gives the places the browser's history: each step a place takes is an entry of it, Back and Forward (the browser's,
 * or Alt and the arrows) go along a tab's walk, an address read at the start or typed is shown, and the page asks
 * before it is unloaded with unsaved changes. The function handed back stops it.
 */
export function hearAddress(app: MoonGlass, { addressIn = 'hash', mode }: { addressIn?: AddressIn; mode?: 'tabs' | 'in-place' } = {}): () => void {
  heardIn = addressIn;
  if (mode) app.places.mode = mode;
  const state = (depth: number) => ({ ...(history.state as object | null), mg: depth });
  // What the bar says is read before the door is given, which says in it what shows.
  const asked = addressInBar(addressIn);
  app.places.useDoor({
    push: (address, depth) => history.pushState(state(depth), '', hrefOf(address, addressIn)),
    replace: (address, depth) => history.replaceState(state(depth), '', hrefOf(address, addressIn)),
    back: () => history.back(),
    forward: () => history.forward(),
    apart: (address) => void window.open(hrefOf(address, addressIn), '_blank', 'noopener'),
  });
  if (asked && asked !== app.places.current()) app.places.arrived(asked, null);
  const popped = (event: PopStateEvent) => {
    const address = addressInBar(addressIn);
    if (!address) return;
    const depth = (event.state as { mg?: unknown } | null)?.mg;
    app.places.arrived(address, typeof depth === 'number' ? depth : null);
  };
  const unloading = (event: BeforeUnloadEvent) => {
    if (!app.places.anyUnsaved()) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('popstate', popped);
  window.addEventListener('beforeunload', unloading);
  return () => {
    window.removeEventListener('popstate', popped);
    window.removeEventListener('beforeunload', unloading);
    app.places.useDoor(null);
  };
}

/**
 * What a link to a place is given: its address as the browser would open it (so a link copied or opened apart is the
 * place), and a press that goes there in place (`here`, the default, or `tab`) unless it opens apart.
 */
export function placeLink(app: MoonGlass, address: string, how: 'here' | 'tab' = 'here') {
  return {
    href: hrefOf(address, heardIn),
    'data-address': address,
    onClick: (event: MouseEvent) => {
      if (opensApart(event)) return;
      event.preventDefault();
      // In a side peek, a step of the peek's own trail (decision 0058); else in the place of the tab the link is in.
      const peek = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>('[data-peek]')?.dataset.peek;
      if (peek && how === 'here') return app.peeks.open(peek, address);
      const within = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>('[data-view]')?.dataset.view;
      said(app, app.places.go(address, how, within));
    },
  };
}

/**
 * What a link that opens a place in the side peek of its tab is given (decision 0058): its address, as a link opened
 * apart is the place, and a press that shows it at the tab's right, a step of the peek's trail where one is open.
 * `width` is this opening's own (gap 95), within the `peek-width` token's bounds; none is the token's. `up` is where
 * Back goes where nothing came before (gap 91): a way up to its list for a peek opened by its address alone.
 */
export function peekLink(app: MoonGlass, address: string, how: PeekOpening = {}) {
  return {
    href: hrefOf(address, heardIn),
    'data-address': address,
    onClick: (event: MouseEvent) => {
      if (opensApart(event)) return;
      event.preventDefault();
      const from = event.currentTarget as HTMLElement | null;
      const tab = from?.closest<HTMLElement>('[data-peek]')?.dataset.peek ?? from?.closest<HTMLElement>('[data-view]')?.dataset.view ?? app.places.showing();
      if (!tab) return;
      // Where the keyboard goes back to as the peek is shut.
      for (const one of document.querySelectorAll('[data-peeked-from]')) if (one.closest('[data-view]') === from?.closest('[data-view]')) one.removeAttribute('data-peeked-from');
      if (from && !from.closest('[data-peek]')) from.setAttribute('data-peeked-from', '');
      // Pressed again, what opened the peek shuts it (decision 0174); a link inside it is a step of its trail.
      if (from && !from.closest('[data-peek]') && app.peeks.shown(tab) === address) return void app.peeks.close(tab);
      app.peeks.open(tab, address, how);
    },
  };
}

/** The style that makes a peek and its tab's view the width an opening said (gap 95), at most 45% of the tab as the token's. */
export function peekWidthStyle(width: number | null, resized = false): Record<string, string> | undefined {
  // A width a person dragged to may take more of the tab than one an opening said.
  return width === null ? undefined : { '--mg-peek-width': `min(${width}px, ${resized ? 85 : 45}%)` };
}

const said = (app: MoonGlass, went: true | false | string) => typeof went === 'string' && app.toasts.add(went, { kind: 'error' });

interface PlaceShown {
  app: MoonGlass;
  /** The tab's id (a view's, or a made view's address). */
  tab: string;
  /** The address shown, where it is not the tab's own: a side peek's (decision 0058). */
  address?: string;
}

/** The address a part is drawn at: its side peek's, else its tab's. */
const addressShown = (shown: PlaceShown): string => shown.address ?? shown.app.places.addressOf(shown.tab);

const PlaceContext = createContext<PlaceShown | null>(null);

/** The place a part is drawn in, with its route's values; none outside a view. */
export function usePlace(): (Place & { app: MoonGlass }) | null {
  const shown = useContext(PlaceContext);
  if (!shown) return null;
  const address = addressShown(shown);
  const place = shown.app.places.placeAt(address);
  return place ? { ...place, app: shown.app } : { address, route: '', params: {}, query: {}, app: shown.app };
}

/**
 * State a part of a view keeps while its place is left (an open panel, a draft, a choice), and has again as the
 * place comes back; drawn outside a place it is plain state.
 */
export function useKept<T>(name: string, initial: T | (() => T)): [T, (next: T) => void] {
  const shown = useContext(PlaceContext);
  const thing = shown ? thingOf(addressShown(shown)) : null;
  const [value, setValue] = useState<T>(() => {
    const kept = thing && shown ? shown.app.places.recall<T>(thing, name) : undefined;
    return kept !== undefined ? kept : typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  const set = (next: T) => {
    if (thing && shown) shown.app.places.keep(thing, name, next);
    setValue(next);
  };
  return [value, set];
}

/** Says whether the place drawn has unsaved changes, and how to save them, so leaving it asks first. */
export function useUnsaved(unsaved: boolean, save?: () => Promise<true | string> | true | string): void {
  const shown = useContext(PlaceContext);
  const thing = shown ? thingOf(addressShown(shown)) : null;
  const saving = useRef(save);
  saving.current = save;
  // Said as it is drawn (not after the browser paints), so a key pressed at once to leave is asked about.
  useLayoutEffect(() => {
    if (thing && shown) shown.app.places.setUnsaved(thing, unsaved, saving.current && (() => saving.current!()));
  }, [thing, unsaved]);
  useEffect(() => () => void (thing && shown?.app.places.dropSave(thing)), [thing]);
}

/** The scrolling parts of a view, by `data-kept` (the view itself among them), kept as it is left and put back as it shows. */
function useKeptScroll(app: MoonGlass, tab: string, shown: boolean, holder: { current: HTMLElement | null }): void {
  const thing = () => thingOf(app.places.addressOf(tab));
  const putBack = () => {
    const into = holder.current;
    if (!into) return;
    for (const one of [into, ...into.querySelectorAll<HTMLElement>('[data-kept]')]) {
      const at = app.places.recall<[number, number]>(thing(), `mg.scroll.${one.dataset.kept}`);
      if (!at) continue;
      one.scrollTop = at[0];
      one.scrollLeft = at[1];
    }
  };
  // A box out of sight, in a panel folded or put away, reads 0 wherever it stands: its place is not read then.
  const keep = (one: HTMLElement) => {
    if (one.getClientRects().length) app.places.keep(thing(), `mg.scroll.${one.dataset.kept}`, [one.scrollTop, one.scrollLeft]);
  };
  // Every scroller's place kept as it is: a scroll made just before leaving (the keyboard taken to a line, which
  // scrolls it into sight) is told by its event only a frame later, after the place has gone.
  const keepAll = () => {
    const into = holder.current;
    if (!into || into.hidden) return;
    for (const one of [into, ...into.querySelectorAll<HTMLElement>('[data-kept]')]) keep(one);
  };
  useLayoutEffect(() => {
    if (!shown) return;
    putBack();
    // What is drawn a frame later (a windowed list's rows) is scrolled to as well.
    const again = requestAnimationFrame(putBack);
    return () => {
      cancelAnimationFrame(again);
      keepAll();
    };
  }, [shown, tab]);
  useLayoutEffect(() => {
    const into = holder.current;
    if (!into) return;
    const scrolled = (event: Event) => {
      const one = event.target;
      if (!(one instanceof HTMLElement) || !one.dataset.kept || into.hidden) return;
      keep(one);
    };
    into.addEventListener('scroll', scrolled, true);
    return () => into.removeEventListener('scroll', scrolled, true);
  }, [tab]);
}

const trailSaid = (app: MoonGlass, tab: string) =>
  app.places
    .trail(app.places.addressOf(tab))
    .map((one) => `${one.address}\u0000${one.title}`)
    .join('\u0001');

/**
 * A view in its tab (`.mg-view`): given its place, its scroll kept, and a breadcrumb where its place is under another
 * (or was opened from one), its body scrolling beneath it.
 */
/**
 * A part drawn at an address of a tab that is not the tab's own: what a side peek shows (decision 0058).
 * @helper
 */
export function InPlace({ app, tab, address, children }: { app: MoonGlass; tab: string; address: string; children: ComponentChildren }) {
  return <PlaceContext.Provider value={{ app, tab, address }}>{children}</PlaceContext.Provider>;
}

/**
 * A view of the app with what it keeps as it is left: its scroll, what was open, what is unsaved.
 * @helper
 */
export function ViewFrame({ app, tab, shown, children }: { app: MoonGlass; tab: string; shown: boolean; children: ComponentChildren }) {
  const holder = useRef<HTMLDivElement>(null);
  const trail = app.places.trail(app.places.addressOf(tab));
  // Drawn again only when its trail changes, not at each change of the places.
  const said = trail.map((one) => `${one.address}\u0000${one.title}`).join('\u0001');
  const [, again] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => app.places.listen(() => trailSaid(app, tab) !== said && again(0)), [said]);
  useKeptScroll(app, tab, shown, holder);
  useHeard((heard) => app.peeks.listen((one) => one === tab && heard()));
  const peeked = app.peeks.of(tab) !== null;
  const wide = app.peeks.width(tab);
  return (
    <>
    <div ref={holder} class="mg-view" id={`view-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} hidden={!shown} data-view={tab} data-kept="mg.view" data-peeked={peeked || undefined} style={peekWidthStyle(wide, app.peeks.resized() !== null)}>
      <PlaceContext.Provider value={{ app, tab }}>
        {trail.length > 1 ? (
          <div class="mg-place">
            <Breadcrumb app={app} tab={tab} />
            <div class="mg-place-body" data-kept="mg.body">
              {children}
            </div>
          </div>
        ) : (
          children
        )}
      </PlaceContext.Provider>
    </div>
    <TabPeek app={app} tab={tab} shown={shown} />
    </>
  );
}

/**
 * The trail to the place a tab shows, each crumb going there in the same tab; the last is where it is.
 * @also path, navigation, where am I
 */
export function Breadcrumb({ app, tab }: { app: MoonGlass; tab: string }) {
  const trail = app.places.trail(app.places.addressOf(tab));
  return (
    <nav class="mg-crumbs" aria-label="Breadcrumb">
      <ol>
        {trail.map((crumb, at) => (
          <li key={crumb.address}>
            {at < trail.length - 1 ? (
              <>
                <a class="mg-crumb" {...placeLink(app, crumb.address)}>
                  {crumb.title}
                </a>
                <span class="mg-crumb-gap" aria-hidden="true">
                  ›
                </span>
              </>
            ) : (
              <span class="mg-crumb mg-crumb-here" aria-current="page">
                {crumb.title}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * The question asked before unsaved changes are let go of: Stay, Discard them, or Save and go. `Workbench` draws
 * it, in the app's words where it gives them (`app.places.leavingWords`, gap 136).
 * @helper
 */
export function AppLeaving({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.places.listen(heard), () => app.places.asking);
  const asking = app.places.asking;
  // What it asked stays drawn as it leaves.
  const last = useRef(asking);
  if (asking) last.current = asking;
  const shown = asking ?? last.current;
  const answer = (one: LeavingAnswer) => void app.places.answer(one);
  const words = app.places.leavingWords;
  const why = shown?.why ?? 'go';
  const title = shown?.title ?? '';
  const plain = words.look === 'plain';
  return (
    <Dialog
      open={asking !== null}
      onClose={() => answer('stay')}
      label={words.title ? words.title(title, why) : 'Unsaved changes'}
      size="small"
      look={plain ? 'plain' : 'usual'}
      class="mg-leaving"
      footer={
        <>
          <button type="button" class="mg-control mg-button quiet" data-answer="stay" onClick={() => answer('stay')}>
            {words.stay ? words.stay(why) : 'Stay'}
          </button>
          <button type="button" class="mg-control mg-button" data-answer="discard" onClick={() => answer('discard')}>
            {words.discard ? words.discard(why) : 'Discard them'}
          </button>
          {shown?.canSave && (
            <button type="button" class={`mg-control mg-button mg-leaving-save${plain ? ' primary' : ''}`} data-answer="save" data-autofocus onClick={() => answer('save')}>
              {words.save ? words.save(why) : 'Save and go'}
            </button>
          )}
        </>
      }
    >
      <p class="mg-leaving-said">{shown ? (words.said ? words.said(title, why) : `${title} has changes that are not saved. Save them before going on, or let them go?`) : ''}</p>
      {shown?.refused && (
        <p class="mg-leaving-refused" role="alert">
          {shown.refused}
        </p>
      )}
    </Dialog>
  );
}
