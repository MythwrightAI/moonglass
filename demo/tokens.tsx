// The demo's Layout (decision 0052, Alt+T): the layout tokens applied while the page runs, as ArgoFab applies its
// look.toml. On the left, a look as a file would say it (JSON here), applied whole with Apply (Ctrl+Enter), a refused
// value said under it and its last good value kept, and every token's value now; on the right, a framed slide stage
// with its content column, first-line inset, ‹ and ›, fitted text, a long text cut short and a field under it, each
// changing as the tokens do, with no reload. The demo's own tokens are words (decision 0057): the first slide's line
// (text), the examples under it, the first the field's hint (a list), and what stands behind the stage (a choice).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { TokenValue } from '../src/core/tokens.ts';
import { Clamped, Composer, Field, FitText, SlideStage, useHeard } from '../src/preact/index.ts';

/** The look the demo starts the box with: a few values changed, as a person tuning by eye would. */
const FIRST_LOOK = JSON.stringify(
  {
    'slide-ms': 560,
    'stage-first-gap': 24,
    'stage-first-share': 12,
    'content-width': 560,
    'nav-gap': 14,
    'fit-lines': 3,
    'clamp-lines': 2,
    'display-max': 28,
    'front-line': 'What shall we make?',
    'front-examples': ['A paint shop planner', 'A dealer’s order book'],
    backdrop: 'bubbles',
  },
  null,
  2,
);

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
  app.tokens.define({ id: 'front-line', kind: 'text', says: "The first slide's line", init: 'What shall we make?', most: 80 });
  app.tokens.define({ id: 'front-examples', kind: 'list', says: 'Examples under it, the first the field’s hint', init: ['A paint shop planner'], least: 1, most: 6, longest: 40 });
  app.tokens.define({ id: 'backdrop', kind: 'choice', says: 'What stands behind the stage', init: 'none', choices: ['bubbles', 'flowers', 'none'] });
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
  const examples = app.tokens.lines('front-examples');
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
                <td>{said(values[one.id]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <div class="demo-layout-stage" data-backdrop={app.tokens.choice('backdrop')}>
        <SlideStage at={at} onGo={setAt} label="Layout" column nav fit names={SLIDES.map((one) => one.name)} foot={<Composer placeholder={examples[0]} label="Say what you want" onSend={() => setAt(Math.min(SLIDES.length - 1, at + 1))} />}>
          <section key="start" class="demo-layout-slide" data-slide="start">
            <h2 class="mg-display">{app.tokens.text('front-line')}</h2>
            <Clamped class="demo-layout-remark">{REMARK}</Clamped>
            <ul class="demo-layout-examples" aria-label="Examples">
              {examples.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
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

/** A token's value as the table says it: a number as it is, words in quotes, a list's lines one after another. */
function said(value: TokenValue): string {
  return typeof value === 'number' ? String(value) : typeof value === 'string' ? `"${value}"` : value.map((one) => `"${one}"`).join(', ');
}
