# 0029: The composer sends as a conversation does

## Status

accepted

## Date

2026-12-13

## Context

The inventory's third step (`docs/mythwright-inventory.md`, item 5). Mythwright's client sends as a chat does: what is
sent shows at once, faint, with "Sending…", and is never sent twice; a refusal puts the words back in the box; `@`
offers people and agents, and the bot's commands come after `/`; Up recalls what was sent; who is typing is said.
moon glass's composer kept the words until `onSend` answered, and offered nothing as one typed.

## Decision

- **Offers as one types** (`offers`): a word after `@` anywhere, or `/` at the very start, asks the app for offers
  (`triggerAt`), listed above the field; ↑ ↓ move, Enter or Tab take one (`completeWith`), Esc lets them go for that word.
- **Cleared at once** (`clearAtOnce`): the field empties the moment it is sent, the app drawing what was sent faint
  (`Sending`, `Outbox`), sent once only while busy. If `onSend` answers `false` or a sentence (the refusal), the words
  and files are put back and the sentence said under the field as an alert.
- **Recall** (`recall`): ↑ in the empty field brings back what was sent, ↓ goes back towards the empty field
  (`recallStep`).
- **Who is typing** (`Typing`, `typingSaid`): one, two, three names, or several people.
- The pure parts are in `src/core/compose.ts`; the old behaviour (words kept until `onSend` answers) stays the default.

## Reasons

- The inventory's order, and the client's own rules (*Sending* in its working notes), which a moon glass composer must
  keep to replace its own.
- A refusal put back in the field, with why, is the one place a person will look.

## Alternatives considered

- **Offers beside the caret.** Measuring the caret in a textarea needs a mirror element; above the field is where the
  client puts them, and is always in sight.

## Consequences

- ArgoFab and Mythwright give the composer their people, agents and commands as offers.
- `test/composer.test.ts` holds the rules; `test/sending.mjs` checks them in the demo's Notes.

## Where it lives

- `triggerAt`, `completeWith`, `recallStep`, `typingSaid` and `Outbox` in `src/core/compose.ts`; `Composer`, `Sending`
  and `Typing` in `src/preact/composer.tsx`; the demo's Notes in `demo/views.tsx`.
