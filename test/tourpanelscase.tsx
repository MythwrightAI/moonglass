// The page `test/tourpanels.mjs` plays its tours over (moonglass-427): a dock with a panel folded, a view behind another
// tab, one closed, one that a narrow window puts away, and in the middle a closed section and a list that scrolls. The
// same bundle gives the host of the frame its player.
import { render } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { MoonGlass } from '../src/core/app.ts';
import { dock, fold, group, open, split } from '../src/core/dock.ts';
import type { Tour } from '../src/core/tour.ts';
import { readTour } from '../src/core/tour.ts';
import { framedTourPage, ownTourPage, TourPlayer } from '../src/preact/tour.tsx';
import type { TourPage } from '../src/preact/tour.tsx';
import { Workbench } from '../src/preact/workbench.tsx';

/** What the page under a tour keeps for the check to read. */
interface Kept {
  opened: string[];
  dropped: number;
  theApp: MoonGlass;
}
const kept = window as unknown as Kept & Record<string, unknown>;

const items = Array.from({ length: 80 }, (_, at) => at);

function Main({ app }: { app: MoonGlass }) {
  return (
    <div style={{ padding: '8px' }}>
      <details id="more">
        <summary>More</summary>
        <p id="indetails">Inside the section</p>
      </details>
      <button type="button" id="open-b" onClick={() => app.openView('b')}>
        Show B
      </button>
      <div id="grip" style={{ width: '40px', height: '24px', border: '1px solid' }} />
      <i id="mark" />
      <div id="list" style={{ height: '96px', overflow: 'auto', border: '1px solid' }}>
        {items.map((at) => (
          <div key={at} id={`item-${at}`}>
            item {at}
          </div>
        ))}
      </div>
    </div>
  );
}

const inside = (id: string) => () => (
  <div style={{ padding: '8px' }}>
    <p id={`in-${id}`}>Inside {id}</p>
  </div>
);

/**
 * The app under the tour. `side` is what of it the tour's side finds: the app on `window.moonglassTemplate` as a template
 * keeps it, one `older` (its openView unfolds nothing, and it says nothing of what is put away), or none.
 */
kept.app = ({ side = 'global', places = false }: { side?: 'global' | 'older' | 'none'; places?: boolean } = {}) => {
  const app = new MoonGlass(
    dock(
      split(
        's1',
        'row',
        { firstPx: 240 },
        group('g-side', ['a', 'b']),
        split('s2', 'row', { secondPx: 260 }, split('s3', 'column', { secondPx: 160 }, group('g-main', ['main']), group('g-low', ['c'])), group('g-right', ['e'])),
      ),
    ),
  );
  const body = (id: string) => ({ kind: 'custom' as const, component: id === 'main' ? () => <Main app={app} /> : inside(id) });
  for (const id of ['main', 'a', 'b', 'c', 'd', 'e', '/away']) app.views.add({ id, title: `View ${id.toUpperCase()}`, body: body(id) });
  app.setDock((was) => fold(was, 'g-low', true));
  if (places) {
    app.places.mode = 'in-place';
    app.places.group = 'g-main';
  }
  kept.theApp = app;
  kept.opened = [];
  kept.dropped = 0;
  // A drag's release goes to what was pressed, so where it ended is read from its place.
  addEventListener('pointerup', (event) => document.elementFromPoint(event.clientX, event.clientY)?.id === 'in-c' && (kept.dropped += 1), true);
  const real = app.openView.bind(app);
  app.openView = (id, how) => {
    kept.opened.push(id);
    real(id, how);
  };
  const older = {
    views: app.views,
    get dock() {
      return app.dock;
    },
    setDock: app.setDock.bind(app),
    foldGroup: app.foldGroup.bind(app),
    openView: (id: string) => {
      kept.opened.push(id);
      app.setDock((was) => open(was, id));
    },
  };
  if (side !== 'none') kept.moonglassTemplate = { app: side === 'older' ? older : app };
  const root = document.body.appendChild(document.createElement('div'));
  root.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column';
  render(<Workbench app={app} />, root);
};

function Host({ html, tour, own }: { html: string | null; tour: Tour; own: string | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<TourPage | null>(null);
  const start = async (word: string) => setPage(own ? await ownTourPage(word, kept.theApp) : await framedTourPage(frame.current!, word));
  kept.start = start;
  return (
    <>
      {html !== null && <iframe ref={frame} id="framed" title="The page" sandbox="allow-scripts" srcdoc={html} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0 }} />}
      {page && <TourPlayer tour={tour} page={page} over={html === null ? undefined : frame} onEnd={() => setPage(null)} />}
    </>
  );
}

/** Draws the frame with `html`, or nothing where the page tours itself; `start(word)` then plays `steps`. */
kept.host = (html: string | null, steps: unknown[]) => {
  const into = document.body.appendChild(document.createElement('div'));
  render(<Host html={html} tour={readTour({ steps })} own={html === null ? 'own' : null} />, into);
};
