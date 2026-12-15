// The demo's Previews (from the palette, moonglass-142, decision 0177): a choice with a live preview beside it, its pages
// each awkward in a way of its own (one of many lines drawn late inside a window-tall part that hides the rest, one wider
// than its box, one that says its colours, one that cannot be loaded, a picture, a choice with none), and the box alone
// as an agent's preview: none yet, being made, made, and its next version made over it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { PreviewOption, PreviewPage } from '../src/core/preview.ts';
import { PreviewBox, PreviewChoice } from '../src/preact/index.ts';

const WORD = 'moonglass-demo';
const page = (body: string, style = '', head = '') => `<html><head>${head}<style>body{margin:0;font:15px system-ui;color:#e8eaf0;background:#12141a}${style}</style></head><body>${body}</body></html>`;

const LATE = page('<main id="all"></main><script>setTimeout(()=>{document.getElementById("all").innerHTML=Array.from({length:40},(_,i)=>"<p>Order "+(i+1)+": a sedan in Harbour Blue, two coats</p>").join("")},300)</script>', 'main{height:100vh;overflow:hidden;padding:0 20px;box-sizing:border-box}');
const WIDE = page('<div class="wide"><b>Line 1</b><b>Line 2</b><b>Paint</b><b>Final</b></div>', '.wide{display:flex;gap:20px;width:1400px;padding:30px;box-sizing:border-box}b{flex:1;height:300px;background:#2a3350;padding:12px}');
const COLOURED = page('<h1>Paint shop</h1><p>Its colours are the bar’s to change.</p>', ':root{--ground:#12141a;--mark:#4f8cff}body{background:var(--ground);padding:24px}h1{color:var(--mark)}', '<meta name="palette" content="ground: --ground; mark: --mark">');
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#1d2a44"/><circle cx="450" cy="300" r="180" fill="#4f8cff"/></svg>')}`;

const OPTIONS: PreviewOption[] = [
  { id: 'list', label: 'A list of every order', page: { id: 'list', html: LATE, label: 'A list of orders' } },
  { id: 'wide', label: 'The line from end to end', page: { id: 'wide', html: WIDE, label: 'The line' } },
  { id: 'coloured', label: 'The paint shop, in its colours', page: { id: 'coloured', html: COLOURED, label: 'The paint shop' } },
  { id: 'picture', label: 'A picture of the badge', page: { id: 'picture', src: PICTURE, picture: true, label: 'The badge' } },
  { id: 'broken', label: 'A page that cannot be loaded', page: { id: 'broken', src: './no-such-page.html' } },
  { id: 'none', label: 'None of these' },
];

function Agents() {
  const [version, setVersion] = useState(0);
  const [making, setMaking] = useState(false);
  const made: PreviewPage[] = version ? [{ id: `made-${version}`, html: page(`<h1>Version ${version}</h1><p>What the agent made.</p>`, 'body{padding:24px}') }] : [];
  return (
    <>
      <PreviewBox word={WORD} label="What the agent made" title="Paint shop" version={version || undefined} pages={made} at={made[0]?.id ?? null} making={making ? `Making version ${version + 1}…` : undefined} />
      <div class="demo-doing-acts">
        <button type="button" class="mg-control mg-button" onClick={() => setMaking(true)}>
          Begin the next
        </button>
        <button type="button" class="mg-control mg-button" onClick={() => (setMaking(false), setVersion(version + 1))}>
          Hand it over
        </button>
      </div>
    </>
  );
}

function Previews() {
  const [chosen, setChosen] = useState<string[]>([]);
  const [several, setSeveral] = useState(false);
  const choose = (id: string, add: boolean) => setChosen(chosen.includes(id) ? chosen.filter((one) => one !== id) : add ? [...chosen, id] : [id]);
  return (
    <div class="demo-previews">
      <section data-part="choice" aria-label="A choice">
        <h3 id="demo-preview-question">What should the first screen show?</h3>
        <PreviewChoice word={WORD} label="What should the first screen show?" labelledBy="demo-preview-question" options={OPTIONS} chosen={chosen} onChoose={choose} several={several}>
          <button type="button" class="mg-control mg-button ghost demo-preview-several" aria-pressed={several} onClick={() => setSeveral(!several)}>
            {several ? 'Pick one only' : 'Pick more than one'}
          </button>
        </PreviewChoice>
      </section>
      <section data-part="box" aria-label="An agent’s preview">
        <Agents />
      </section>
    </div>
  );
}

export function addPreviews(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.previews', name: 'Open view: Previews', paletteOnly: true, run: () => app.openView('previews') });
  app.views.add({ id: 'previews', title: 'Previews', glyph: 'design', home: 'main', body: { kind: 'custom', component: Previews } });
}
