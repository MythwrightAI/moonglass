// A block of code's run, as words (moonglass-126, M8; decision 0170): how a run ended and how its hidden tests went, as
// Mythwright's client says them (`coderunsaid.ts`), and what an app's answer to Run is. The kit runs nothing: the app
// runs a block and hands back how it went, or a question to ask first, or a refusal.

/** How a run went, as the app says it. */
export interface CodeRunOutcome {
  /** Its exit code, or null where a signal ended it. */
  exit: number | null;
  signal?: string | null;
  /** How long it took, in milliseconds; and building it first, where it was built. */
  ms: number;
  builtMs?: number | null;
  /** `build` where it did not build. */
  stage?: 'build' | 'run';
  output?: string;
  errors?: string;
  /** Why it was stopped (out of time, out of memory), in a sentence. */
  stopped?: string;
  /** More was printed than is kept. */
  cut?: boolean;
  /** Run behind a wall (the usual); false where it ran with none, which is said. */
  walled?: boolean;
  /** The GPU it ran on, where it ran on one. */
  gpu?: string;
  tests?: CodeRunTests;
}

export interface CodeRunTests {
  passed: number;
  total: number;
  /** What each test that failed said. */
  failed: readonly string[];
}

/** The last run shown under a block: how it went, who ran it and when (in words), and whether it ran an earlier text. */
export interface CodeRunShown {
  outcome: CodeRunOutcome;
  who?: string;
  when?: string;
  stale?: boolean;
}

/** What the app answers to Run: how it ran; a question to ask first (and its key, said back when answered yes); a refusal. */
export type CodeRunAnswer = { ran: CodeRunShown } | { asks: string; said: string } | { refused: string };

const took = (ms: number): string => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`);

/** How a run ended, in a few words: its code or the signal that ended it, how long it took, and its build. */
export function endedSaid(outcome: CodeRunOutcome): string {
  if (outcome.stage === 'build') return `Did not build (${took(outcome.ms)})`;
  const ended = outcome.exit !== null ? `Exit code ${outcome.exit}` : outcome.signal ? `Ended by signal ${outcome.signal}` : 'Ended';
  const built = outcome.builtMs !== null && outcome.builtMs !== undefined ? `, built in ${outcome.builtMs < 1000 ? `${Math.round(outcome.builtMs)} ms` : `${(outcome.builtMs / 1000).toFixed(1)} s`}` : '';
  return `${ended} · ${took(outcome.ms)}${built}`;
}

/** How the hidden tests went: one test passed or failed, all of several passed, or how many of how many. */
export function testsSaid(tests: CodeRunTests): string {
  if (tests.total === 1 && tests.passed <= 1) return tests.passed === 1 ? 'The hidden tests passed' : 'The hidden tests failed';
  return tests.passed === tests.total ? `All ${tests.total} hidden tests passed` : `${tests.passed} of ${tests.total} hidden tests passed`;
}

/** Whether a run went wrong: a code other than nought, a signal, no build, or a stop. */
export function wentWrong(outcome: CodeRunOutcome): boolean {
  return outcome.stage === 'build' || (outcome.exit !== null && outcome.exit !== 0) || Boolean(outcome.signal) || Boolean(outcome.stopped);
}

/** What the app answered, held to its shape: anything else is a refusal said in a sentence. */
export function answerOf(said: unknown): CodeRunAnswer {
  if (said && typeof said === 'object') {
    const one = said as Record<string, unknown>;
    if (one.ran && typeof one.ran === 'object' && (one.ran as { outcome?: unknown }).outcome) return { ran: one.ran as CodeRunShown };
    if (typeof one.asks === 'string' && typeof one.said === 'string') return { asks: one.asks, said: one.said };
    if (typeof one.refused === 'string') return { refused: one.refused };
  }
  return { refused: 'The block did not run: nothing said how it went.' };
}
