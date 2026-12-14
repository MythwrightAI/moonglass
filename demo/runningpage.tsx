// The demo's Running page (from the palette): a page of the yard's site as it runs, its gear opening its Settings and
// Details beside it as Mythwright's drawer beside a running page has them (gap 182): the peek's head saying no title,
// and a drawer's row of tabs at the top of what it shows, a count after one. Its + opens a find box over a grouped list
// of what may be pinned beside it (gap 148), as Mythwright's + of a channel's tools panel: who it is pinned for over
// the box, the groups under quiet heads, each offer two rows after its mark.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { FoundOffer } from '../src/core/offers.ts';
import { FindOffers, Glyph, peekLink, Popover, Segmented, ViewTabs } from '../src/preact/index.ts';

const OFFERS: FoundOffer[] = [
  { id: 'hidden-lanes', title: 'Lanes', where: 'yard · board', group: 'hidden', mark: 'board' },
  { id: 'orders', title: 'Orders', where: 'yard · table', group: 'pages', mark: 'table' },
  { id: 'stones', title: 'Stones', where: 'quarry · table', group: 'pages', mark: 'table' },
  { id: 'guide', title: 'The guide', where: 'yard · library', group: 'pages', mark: 'page', hint: 'opens in a tab' },
  { id: 'runs', title: 'Runs', where: 'the factory', group: 'pages', mark: 'activity' },
];
const GROUPS = { hidden: 'Hidden from you', pages: 'Pages' };

/** The + that pins a page beside the running page, and the find box over what may be pinned. */
function PinPage({ app }: { app: MoonGlass }) {
  const [open, setOpen] = useState(false);
  const [everyone, setEveryone] = useState<'me' | 'all'>('me');
  const plus = useRef<HTMLButtonElement>(null);
  const close = (back: boolean) => {
    setOpen(false);
    if (back) plus.current?.focus();
  };
  return (
    <>
      <button ref={plus} type="button" class="mg-button ghost demo-running-pin" aria-label="Pin a page here" aria-expanded={open} title="Pin a page here" onClick={() => setOpen(!open)}>
        <Glyph name="plus" />
      </button>
      <Popover open={open} anchor={() => plus.current} close={() => close(false)} label="Add a tab" class="mg-find-offers-pop">
        <FindOffers
          label="Tabs to add"
          offers={OFFERS}
          groups={GROUPS}
          placeholder="Find a page to pin here"
          findLabel="Find a tab to add"
          above={<Segmented label="Pin a page" options={['me', 'all'] as const} names={{ me: 'For me', all: 'For everyone in #yard' }} value={everyone} onChange={setEveryone} />}
          onChoose={(offer) => (close(true), app.toasts.add(`${offer.title} pinned ${everyone === 'me' ? 'for you' : 'for everyone in #yard'}`))}
          onClose={() => close(true)}
        />
      </Popover>
    </>
  );
}

const WIDTHS = ['phone', 'tablet', 'whole'] as const;
type Width = (typeof WIDTHS)[number];
const WIDTH_NAMES: Record<Width, string> = { phone: 'Phone', tablet: 'Tablet', whole: 'Whole' };

/** What the page and its peek share: how wide the page is shown, and which tab of the peek was left open. */
const shared = { width: 'whole' as Width, pane: 'settings', heard: new Set<() => void>() };
const tell = () => shared.heard.forEach((one) => one());

function useShared(): void {
  const [, redraw] = useState(0);
  useEffect(() => {
    const heard = () => redraw((n) => n + 1);
    shared.heard.add(heard);
    return () => void shared.heard.delete(heard);
  }, []);
}

function RunningPage({ app }: { app: MoonGlass }) {
  useShared();
  return (
    <div class="demo-running" data-width={shared.width}>
      <div class="demo-running-top">
        <span class="demo-running-where">
          yard / site / <strong>index.html</strong> <span class="mg-faint">running</span>
        </span>
        <PinPage app={app} />
        <a class="mg-button ghost demo-running-gear" aria-label="Settings and details" title="Settings and details" {...peekLink(app, '/running/settings', { width: 400 })}>
          <Glyph name="gear" />
        </a>
      </div>
      <div class="demo-running-frame">
        <h1>The yard</h1>
      </div>
    </div>
  );
}

function RunningSettings() {
  useShared();
  const pane = shared.pane;
  return (
    <div class="demo-running-peek" data-pane={pane}>
      <ViewTabs
        look="drawer"
        label="Settings and details"
        tabs={[
          { id: 'settings', name: 'Settings' },
          { id: 'details', name: 'Details' },
          { id: 'comments', name: 'Comments', count: 3 },
        ]}
        at={pane}
        onPick={(id) => ((shared.pane = id), tell())}
      />
      {pane === 'settings' ? (
        <dl class="demo-running-list">
          <dt>Shown at</dt>
          <dd>
            <Segmented label="Shown at" height={24} options={WIDTHS} names={WIDTH_NAMES} value={shared.width} onChange={(width) => ((shared.width = width), tell())} />
          </dd>
        </dl>
      ) : pane === 'details' ? (
        <dl class="demo-running-list">
          <dt>In</dt>
          <dd>yard</dd>
          <dt>Path</dt>
          <dd>
            <code>site/index.html</code>
          </dd>
        </dl>
      ) : (
        <p class="mg-faint">Three comments on the page's words.</p>
      )}
    </div>
  );
}

export function addRunningPage(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.running', name: 'Open view: Running page', paletteOnly: true, run: () => app.openView('running') });
  app.views.add({ id: 'running', title: 'Running page', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <RunningPage app={app} /> } });
  app.places.routes.add({ id: 'running', path: '/running', title: () => 'Running page', view: 'running' });
  app.places.routes.add({
    id: 'running-settings',
    path: '/running/settings',
    title: () => 'Settings and details',
    glyph: 'gear',
    untitled: true,
    make: () => ({ kind: 'custom', component: () => <RunningSettings /> }),
    up: () => '/running',
  });
}
