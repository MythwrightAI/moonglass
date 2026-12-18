// The demo's places (decision 0046): the dealers at `/dealers` (Alt+R), a dealer's page at `/dealers/<dealer>` with its
// orders, and an order's page at `/dealers/<dealer>/orders/<order>` with its history folded and its notes, which ask
// before they are let go of unsaved. Each goes on in the same tab under a breadcrumb; Alt and the arrows go back and
// on; two workspaces, each with its own set of tabs (Alt+Shift+W).

import type { MoonGlass } from '../src/core/app.ts';
import type { Dock } from '../src/core/dock.ts';
import { dock, group, split } from '../src/core/dock.ts';
import { fillPath } from '../src/core/address.ts';
import type { Row } from '../src/core/windowed.ts';
import { peekLink, placeLink, useHeard, useKept, usePlace, useUnsaved } from '../src/preact/index.ts';
import { DEALERS, orders } from './data.ts';

/** Each dealer's orders, read once (they are made up from their place in the source). */
let byDealer: Map<string, Row[]> | null = null;
const ordersOf = (dealer: string): Row[] => {
  if (!byDealer) {
    byDealer = new Map(DEALERS.map((one) => [one, []]));
    for (const row of orders.read(0, orders.count())) byDealer.get(String(row.dealer))?.push(row);
  }
  return byDealer.get(dealer) ?? [];
};
const slug = (dealer: string) => dealer.toLowerCase();
const dealerOf = (said: string | undefined) => DEALERS.find((one) => slug(one) === said);
const dealerAt = (dealer: string) => fillPath('/dealers/:dealer', { dealer: slug(dealer) })!;
const orderAt = (dealer: string, order: string) => fillPath('/dealers/:dealer/orders/:order', { dealer: slug(dealer), order })!;

/** The notes saved for each order (a server would keep them). */
const notesSaved = new Map<string, string>();
const NOTES_MOST = 200;

