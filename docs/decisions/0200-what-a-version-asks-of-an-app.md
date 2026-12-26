# 0200: What a version asks of an app is notes a program reads, looked for and not edited

## Status

proposed

## Date

2026-12-18

## Context

An app built on moon glass was brought to a newer version by somebody reading the changelog. From 0.252.0 to 0.311.0 the
compiler said one thing of the new client, and 39 of its lists would have gone on loading where they held nothing: an option
with no answer compiles. The owner asked that updates between the parts of the factory be seamless, for the apps made with
them too.

## Decision

Each change an app has to act on, or that its people see, has a note in `updates/`, with an envelope every part of the factory
writes alike and what only moon glass asks apart under `typescript`. `scripts/update.mjs` looks for them in an app by typing
copies of it, one change asked for in each compile, and says each place by its file and line. It writes nothing in the app.
Each compile gets a separate temporary directory with the app and its copy of moon glass. The copy can sit inside
the app or beside it at `../moonglass`. A missing app commit leaves the amount of work unknown and exits with 2.

The notes gate checks that a release or withdrawal commit named in a note belongs to main. A change shipped with
its note needs no hash. The updater checks whether the app's commit already held that change id in the note's file.

It does not edit an app until six things hold: a line that says something new of an app is counted until somebody has looked;
one ask a compile, its complaints matched by what they name; every note run at each release on lines kept from before it; the
app's record names a commit; an oldest version is named, and what was saved is a kind of its own; and the proof shows what a
list does when it is empty, being read and refused, with a change nobody noted caught.

## Reasons

- The compiler finds every use of an option, through a wrapper and a spread, where a search for words does not.
- It finds, and cannot judge. `stands: () => 'here'` is right for a list in the app's hand and calls one that is still being
  read empty. Only somebody who knows the app can say which it is, so the command says where and why, and leaves it.
- A note nobody runs goes wrong unseen. Run on lines kept from before it, beside all the others, it does not.
- Notes are written by whoever made the change, who may not see that it is one. Two alarms ask it of them.

## Alternatives considered

- **The changelog alone.** It is written for a person, and says nothing of where in an app.
- **Edits made at once, kept where the compiler agrees.** Tried on a copy of the new client: 32 of 38 kept, and most of them
  would have said "empty" of a list still being read.
- **A second file beside `checked-with.toml`.** Two records of one thing come to differ.
- **Running old apps whole in a browser.** It needs each app's server; the old unit tests and the demo are had from git.

## Consequences

- A new optional member, including the first on an existing type, or a detected default change needs an
  answer in `updates/alarms.json`. A local type that TypeScript keeps to describe a module’s exports counts for
  options but its name can disappear without an alarm (moonglass-329). The check recognises single-line
  destructuring in TSX parameters and at the start of a component body from `props`. Removed options and other
  forms of defaults still need review.
- Missing history fails the gates. Compiler failures and unexplained runner failures fail the old app check.
- A person can settle a choice under its bare hyphenated id or quote a key that includes a file and line mark.
  Where the same three lines repeat, the mark takes in more lines on both sides until they differ. Places on one
  line are distinguished by their order on that line. How many places share a line is in their marks, so adding or
  removing one asks them all again.
- `./check` takes longer. It reports the time for notes, options and the old app separately.
- What changes how something is drawn, with no option that keeps the old, is in the changelog and the shots, and can be recorded as a `looks` note.
- The notes begin at 0.202.0. What changed before it is in the changelog alone.

## Where it lives

`updates/`, `scripts/updates.mjs`, `scripts/update.mjs`, `scripts/options.mjs`, `scripts/oldapp.mjs`, the gates `notes`,
`options` and `old app` of `./check`, `test/updates.test.ts`, `test/updatecompile.test.ts` and `test/saved.test.ts`.
