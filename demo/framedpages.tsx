// The demo's Framed pages (from the palette): pages that are not the app's in frames of no origin (gaps 137, 138, 186),
// a hand-back the app draws in the viewer (gap 141), a place to drop files (gap 194) and a composer that asks about
// many files as they come (gap 195). The page is made here, as an app would read it from its server; it says it is
// ready and how tall it is, and is told the reader's colours.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Composer, Dialog, DropFiles, FullBox, FullButton, PageFrame, Prose, ShownPage, useFullScreen, Viewer } from '../src/preact/index.ts';

/** A page of the booth's readings, as somebody attached it: it says how tall it is, and wears the colours it is told. */
function boothPage(id: string, rows: number): string {
  const lines = Array.from({ length: rows }, (_, i) => `<tr><td>Coat ${i + 1}</td><td>${(58 + i * 1.5).toFixed(1)}%</td></tr>`).join('');
  return `<style>body{margin:0;padding:14px;font:13px system-ui,sans-serif;color:#ddd;background:transparent}table{border-collapse:collapse}td{padding:2px 12px 2px 0}</style>
<h1 style="font-size:15px;margin:0 0 8px">Paint booth readings</h1><table>${lines}</table>
<script>
const say = () => parent.postMessage({ view: ${JSON.stringify(id)}, height: document.documentElement.scrollHeight }, '*');
addEventListener('message', (event) => { const theme = event.data && event.data.theme; if (theme) { document.documentElement.style.colorScheme = theme.scheme; document.body.style.color = theme.text; document.body.dataset.told = theme.scheme; say(); } });
parent.postMessage({ view: ${JSON.stringify(id)}, ready: true }, '*');
new ResizeObserver(say).observe(document.documentElement);
</script>`;
}

/** The reader's colours, as the page is told them. */
function colours(): { scheme: string; text: string } {
  const style = getComputedStyle(document.documentElement);
  return { scheme: document.documentElement.dataset.theme?.includes('light') ? 'light' : 'dark', text: style.getPropertyValue('--mg-text').trim() || '#ddd' };
}

const report = '## What was done\n\nThe booth was sealed and the humidity brought to 58%.\n\n## What is left\n\nThe door seal on the west side.';

/** A hand-back as the app draws it: the worker's pictures first, then each part under its heading. */
function HandBack({ pictures }: { pictures: boolean }) {
  return (
    <div class="demo-hand-back" data-hand-back>
      {pictures && <div class="demo-hand-back-pictures" aria-label="The worker's pictures">
        <span class="demo-hand-back-picture">Booth, before</span>
        <span class="demo-hand-back-picture">Booth, after</span>
      </div>}
      <Prose source={report} />
    </div>
  );
}

function FramedPages({ app }: { app: MoonGlass }) {
  const told = useMemo(colours, []);
  const full = useFullScreen();
  const [handBack, setHandBack] = useState(false);
  const [source, setSource] = useState(false);
  const [pictures, setPictures] = useState(true);
  const [dropped, setDropped] = useState<string[]>([]);
  const [asking, setAsking] = useState<{ files: File[]; answer: (keep: File[] | null) => void } | null>(null);
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part demo-framed-message" data-part="shown-page" aria-label="A page in a message">
        <p class="demo-quiet-message">The readings, as a page.</p>
        <ShownPage
          name="booth-readings.html"
          size={1840}
          frame={({ fill, tallest }) => <PageFrame id="booth-readings" html={boothPage('booth-readings', 4)} label="booth-readings.html" tallest={tallest} fill={fill} told={told} />}
          acts={[{ label: 'Add to project…', run: () => app.toasts.add('booth-readings.html added to body-line') }]}
        />
      </section>
      <section class="demo-smallparts-part" data-part="page-frame" aria-label="A page in a frame">
        <FullBox full={full}>
          <PageFrame id="booth-long" html={boothPage('booth-long', 30)} label="The long readings" tallest={160} fill={full.on} told={told} />
        </FullBox>
        <p class="demo-framed-acts">
          <FullButton full={full} />
          <button type="button" class="mg-button link" data-open-hand-back onClick={() => setHandBack(true)}>
            Read the hand-back
          </button>
        </p>
        <PageFrame id="booth-gone" html={null} label="booth-gone.html" tallest={160} />
      </section>
      <section class="demo-smallparts-part" data-part="drop-files" aria-label="Attachments" style={{ width: '361px' }}>
        <DropFiles onFiles={(files) => setDropped((was) => [...was, ...files.map((one) => one.name)])} />
        <p class="demo-faint" data-dropped>{dropped.length ? dropped.join(', ') : 'Nothing is attached yet.'}</p>
      </section>
      <section class="demo-smallparts-part" data-part="asking-composer" aria-label="A composer that asks">
        <Composer
          label="Note on the booth"
          onSend={() => true}
          onFiles={(files) => (files.length < 3 ? undefined : new Promise<File[] | null>((answer) => setAsking({ files, answer })))}
        />
      </section>
      <Viewer items={[{ name: 'Hand-back of card 12', type: 'text/markdown', drawn: () => source ? <pre class="mg-viewer-text">{report}</pre> : <HandBack pictures={pictures} /> }]}
        at={0} open={handBack} onAt={() => {}} onClose={() => { setHandBack(false); setSource(false); setPictures(true); }}
        acts={() => [
          { label: source ? 'Preview' : 'Source', run: () => setSource(!source) },
          { label: pictures ? 'Hide pictures' : 'Show pictures', run: () => { setPictures(!pictures); setSource(false); } },
        ]}
      />
      <Dialog open={asking !== null} label={`Attach ${asking?.files.length ?? 0} files?`} look="plain" onClose={() => (asking?.answer(null), setAsking(null))} footer={
        <>
          <button type="button" class="mg-button" onClick={() => (asking?.answer(asking.files.slice(0, 1)), setAsking(null))}>
            Only the first
          </button>
          <button type="button" class="mg-button primary" onClick={() => (asking?.answer(asking.files), setAsking(null))}>
            Attach them all
          </button>
        </>
      }>
        <p>{asking?.files.map((one) => one.name).join(', ')}</p>
      </Dialog>
    </div>
  );
}

export function addFramedPages(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.framed-pages', name: 'Open view: Framed pages', paletteOnly: true, run: () => app.openView('framed-pages') });
  app.views.add({ id: 'framed-pages', title: 'Framed pages', glyph: 'folder', home: 'main', body: { kind: 'custom', component: () => <FramedPages app={app} /> } });
}
