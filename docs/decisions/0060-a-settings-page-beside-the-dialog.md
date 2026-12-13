# 0060: A settings page beside the dialog: the same sections as a whole page, each at its own address

## Status

accepted

## Date

2026-12-13

## Context

The inventory of Mythwright's client (row 24) asks for a settings page laid out as a section list: the dialog's list,
full page. moon glass had registered dialogs with sections (decision 0023), drawn over the page. Mythwright's client
shows its settings as a page of their own, which a link can open at one section.

## Decision

- `addSettingsPage(app, { dialog, path })` registers a view and its routes that show a registered dialog's sections
  as a whole page, beside the dialog. The sections are not registered twice: the page reads the dialog's.
- The list stands at the left, drawn and moved as the dialog's is (its mark gliding; ↑ ↓, Home and End). The chosen
  section is drawn beside it under its own heading.
- Each section has an address under the page's, the first section the page's own. Choosing one goes there in the
  page's tab, a step of its walk (decision 0046).

## Reasons

- One registry of sections serves both shapes: an app adds a section once, and it appears in the dialog and the page.
- An address for each section lets a link, a toast or a search result open the exact section, and Back return.
- Reusing the dialog's list keeps the two shapes looking and moving alike.

## Alternatives considered

- **A registry of settings pages of its own.** Every section would be registered twice, and the two could drift apart.
- **The section kept in the page's state, not its address.** It could not be linked to, and Back would leave the page.
- **The dialog stretched to the window.** It would still be modal, over the tabs, with no address.

## Consequences

- A dialog's sections are drawn in two places, so a section's body must draw well at a dialog's width and a page's.
- A section's id is part of an address, so renaming one breaks links to it.

## Where it lives

- `src/core/dialog.ts` (`sectionChosen`, `sectionAddress`), `src/preact/settings.tsx`, `src/styles/settings.css`;
  `test/dialog.test.ts`, `test/settings.mjs`; `demo/help.tsx`, `demo/main.tsx`.
