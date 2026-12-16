// A tab's side peek (decision 0058): one thing more at the tab's right, beside what the tab shows, with its own trail.
// A `peekLink` opens it; a link to a place inside it (`placeLink`) is a step of its trail; ‹ and › (Alt and the
// arrows) go along it; Open as a tab (Ctrl+Enter) and Close (Esc). It belongs to its tab, kept while another tab is
// shown, and comes and goes by presence. What it shows is drawn as the tab would draw it: a route's `make`, or its
// view's body, with `usePlace` reading the peek's address. The trail is the core's (`src/core/peek.ts`).
//
//   <a {...peekLink(app, '/dealers/lyon')}>Lyon Motors</a>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { MoonGlass, ViewBody as Body } from '../core/app.ts';
import { focusLater } from '../core/keyboard.ts';
import { canPeekStep, peekShown } from '../core/peek.ts';
import { tooltip } from '../core/tooltip.ts';
import { InPlace, peekWidthStyle } from './places.tsx';
import { Presence, useChanged } from './presence.tsx';
import { ViewBody } from './viewbody.tsx';
import { useHeard } from './workbench.tsx';

/** What a place is drawn as in a peek: a route's own body for it, else its view's; null where nothing is there. */
function bodyAt(app: MoonGlass, address: string): Body | null {
  const place = app.places.placeAt(address);
  const route = place ? app.places.routes.get(place.route) : undefined;
  if (route?.make && place) return route.make(place);
  const tab = app.places.tabFor(address);
  return (tab && app.views.get(tab)?.body) || null;
}

/**
 * One thing more beside what a tab shows, such as a row's record, opened by a link and walked by its own trail.
 * @also detail beside a list, side panel, open a row beside
 */
export function TabPeek({ app, tab, shown }: { app: MoonGlass; tab: string; shown: boolean }) {
  useHeard((heard) => app.peeks.listen((one) => one === tab && heard()));
  // Its head's controls are a token (gap 49): the trail's, or a close alone at the left, with a way back where there is
  // one (gap 91).
  useHeard((heard) => app.tokens.listen((ids) => ids.includes('peek-controls') && heard()));
  const closeOnly = app.tokens.choice('peek-controls') === 'close';
  const peek = app.peeks.of(tab);
  const address = peekShown(peek);
  // What it showed stays drawn as it leaves.
  const last = useRef(address);
  if (address) last.current = address;
  const drawn = address ?? last.current;
  // Its width as its opening said, kept as it leaves (gap 95).
  const lastWidth = useRef<number | null>(null);
  if (address) lastWidth.current = app.peeks.width(tab);
  // Another thing in a peek already open fades in, where it is; as the peek opens it comes with it (decision 0175).
  const changed = useChanged(address);
  const body = useMemo(() => (drawn ? bodyAt(app, drawn) : null), [drawn]);
  const title = drawn ? app.places.titleOf(drawn) : '';
  // A route may head what it shows itself (gap 182): its title is then the peek's name alone, said nowhere in its head.
  const untitled = useMemo(() => {
    const place = drawn ? app.places.placeAt(drawn) : null;
    return Boolean(place && app.places.routes.get(place.route)?.untitled);
  }, [drawn]);
  const said = untitled ? null : title;
  // The app's acts in the head after the title, where its route draws any (gap 143).
  const acts = useMemo(() => {
    const place = drawn ? app.places.placeAt(drawn) : null;
    const route = place ? app.places.routes.get(place.route) : undefined;
    const drawnActs = place && route?.headActs ? (route.headActs(place) as ComponentChildren) : null;
    return drawnActs ? <span class="mg-peek-acts">{drawnActs}</span> : null;
  }, [drawn]);
  const panel = useRef<HTMLElement>(null);
  // The keyboard goes into the peek as it opens or walks, unless it has gone somewhere chosen meanwhile; still, since
  // as it slides in it stands partly outside its group, which the browser would scroll to show it (and leave scrolled).
  useLayoutEffect(() => {
    if (address && shown) focusLater(() => panel.current, { still: true });
  }, [address]);
  const close = () => app.peeks.close(tab);
  const asTab = () => {
    if (!drawn) return;
    close();
    app.places.go(drawn, 'tab');
  };
  return (
    <Presence show={address !== null} kind="drawer" edge="right">
      <aside ref={panel} class="mg-peek" data-peek={tab} hidden={!shown} tabIndex={-1} aria-label={`Side peek: ${title}`} style={peekWidthStyle(lastWidth.current)}>
        <header class="mg-peek-head" data-controls={closeOnly ? 'close' : undefined}>
          {closeOnly ? (
            <>
              <button type="button" class="mg-peek-button" aria-label="Close the side peek" {...tooltip('Close', 'Esc')} onClick={close}>
                »
              </button>
              {/* A way back before its name where the peek has somewhere to go back to (gap 91). */}
              {canPeekStep(peek, -1) && (
                <button type="button" class="mg-peek-button mg-peek-back" aria-label="Back" {...tooltip('Back', 'Alt+←')} onClick={() => app.peeks.step(tab, -1)}>
                  ‹
                </button>
              )}
              <span class="mg-peek-title" data-untitled={untitled || undefined}>{said}</span>
              {acts}
            </>
          ) : (
          <>
          <button type="button" class="mg-peek-button" aria-label="Back" disabled={!canPeekStep(peek, -1)} {...tooltip('Back', 'Alt+←')} onClick={() => app.peeks.step(tab, -1)}>
            ‹
          </button>
          <button type="button" class="mg-peek-button" aria-label="Forward" disabled={!canPeekStep(peek, 1)} {...tooltip('Forward', 'Alt+→')} onClick={() => app.peeks.step(tab, 1)}>
            ›
          </button>
          <span class="mg-peek-title" data-untitled={untitled || undefined}>{said}</span>
          {acts}
          <button type="button" class="mg-peek-button mg-peek-wide" aria-label="Open as a tab" {...tooltip('Open as a tab', 'Ctrl+Enter')} onClick={asTab}>
            Open as a tab
          </button>
          <button type="button" class="mg-peek-button" aria-label="Close the side peek" {...tooltip('Close', 'Esc')} onClick={close}>
            ×
          </button>
          </>
          )}
        </header>
        <div class="mg-peek-body" key={drawn ?? ''} data-changed={changed || undefined}>
          {drawn && body ? (
            <InPlace app={app} tab={tab} address={drawn}>
              <ViewBody app={app} view={{ title, body }} shown={shown} />
            </InPlace>
          ) : (
            <p class="mg-peek-none">Nothing is at {drawn}: it may have been moved or taken away.</p>
          )}
        </div>
      </aside>
    </Presence>
  );
}