/** The dealers: a line each, going to its page in the same tab. */
function Dealers({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-places">
      <h2 class="demo-places-title">Dealers</h2>
      <ul class="demo-places-lines" aria-label="Dealers">
        {DEALERS.map((one) => (
          <li key={one}>
            <a class="demo-places-line" {...placeLink(app, dealerAt(one))}>
              <span>{one} Motors</span>
              <span class="demo-places-faint">{ordersOf(one).length} orders</span>
            </a>
            <a class="demo-places-peek" aria-label={`Peek at ${one} Motors`} {...peekLink(app, dealerAt(one))}>
              Peek
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A dealer's page: its orders, the one with the keyboard chosen (the shared selection, kept with the place). */
function DealerPage({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.selection.listen(heard));
  const place = usePlace();
  const dealer = dealerOf(place?.params.dealer);
  if (!dealer) return <p class="demo-places">There is no such dealer: go back, or choose one under Dealers.</p>;
  const rows = ordersOf(dealer);
  return (
    <div class="demo-places">
      <h2 class="demo-places-title">{dealer} Motors</h2>
      <p class="demo-places-faint">{rows.length} orders. Enter opens one here; Alt and ← comes back to this list as it was.</p>
      <ul class="demo-places-lines" aria-label={`${dealer}'s orders`}>
        {rows.map((row) => {
          const pick = `order:${row.order}`;
          return (
            <li key={String(row.order)}>
              <a class="demo-places-line" data-chosen={app.selection.is(pick) || undefined} onFocus={() => app.selection.select(pick, 'dealer')} {...placeLink(app, orderAt(dealer, String(row.order)))}>
                <span>{String(row.order)}</span>
                <span>{String(row.model)}</span>
                <span class="demo-places-faint">{String(row.state)}</span>
                <span class="demo-places-faint">due {String(row.due)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** An order's page: its fields, its history folded (kept open or shut with the place), and notes saved or not. */
function OrderPage() {
  const place = usePlace();
  const dealer = dealerOf(place?.params.dealer);
  const row = dealer ? ordersOf(dealer).find((one) => one.order === place?.params.order) : undefined;
  const key = String(row?.order ?? '');
  const [history, setHistory] = useKept('history', false);
  const [draft, setDraft] = useKept('draft', notesSaved.get(key) ?? '');
  const [refused, setRefused] = useKept<string | null>('refused', null);
  const save = (): true | string => {
    if (draft.length > NOTES_MOST) return `Notes are kept to ${NOTES_MOST} letters: shorten them by ${draft.length - NOTES_MOST}.`;
    notesSaved.set(key, draft);
    setRefused(null);
    return true;
  };
  useUnsaved(draft !== (notesSaved.get(key) ?? ''), save);
  if (!row || !dealer) return <p class="demo-places">There is no such order: go back, or choose one on its dealer's page.</p>;
  const steps = ['Ordered', 'Queued', 'On the line', 'Painting', 'Testing', 'Shipped'];
  const reached = steps.indexOf(String(row.state));
  return (
    <div class="demo-places">
      <h2 class="demo-places-title">
        {key} · {String(row.model)}
      </h2>
      <dl class="demo-places-fields">
        {(['colour', 'state', 'dealer', 'due'] as const).map((field) => (
          <div key={field}>
            <dt>{field[0]!.toUpperCase() + field.slice(1)}</dt>
            <dd>{String(row[field])}</dd>
          </div>
        ))}
      </dl>
      <section class="demo-places-section">
        <button type="button" class="demo-places-fold" aria-expanded={history} aria-controls="demo-order-history" onClick={() => setHistory(!history)}>
          History
        </button>
        {history && (
          <ol id="demo-order-history" class="demo-places-history">
            {steps.slice(0, Math.max(1, reached + 1)).map((step, at) => (
              <li key={step}>
                {step}, day {at * 3 + 1}
              </li>
            ))}
          </ol>
        )}
      </section>
      <section class="demo-places-section">
        <label class="demo-places-faint" for="demo-order-notes">
          Notes (kept to {NOTES_MOST} letters)
        </label>
        <textarea spellcheck={false} id="demo-order-notes" class="demo-places-notes" value={draft} onInput={(event) => setDraft((event.target as HTMLTextAreaElement).value)} />
        <div class="demo-places-row">
          <button
            type="button"
            class="mg-control mg-button"
            onClick={() => {
              const saved = save();
              setRefused(saved === true ? null : saved);
            }}
          >
            Save notes
          </button>
          <span class="demo-places-faint" data-saved={draft === (notesSaved.get(key) ?? '') || undefined}>
            {draft === (notesSaved.get(key) ?? '') ? 'Saved' : 'Not saved'}
          </span>
        </div>
        {refused && (
          <p class="demo-places-refused" role="alert">
            {refused}
          </p>
        )}
      </section>
    </div>
  );
}

/** The Paint shop's tabs the first time it is shown: the dealers, and the charts below. */
const paintShop = (): Dock => dock(split('s-paint', 'column', { secondPx: 260 }, group('main', ['dealers', 'spec']), group('bottom', ['charts'])));

/** Registers the dealers' view, the routes and the workspaces. */
export function addPlaces(app: MoonGlass, bodyLine: () => Dock): void {
  // The leaving question as an app words it (gap 136): Mythwright's, asked plainly, turned on and off from the palette.
  app.commands.add({
    id: 'demo.leaving.words',
    name: 'Leaving: ask in the app\'s words',
    paletteOnly: true,
    run: () => {
      const on = app.places.leavingWords.look !== 'plain';
      app.places.leavingWords = on
        ? {
            look: 'plain',
            title: (title) => `${title} has changes that are not saved`,
            said: (_title, why) => (why === 'close' ? 'Closing it without saving loses them.' : 'Leaving it without saving loses them.'),
            stay: (why) => (why === 'close' ? 'Keep it open' : 'Stay'),
            discard: () => 'Discard them',
            save: (why) => (why === 'close' ? 'Save and close' : 'Save and go'),
          }
        : {};
      app.toasts.add(on ? "The leaving question is asked in the app's words" : "The leaving question is asked in the kit's words");
    },
  });
  app.views.add({ id: 'dealers', title: 'Dealers', glyph: 'orders', home: 'main', body: { kind: 'custom', component: () => <Dealers app={app} /> } });
  app.places.routes.add({ id: 'dealers', path: '/dealers', title: () => 'Dealers', view: 'dealers' });
  app.places.routes.add({
    id: 'dealer',
    path: '/dealers/:dealer',
    title: (place) => `${dealerOf(place.params.dealer) ?? place.params.dealer} Motors`,
    glyph: 'orders',
    make: () => ({ kind: 'custom', component: () => <DealerPage app={app} /> }),
    up: () => '/dealers',
  });
  app.places.routes.add({
    id: 'order',
    path: '/dealers/:dealer/orders/:order',
    title: (place) => place.params.order ?? 'Order',
    glyph: 'log',
    make: () => ({ kind: 'custom', component: () => <OrderPage /> }),
    up: (place) => fillPath('/dealers/:dealer', place.params),
  });
  app.places.workspaces.add({ id: 'line', name: 'Body line', start: bodyLine });
  app.places.workspaces.add({ id: 'paint', name: 'Paint shop', start: paintShop });
}
