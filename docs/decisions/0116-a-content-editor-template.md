# 0116: A content editor template, its changes published once approved

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-13: "what might be nice is if in moonglass we have the capability to set up cms like editors that
can add messages to production in extraordinary circumstances". Card moonglass-16 asks for a general editor template
for structured content (messages, banners, switches): fields per item, a preview of the change on the page, and
publishing behind an approval the app supplies. moon glass knows nothing of where it is published; the app gives the
source and the publish. Its first user is ArgoFab's site switches.

## Decision

- **`content-editor` is the fourth editor template** (0017): its items listed by kind, the page previewed as drafted or
  as live, the chosen item's fields as the kit's `Inspector look="details"`, and the changes with their review and what
  was published, each a panel of the dock with its keys and menus.
- **The rules are plain values in `src/core/content.ts`**: each kind's fields and the sentence a wrong value is refused
  with; the changes between what is live and what is drafted, field by field; their review (being written, asked,
  approved, sent back), an approval held to the changes asked, and what may be done now, each refusal a sentence.
- **Where it is published is the app's `ContentSource`** (`live`, `publish`, which may refuse in a sentence); who
  approves is the app's too. In a prototype the stand-in makes the draft live, and the first of `approvers` stands in
  for the app's approver, said so on the button and in the palette.
- Its options: `items`, `kinds`, `audiences`, `approval`, `approvers`, `page` and `now`, as JSON, the template's way.

## Reasons

- A message put on a live site in a hurry is the case for a second person: the approval and its hold on exactly what
  was asked are the core's, so no editor made from the template can skip it by accident.
- moon glass holds no authority (AGENTS.md): who may approve is asked of the app, never decided here.

## Alternatives considered

- **A part, not a template.** Its use is an editor of its own, made from a description by ArgoFab as the others are.
- **Approval as a flag the editor sets.** It would let a prototype read as approved with nobody asked.

## Consequences

- A change written after it was asked or approved takes it back to being written, to be asked again.
- The template's preview draws a sample page; an app's own page is its own view, given the items as they are drafted.

## Where it lives

`src/core/content.ts`, `src/templates/content/` (`info.ts`, `model.ts`, `panels.tsx`, `index.tsx`, `content.css`);
`test/content.test.ts`, `test/templates.mjs`, `test/sandboxed.mjs`; `docs/templates.md`.
