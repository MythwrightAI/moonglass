// The demo's Visuals (from the palette), as Mythwright's Visual draws what is left of it (gaps 290 to 292 and 295): a
// visual made before the protocol, speaking its older tongue, played from here all the same, framed from its HTML under
// a content policy the app gives; a mockup's page let send its form and open a dialog; and a visual's sketch while it is
// written, the plan's sentences as a skeleton and then what is written so far, drawn with no script.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { framePolicy } from '../src/core/framed.ts';
import { FramedPlayer, PageFrame, Sketch } from '../src/preact/index.ts';

/** A visual of the older tongue: it says `{ visual: 'time', at, playing }` and hears play, pause and a seek. */
const OLDER = `<!doctype html><style>body{margin:0;font:13px system-ui;background:#101418;color:#dfe5ec}#bar{height:8px;background:#6ea8fe;width:0}</style>
<p id="said">Paused</p><div id="bar"></div>
<script>
let at = 0, playing = false, timer = null;
const say = () => { parent.postMessage({ visual: 'time', at, playing }, '*'); said.textContent = (playing ? 'Playing' : 'Paused') + ' at ' + Math.round(at * 100) + '%'; bar.style.width = (at * 100) + '%'; };
const run = () => { clearInterval(timer); timer = playing ? setInterval(() => { at = Math.min(1, at + 0.01); if (at >= 1) playing = false; say(); if (!playing) clearInterval(timer); }, 100) : null; };
addEventListener('message', (event) => { const one = event.data || {}; if (one.visual === 'play') playing = true; if (one.visual === 'pause') playing = false; if (one.visual === 'seek') at = Math.max(0, Math.min(1, one.at)); run(); say(); });
say();
</script>`;

/** A mockup's page with a form to send and a dialog to open, as Mythwright frames its mockups. */
const MOCKUP = `<!doctype html><style>body{margin:8px;font:13px system-ui;background:#fff;color:#222}</style>
<form id="form" onsubmit="event.preventDefault(); said.textContent = 'Sent'"><input spellcheck="false" name="n" value="Quarry"><button>Send</button></form>
<button id="ask" onclick="said.textContent = confirm('Sure?') ? 'Asked' : 'Asked'">Ask</button><p id="said"></p>`;

const PLAN = 'Cars come in at the left. Each waits for a bay. A full line is drawn red.';
const WRITTEN = '<!doctype html><body style="margin:0;font:13px system-ui;background:#101418;color:#dfe5ec"><h3>Cars along the line</h3><p>Three bays, the first busy.</p><script>document.body.append(Object.assign(document.createElement("b"), { id: "ran" }))</script></body>';

function Visuals({ app }: { app: MoonGlass }) {
  const [written, setWritten] = useState(false);
  return (
    <div class="demo-played demo-visuals">
      <section data-part="sketch" aria-label="A visual as it is written">
        <button type="button" class="mg-button" onClick={() => setWritten(!written)}>
          {written ? 'Only the plan' : 'Something written'}
        </button>
        <Sketch plan={PLAN} html={written ? WRITTEN : null} />
      </section>
      <section data-part="older" aria-label="A visual of the older tongue">
        <FramedPlayer word="moonglass-demo" id="older-1" label="An older visual" html={OLDER} policy={framePolicy(['http://127.0.0.1:9/lib/'])} tallest={120} app={app} prefix="older" />
      </section>
      <section data-part="mockup" aria-label="A mockup that sends a form">
        <PageFrame id="mockup-1" label="A mockup" html={MOCKUP} policy={framePolicy()} may={['forms', 'modals']} tallest={120} />
      </section>
    </div>
  );
}

export function addVisuals(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.visuals', name: 'Open view: Visuals', paletteOnly: true, run: () => app.openView('visuals') });
  app.views.add({ id: 'visuals', title: 'Visuals', glyph: 'play', home: 'main', body: { kind: 'custom', component: () => <Visuals app={app} /> } });
}
