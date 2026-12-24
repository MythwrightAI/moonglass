# 0209: An agent line over a composer, fed by plain values

## Status

proposed

## Date

2026-12-23

## Context

Two apps built on the kit each drew the agent they talk to over the box they write to it in: a dot lit while it listens, its
name and the model it runs on as quiet pickers, and "working…" while it is at work. One was a copy of the other, kept alike
on purpose, each over its own idea of who the agent is. The owner asked, 2026-12-23, that it be one part of the kit.

## Decision

- **`AgentLine`**, drawn over a `Composer`: one line at the box's right end, so the box never moves; its dot lit while the
  agent listens and breathing while it works (still with calm motion and at flat); the agent's name and its model as quiet
  word buttons that light up and are underlined as they are pointed at, never a ground; "working…" alone at the left.
- **Plain values in, choices out**: `name`, `title`, `state` (`listening`, `working` or `inactive`), `model`, `models`,
  `agents`, `modelsNote`; `onModel`, `onSwitch` and `onDisconnect`. Who the agent is, what it offers and what a choice does
  are the app's. With no `onDisconnect`, no Disconnect.
- **Its pickers are popovers of radio lines** (0174 closes them), along ↑ ↓ Home End; opened by a press, no line has the
  keyboard (moonglass-208); by ↓ on the button or by the app's key, the one checked has it. The app's keys reach them through
  `onOpener`, and are said in the tips as the app gives them.

## Reasons

- Two copies kept alike by hand drift; one part keeps them alike by being one.
- The kit holds no authority: which agents a person may switch to, or whether a model may be chosen, is the app's answer.

## Alternatives considered

- **A part that knows the agent's program.** The kit would learn what only an app knows, and be wrong for the next app.
- **The composer's own bar holding the agent.** The line stands over the box so that the box stays where it is as the agent
  changes; in the bar, the bar's tools would move.

## Consequences

- An app hands in the agent's words and states, and binds its own keys to `onOpener`'s opener.
- `test/study.mjs` checks the dot, the pickers by a press, by ↓ and by the app's key, a model, an agent and Disconnect told.

## Where it lives

`src/preact/agentline.tsx`, `src/styles/agentline.css`; `demo/study.tsx`, `test/study.mjs`.
