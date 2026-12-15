// The demo's Tour (from the palette, moonglass-122): the image editor template in a frame of no origin, and a guided
// tour played over it through the frame's messages: a step of words alone, the tools lit and a tool pressed, the canvas
// under its panels, a panel's tab pressed and a wait for it to show, the panels' edge dragged, words typed into the
// search of commands.
// Take the tour begins it; what it ended with is said beside the button. A page that does not answer is refused.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { TourPage } from '../src/preact/index.ts';
import { framedTourPage, TourPlayer } from '../src/preact/index.ts';
import { IMAGE_TOUR } from './tourdata.ts';
import { TEMPLATE_TOUR_WORD } from '../src/templates/kit.tsx';

function TourView() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<TourPage | null>(null);
  const [said, setSaid] = useState('');
  const [step, setStep] = useState(-1);
  const start = async () => {
    setSaid('');
    try {
      setPage(await framedTourPage(frame.current!, TEMPLATE_TOUR_WORD));
    } catch (error) {
      setSaid((error as Error).message);
    }
  };
  return (
    <div class="demo-guided" data-tour-step={step}>
      <div class="demo-guided-acts">
        <button type="button" class="mg-button primary" disabled={page !== null} onClick={() => void start()} data-take-tour>
          Take the tour
        </button>
        <span class="demo-guided-said" role="status" data-tour-said>
          {said}
        </span>
      </div>
      <iframe ref={frame} class="demo-guided-frame" title="The image editor" sandbox="allow-scripts" src="./tourpage.html" />
      {page && (
        <TourPlayer
          tour={IMAGE_TOUR}
          page={page}
          over={frame}
          label="A tour of the image editor"
          onStep={setStep}
          onEnd={(end) => {
            page.dispose();
            setPage(null);
            setSaid(end.how === 'done' ? `Done at step ${end.step + 1}` : `Left at step ${end.step + 1}`);
          }}
        />
      )}
    </div>
  );
}

export function addTour(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.tour', name: 'Open view: Tour', paletteOnly: true, run: () => app.openView('tour') });
  app.views.add({ id: 'tour', title: 'Tour', glyph: 'play', home: 'main', body: { kind: 'custom', component: () => <TourView /> } });
}
