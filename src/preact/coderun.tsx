// A block of code's Run and its last run, under the block (moonglass-126, M8; decision 0170), as Mythwright's client
// draws them (`views/ranblock.tsx`, `code.css`): a bar 28 px tall with Run and how the last run ended (who and when), in
// the error ink where it went wrong; what it printed under it in a box on the look's third grey, its errors, why it was
// stopped, its hidden tests, and that it ran an earlier text of the block or with no wall. The kit runs nothing: Run asks
// the app (`onRun`), which runs the block and answers how it went, or a question to ask first (Run it, Not now), or a
// refusal said under the bar. Where nothing runs the block's language, No Run says why when pressed.
//
//   <CodeRun last={runs[block]} onRun={(allow) => api.run(page, block, code, allow)} />

import { useRef, useState } from 'preact/hooks';
import type { CodeRunAnswer, CodeRunShown } from '../core/coderun.ts';
import { answerOf, endedSaid, testsSaid, wentWrong } from '../core/coderun.ts';
import { focusLater } from '../core/keyboard.ts';
import { markOwnWords } from '../core/ownwords.ts';
import { Presence } from './presence.tsx';

export interface CodeRunProps {
  /** The last run of the block, as the app keeps it, or nothing. */
  last?: CodeRunShown | null;
  /** Runs the block, given what was answered yes to so far; its answer as the app says it. Without it, no Run. */
  onRun?: (allow: readonly string[]) => Promise<CodeRunAnswer> | CodeRunAnswer;
  /** Why the block cannot be run here (nothing runs its language, its tool is not on the machine): No Run, and this. */
  unable?: string | null;
  /** Why Run may not be pressed (a scope this reader does not hold), said on it; the bar is drawn all the same. */
  mayNot?: string | null;
  /** Run's words and what it says while running. */
  words?: { run?: string; running?: string };
}

/**
 * Run for a block of code on a page, and how its last run went: what it printed, its errors, its tests.
 * @also run code, notebook, output
 */
export function CodeRun({ last = null, onRun, unable = null, mayNot = null, words = {} }: CodeRunProps) {
  const [running, setRunning] = useState(false);
  const [asking, setAsking] = useState<{ said: string; allow: string[] } | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [shown, setShown] = useState<CodeRunShown | null>(null);
  const [why, setWhy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // What a box that is leaving says while it leaves.
  const asked = useRef<{ said: string; allow: string[] } | null>(null);
  const said = useRef<string | null>(null);
  if (asking) asked.current = asking;
  if (refused) said.current = refused;
  if (unable) {
    return (
      <div class="mg-code-run" data-ready="no">
        <button type="button" class="mg-button link mg-code-run-why" aria-expanded={why} onClick={() => setWhy(!why)}>
          No Run
        </button>
        <Presence show={why} kind="fade">
          <p class="mg-code-run-said mg-code-run-unable">{unable}</p>
        </Presence>
      </div>
    );
  }
  if (!onRun) return null;
  const go = async (allow: string[]) => {
    if (running || mayNot) return;
    const fromBox = box.current?.contains(document.activeElement) ?? false;
    setAsking(null);
    setRefused(null);
    setRunning(true);
    // The keyboard stays on Run while it runs, never left on a box that leaves.
    if (fromBox) button.current?.focus();
    try {
      const answer = answerOf(await onRun(allow));
      if ('asks' in answer) {
        setAsking({ said: answer.said, allow: [...allow, answer.asks] });
        focusLater(() => box.current?.querySelector<HTMLElement>('.mg-code-run-yes'));
      } else if ('refused' in answer) setRefused(answer.refused);
      else setShown(answer.ran);
    } catch (error) {
      setRefused(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  };
  const notNow = () => {
    const fromBox = box.current?.contains(document.activeElement) ?? false;
    setAsking(null);
    if (fromBox) button.current?.focus();
  };
  const run = shown ?? last;
  const outcome = run?.outcome;
  const question = asking ?? asked.current;
  return (
    <div class="mg-code-run" data-running={running || undefined}>
      <div class="mg-code-run-bar">
        {/* Not disabled while it runs, which would drop the keyboard: pressed again, nothing happens. */}
        <button
          ref={button}
          type="button"
          class="mg-button mg-code-run-button"
          aria-disabled={running || Boolean(mayNot) || undefined}
          aria-busy={running || undefined}
          title={mayNot ?? undefined}
          onClick={() => void go([])}
        >
          {running ? (words.running ?? 'Running') : (words.run ?? 'Run')}
        </button>
        {run && outcome && (
          <span class="mg-code-run-ended" data-wrong={wentWrong(outcome) || undefined}>
            {endedSaid(outcome)}
            {outcome.gpu ? ` · on ${outcome.gpu}` : ''}
            {run.who || run.when ? ` · ${[run.who, run.when].filter(Boolean).join(', ')}` : ''}
          </span>
        )}
      </div>
      <Presence show={Boolean(asking)} kind="fade">
        <div
          ref={box}
          class="mg-code-run-asking"
          role="alertdialog"
          aria-label="Before it runs"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            notNow();
          }}
        >
          <p>{question?.said}</p>
          <div class="mg-code-run-acts">
            <button type="button" class="mg-button primary mg-code-run-yes" onClick={() => question && void go(question.allow)}>
              Run it
            </button>
            <button type="button" class="mg-button" onClick={notNow}>
              Not now
            </button>
          </div>
        </div>
      </Presence>
      <Presence show={Boolean(refused)} kind="fade">
        <p class="mg-code-run-refused" role="status">
          {refused ?? said.current}
        </p>
      </Presence>
      {outcome && (
        <div class="mg-code-run-out" data-stage={outcome.stage ?? 'run'}>
          {run?.stale && <p class="mg-code-run-said">Ran before this block was changed.</p>}
          {outcome.tests && (
            <div class="mg-code-run-tests" data-all={outcome.tests.passed === outcome.tests.total ? 'yes' : 'no'}>
              <p class="mg-code-run-tests-said">{testsSaid(outcome.tests)}</p>
              {outcome.tests.failed.length > 0 && (
                <ul class="mg-code-run-tests-failed" aria-label="What failed">
                  {outcome.tests.failed.map((one, at) => (
                    <li key={at}>{one}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {outcome.output && (
            <pre class="mg-code-run-output" tabIndex={0} aria-label="What it printed" onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
              {outcome.output}
            </pre>
          )}
          {outcome.errors && (
            <pre class="mg-code-run-errors" tabIndex={0} aria-label="Its errors" onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
              {outcome.errors}
            </pre>
          )}
          {outcome.stopped && <p class="mg-code-run-stopped">{outcome.stopped}</p>}
          {outcome.cut && <p class="mg-code-run-said">More was printed than is kept.</p>}
          {outcome.walled === false && <p class="mg-code-run-said">Run with no wall.</p>}
        </div>
      )}
    </div>
  );
}
