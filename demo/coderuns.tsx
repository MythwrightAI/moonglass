// The demo's Code runs (from the palette, moonglass-126): a page in Markdown whose blocks of code have Run under them,
// the app running each (here a stand-in, nothing run): one that runs and prints with its hidden tests passed, one asked
// about first that then fails with its errors, one the app refuses, one whose last run was of an earlier text with more
// printed than is kept and Run not this reader's to press, and one whose language nothing here runs (No Run).

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { CodeRunAnswer, CodeRunShown, ProseFence } from '../src/preact/index.ts';
import { CodeRun, Prose } from '../src/preact/index.ts';

const PAGE = `## The line's scripts

The stations' cars this hour, counted:

\`\`\`python
for station, cars in [("Frame", 4), ("Paint", 7)]:
    print(station, cars)
\`\`\`

The night shift's lights, which runs with no wall here:

\`\`\`sh
lights --night --all
\`\`\`

The paint booth's check, which the runner turns away now:

\`\`\`js
booth.check("blue")
\`\`\`

The wheels' sums, last run before it was changed:

\`\`\`rust
fn main() { for n in 0..10_000 { println!("{n}"); } }
\`\`\`

And one nothing here runs:

\`\`\`haskell
main = print (sum [1..10])
\`\`\``;

/** What the stand-in answers each block's Run: as an app's runner would, nothing run. */
function answerFor(lang: string, allow: readonly string[], times: number): CodeRunAnswer {
  if (lang === 'python') {
    return {
      ran: {
        outcome: { exit: 0, ms: 184, output: 'Frame 4\nPaint 7', walled: true, tests: { passed: 3, total: 3, failed: [] } },
        who: 'you',
        when: times > 1 ? `just now (run ${times})` : 'just now',
      },
    };
  }
  if (lang === 'sh') {
    if (!allow.includes('no-wall')) return { asks: 'no-wall', said: 'Nothing holds a wall round a block on this machine: it would run as you, seeing what you see. Run it?' };
    return {
      ran: {
        outcome: { exit: 1, ms: 42, errors: 'lights: no lights are wired on the night shift', walled: false, tests: { passed: 1, total: 2, failed: ['the paint booth is lit'] } },
        who: 'you',
        when: 'just now',
      },
    };
  }
  if (lang === 'js') return { refused: 'The runner is busy with another block; try again in a moment.' };
  return { refused: 'Nothing runs this block.' };
}

const WHEELS: CodeRunShown = {
  outcome: { exit: 0, ms: 1240, builtMs: 3200, output: Array.from({ length: 40 }, (_, n) => String(n)).join('\n'), cut: true, walled: true },
  who: 'ada',
  when: 'yesterday',
  stale: true,
};

function Ran({ lang, code }: { lang: string; code: ComponentChildren }) {
  const [times, setTimes] = useState(0);
  const run = (allow: readonly string[]): CodeRunAnswer => {
    const answer = answerFor(lang, allow, times + 1);
    if ('ran' in answer) setTimes(times + 1);
    return answer;
  };
  return (
    <div class="demo-coderun" data-lang={lang}>
      {code}
      {lang === 'haskell' ? (
        <CodeRun unable="Nothing here runs Haskell: its tool, ghc, is not on this machine." />
      ) : lang === 'rust' ? (
        <CodeRun last={WHEELS} onRun={run} mayNot="Running a block takes extensions:rust, which you do not hold." />
      ) : (
        <CodeRun onRun={run} />
      )}
    </div>
  );
}

const ran: ProseFence = ({ lang, code }) => <Ran lang={lang} code={code} />;

function CodeRuns() {
  return (
    <div class="demo-coderuns">
      <Prose source={PAGE} id="code-runs" fences={{ python: ran, sh: ran, js: ran, rust: ran, haskell: ran }} />
    </div>
  );
}

export function addCodeRuns(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.code-runs', name: 'Open view: Code runs', paletteOnly: true, run: () => app.openView('code-runs') });
  app.views.add({ id: 'code-runs', title: 'Code runs', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <CodeRuns /> } });
}
