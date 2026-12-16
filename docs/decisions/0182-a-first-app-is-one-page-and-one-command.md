# 0182: A first app is one page and one command

## Status

accepted

## Date

2026-12-15

## Context

A fresh writer made an app on the kit from its spec in 13 min 5 s, and 5 min 28 s of that was reading before the first file.
It had a guide of 2,500 lines, a page on templates that spoke of the kit's own, and a starter of 280 lines that shows the
kit and not an app. Two things it needed were there and not to be found: a store for the person's work (`keptStore`), and
that an app may hand `mountTemplate` a template of its own. It found both by reading the code.

## Decision

- **One page, `docs/first-app.md`, is all an app's writer is asked to read.** It is held under 1,100 words by a test, and says
  what to make yours, what the frame does already, and how the things asked for most are done.
- **`panel.mjs new <name> --app` makes a small whole app**, not an empty one: what it holds apart from the page, its panels,
  its commands with their keys, its menus, what is kept, a file, undo. `look` says what is wrong with it, `page` writes it as
  one page that opens by itself.
- **An app is a template of its own**, mounted by `mountTemplate` with nothing registered. There is one frame and not two.
- **The list of parts has what is no component**, where `@part` stands over it, with the lines that use it.

## Reasons

- The bench showed it for a panel: an example that runs is read faster than a guide, and changed faster than begun.
- What is not in the list is written again by each app, worse: this writer wrote a file dialog of its own.

## Alternatives considered

- **A shorter `docs/parts.md`.** It is a reference, and each part's section is what its users came for. It says now that a
  first app's writer is not to read it.
- **The starter app as the beginning.** It shows every part at once, and is read for its parts. It stays for that.
- **Every function of the core in the list.** Most are the kit's own, and would hide the few an app calls.

## Consequences

- Nothing is known yet of how long a writer takes with the page and the app to begin from: the next fresh writer says.
- The example is one kind of app, a list with one thing open. A canvas or a stage is begun from a template's own code.
- A part of the core that apps call is to be given `@part`; a test holds which there are.

## Where it lives

`docs/first-app.md`, `scripts/panel/app/`, `scripts/bench/app.mjs`, `scripts/panel.mjs`, `scripts/parts.mjs`,
`src/core/kept.ts`; `test/firstapp.test.ts`, `test/firstapp.mjs`, `test/partslist.test.ts`.
