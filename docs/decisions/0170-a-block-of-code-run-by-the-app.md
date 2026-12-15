# 0170: A block of code run by the app

## Status

accepted

## Date

2026-12-15

## Context

mythwright-client's M8 waits on five parts the kit draws (moonglass-126); the third is a block of code with Run, its
output under it. Mythwright's client draws it under a page's code (`views/ranblock.tsx`, `code.css`), says a run in its
own words (`coderunsaid.ts`), and runs nothing itself: its daemon runs the block behind a wall and answers how it went,
asks first where it must (no wall, the GPU, a page somebody else wrote), or refuses. The kit holds no authority (the
owner, 2026-12-13) and runs nothing.

## Decision

- **`CodeRun`** draws a block's Run and its last run as Mythwright's client does: at 12.5 px, a bar at least 28 px tall
  with Run and how it ended (its code or signal, how long, its build, who and when), in the error ink where it went
  wrong; what it printed in a box on the look's third grey, its errors, why it was stopped, its hidden tests, and that
  it ran an earlier text, printed more than is kept or ran with no wall.
- **The app runs it**: `onRun(allow)` answers `{ ran }`, `{ asks, said }` (asked under the bar with Run it and Not now,
  `allow` growing by what was answered yes) or `{ refused }` (said under the bar). Anything else is a refusal in a
  sentence (`answerOf`). `unable` draws No Run, saying why when pressed; `mayNot` leaves Run there but not to be pressed,
  saying why on it.
- **Keys**: Run keeps the keyboard while it runs (never disabled, which would drop it); a question takes the keyboard to
  Run it, and Esc or Not now gives it back to Run. What comes and goes goes through presence.
- **In prose** through a fence: a fence is handed Prose's own drawing of the block (`code`), so an app puts Run under it.
- The words are pure (`src/core/coderun.ts`).

## Reasons

- The contract Mythwright's client draws and its daemon answers, so the client draws M8's pages with the kit's parts.
- Running is the app's: what may run where, and who may run it, is Mythwright's to decide.

## Alternatives considered

- **A runner in the kit (a worker, a sandboxed frame).** The kit holds no authority and cannot wall a program; the app
  already has one that does.
- **Run drawn inside Prose for every language.** Which languages run, and how, is the app's; a fence says it.

## Consequences

- A fence's drawing now gets `code` beside its words; one that ignores it is drawn as before.
- The hidden tests' editor Mythwright draws for a page's author stays the app's for now.

## Where it lives

`src/core/coderun.ts`, `src/preact/coderun.tsx`, `src/styles/coderun.css`, the demo's Code runs (`demo/coderuns.tsx`);
`test/coderun.test.ts` and `test/coderuns.mjs` with the shot `code-runs`.
