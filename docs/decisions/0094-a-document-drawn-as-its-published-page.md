# 0094: A document drawn as its published page

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's Repo shows a folder's README as the page it would be published as: the factory builds the page with its
own stylesheet and the client shows it in a frame sized to it (gap 90). moon glass draws Markdown only as `Prose` in the
kit's type, and never takes HTML from a string, so it had no way to show a document as its site shows it.

## Decision

- **`Prose` takes `look="page"`**: the same plain values drawn on the page's own ground, in its own column and type,
  by a stylesheet of the kit's (`prosepage.css`) that draws what a published page draws, each measure as Mythwright's
  pages have it today.
- **Its inks are the page's, not the look's**: light or dark as the system says, as a published page is, or held by
  `page-scheme`; each ink is a variable an app sets, light and dark. Inside it the look's inks are said again as the
  page's, so the kit's own rules (a task's box, a footnote) wear them.
- **Its corners are square unless an app says soft** (`page-corners`), as every corner in the kit is.

## Reasons

- Drawn from plain values, the published look keeps every safety `Prose` has (0062): nothing written becomes markup,
  links go only where `safeHref` lets them, and pictures only through the app.
- A page follows the system's scheme because the published page does; a preview in the client's look would not be
  what is published.

## Alternatives considered

- **The app's HTML in a frame**, as Mythwright's client does. moon glass makes no markup from a string; a frame is the
  app's to draw where it wants the factory's own page.
- **Tokens for every measure** (each heading's size, every room). Few apps need another published page's measures
  than the ones they have; the inks, the type, the column and the corners are what differ.

## Consequences

- The highlighter's marks are not drawn on a published page, as the page draws none.
- A heading's anchor, a task's box and a footnote's way back keep working in the page's look.

## Where it lives

- `src/styles/prosepage.css`, `src/preact/prose.tsx` (`look`), `src/core/tokens.ts` (the `page-` tokens);
  `test/published.mjs` (the shot `prose-published`), `test/corners.test.ts`; `demo/readme.tsx`, `demo/main.tsx`
  (Alt+Shift+X).
