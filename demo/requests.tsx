// The demo's Requests (Alt+Shift+Q): a page whose title is renamed in place at the head's own size (gap 92); routes each
// with its method as a mark in a state's ink on the quiet ground (86); Try, a group of fields with each label beside its
// box in the code's dim type (88), boxes and a button whose measures and words' weight are tokens, and the requests
// saved as quiet buttons (87). Its head's room above the title, a top row's title and a peek's head are tokens (85).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Field, FieldGroup, Glyph, PageHead, Pill, TitleField } from '../src/preact/index.ts';

const ROUTES: { method: 'GET' | 'POST' | 'DELETE'; path: string; does: string }[] = [
  { method: 'GET', path: '/orders/{id}', does: 'An order as it stands' },
  { method: 'POST', path: '/orders', does: 'A new order' },
  { method: 'DELETE', path: '/orders/{id}', does: 'An order taken away' },
];
const INK = { GET: 'good', POST: 'info', DELETE: 'error' } as const;

function Requests({ app }: { app: MoonGlass }) {
  const [name, setName] = useState('Orders API');
  const [id, setId] = useState('42');
  const [accept, setAccept] = useState('application/json');
  return (
    <PageHead look="compact" label="Requests" title={<TitleField thing="requests" value={name} label="The page's name" size="place" onDone={(next) => (next.length > 40 ? 'A name is at most 40 characters.' : void setName(next))} />} icon={<Glyph name="link" />} said="3 routes">
      <div class="demo-requests">
        <ul class="demo-requests-routes" aria-label="Routes">
          {ROUTES.map((one) => (
            <li key={`${one.method} ${one.path}`} class="demo-requests-route">
              <Pill mark={INK[one.method]}>{one.method}</Pill>
              <code>{one.path}</code>
              <span class="demo-requests-does">{one.does}</span>
            </li>
          ))}
        </ul>
        <form class="demo-requests-try" aria-label="Try" onSubmit={(event) => (event.preventDefault(), app.toasts.add(`GET /orders/${id}`))}>
          <FieldGroup legend="Path">
            <Field label="id" labelAt="beside">
              <input spellcheck={false} class="mg-input" value={id} onInput={(event) => setId(event.currentTarget.value)} />
            </Field>
          </FieldGroup>
          {/* A group with no box, its legend a heading over its fields, as Mythwright's contract form (gap 96). */}
          <FieldGroup legend="Headers" look="heading">
            <Field label="Accept">
              <input spellcheck={false} class="mg-input" value={accept} onInput={(event) => setAccept(event.currentTarget.value)} />
            </Field>
          </FieldGroup>
          <div class="demo-requests-acts">
            <button type="submit" class="mg-control mg-button primary">
              Try
            </button>
            <button type="button" class="mg-control mg-button ghost" onClick={() => app.toasts.add('Saved: GET /orders/7')}>
              GET /orders/7
            </button>
            <button type="button" class="mg-control mg-button ghost" onClick={() => app.toasts.add('Saved: POST /orders')}>
              POST /orders
            </button>
          </div>
        </form>
      </div>
    </PageHead>
  );
}

/** Registers the Requests. */
export function addRequests(app: MoonGlass): void {
  app.views.add({ id: 'requests', title: 'Requests', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Requests app={app} /> } });
}
