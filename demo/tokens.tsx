// The demo's Layout (decision 0052, Alt+T): the layout tokens applied while the page runs, as ArgoFab applies its
// look.toml. On the left, a look as a file would say it (JSON here), applied whole with Apply (Ctrl+Enter), a refused
// value said under it and its last good value kept, and every token's value now; on the right, a framed slide stage
// with its content column, first-line inset, ‹ and ›, fitted text, a long text cut short and a field under it, each
// changing as the tokens do, with no reload.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Clamped, Composer, Field, FitText, SlideStage, useHeard } from '../src/preact/index.ts';

/** The look the demo starts the box with: a few values changed, as a person tuning by eye would. */
const FIRST_LOOK = JSON.stringify({ 'slide-ms': 560, 'stage-first-gap': 24, 'stage-first-share': 12, 'content-width': 560, 'nav-gap': 14, 'fit-lines': 3, 'clamp-lines': 2, 'display-max': 28 }, null, 2);

const SLIDES = [
  { id: 'start', name: 'Start' },
  { id: 'long', name: 'A long question' },
  { id: 'done', name: 'Done' },
];

const REMARK =
  'The stage keeps every slide’s first line at the same height, and the column keeps the content to one width whatever the window. A remark this long stands as a few lines, cut short with more, so it never pushes the field under the stage out of its place.';
const LONG_QUESTION =
  'Which of the line’s stations should be rebuilt first, given that the paint shop is the slowest, the body line runs two shifts, the dealers want the coupe a month sooner, and every station rebuilt stops the line for a week while it is done, with the parts for it ordered three weeks before?';

export function addTokens(app: MoonGlass): void {
  app.views.add({ id: 'tokens', title: 'Layout', glyph: 'viewport', home: 'main', body: { kind: 'custom', component: () => <Layout app={app} /> } });
}

function Layout({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.tokens.listen(heard));
  const [file, setFile] = useState(FIRST_LOOK);
  const [refused, setRefused] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const apply = () => {
    let said: unknown;
    try {
      said = JSON.parse(file);
    } catch (error) {
      setRefused(`The look cannot be read as JSON (${(error as Error).message}); the last good values are kept.`);
      return;
    }
    if (!said || typeof said !== 'object' || Array.isArray(said)) {
      setRefused('A look is one object of tokens by name, as { "slide-ms": 400 }; the last good values are kept.');
      return;
    }
    const { refused: why } = app.tokens.apply(said as Record<string, unknown>, { whole: true });
    setRefused(why.length ? `${why.join(' ')} The last good value of each is kept.` : null);
  };
  const values = app.tokens.values();
  const set = app.tokens.set();
  return (
    <div class="demo-layout">
      <form
        class="demo-layout-file"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <Field label="A look, as a file says it" problem={refused} hint="Each token by its name; Apply (Ctrl+Enter) takes it whole, with no reload.">
          <textarea
            class="mg-input demo-layout-text"
            rows={11}
            spellcheck={false}
            value={file}
            onInput={(event) => setFile((event.target as HTMLTextAreaElement).value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                apply();
              }
            }}
          />
        </Field>
        <div class="demo-layout-buttons">
          <button type="submit" class="mg-button">
            Apply
          </button>
          <button
            type="button"
            class="mg-button quiet"
            onClick={() => {
              app.tokens.reset();
              setRefused(null);
            }}
          >
            Put back the defaults
          </button>
        </div>
        <table class="demo-layout-now" aria-label="The tokens now">
          <tbody>
            {app.tokens.list().map((one) => (
              <tr key={one.id} data-token={one.id} data-set={one.id in set || undefined}>
                <th scope="row">{one.id}</th>
                <td>{values[one.id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <div class="demo-layout-stage">
        <SlideStage at={at} onGo={setAt} label="Layout" column nav fit names={SLIDES.map((one) => one.name)} foot={<Composer placeholder="Say what you want" label="Say what you want" onSend={() => setAt(Math.min(SLIDES.length - 1, at + 1))} />}>
          <section key="start" class="demo-layout-slide" data-slide="start">
            <h2 class="mg-display">What shall we make?</h2>
            <Clamped class="demo-layout-remark">{REMARK}</Clamped>
          </section>
          <section key="long" class="demo-layout-slide" data-slide="long">
            <FitText as="h2" class="mg-display">
              {LONG_QUESTION}
            </FitText>
            <ul class="demo-layout-choices">
              {['The paint shop', 'The body line', 'The coupe’s own station', 'None yet'].map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          </section>
          <section key="done" class="demo-layout-slide" data-slide="done">
            <h2 class="mg-display">Done</h2>
            <p>Every value on this page is a layout token: change one on the left and Apply.</p>
          </section>
        </SlideStage>
      </div>
    </div>
  );
}
