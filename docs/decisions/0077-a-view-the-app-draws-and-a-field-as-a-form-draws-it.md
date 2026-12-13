# 0077: A view the app draws, and a field as a form draws it

## Status

accepted

## Date

2026-12-13

## Context

The client's table has views that are forms (today's Ask): a tab among the others with the form's icon, its body the
app's, offered under + as a layout is (gap 38). `TableViews` drew its own layouts only. Its form's questions are drawn
unlike `Field`'s: the label at 600 in the words' ink, a `*` in the error ink where a question is to be answered, its help
between the label and the control, a box of words two lines tall, and the form's title edited in place as words with
no box (gap 39). Two small gaps came with them: a side peek's width, head and controls as Mythwright draws its drawer
(gap 49), and something at the right end of the view tabs' row, as a board's Add card (gap 50).

## Decision

- **A view may name a body the app draws** (`View.body`, `TableViews`' `bodies`: a name, an icon and `draw`). Its tab
  has the body's icon; + and a tab's Layout offer it beside the kit's layouts; while it is shown the rows' tools and
  chips are not drawn, the app's New kept.
- **`Field look="form"`**: the label in the words' ink at 600; `required` draws the kit's mark and tells the control
  (`aria-required`); `help` stands between the label and the control and is said to it. The usual look is unchanged.
- **`TextBox`**: a box of several lines, two tall at first. **`TitleField`**: a title drawn as its words until it has
  the keyboard; Enter keeps it, Esc puts it back, the app's refusal said under it. Its words are the field's own while
  written, so no draw in between puts back a letter typed.
- **The side peek's measures are tokens**: `peek-width`, `peek-head-height`, `peek-title-size`, `peek-title-weight`,
  `peek-title-line`, and its controls a choice, `peek-controls` (`trail`, the usual, or `close`, a close alone at the
  left). Each default is today's.
- **`ViewTabs` takes `end`**: what stands at the right end of the tabs' row.

## Reasons

- The client's form views and forms look as today's with no markup of their own.
- A body the app draws keeps the views' tabs, menus and drafts one part's, whatever a view shows.
- Tokens keep the peek's every default and let a look match another app's drawer to the pixel.

## Alternatives considered

- **Forms as a layout of the kit's.** What a form asks, sends and refuses is the app's; the kit would hold its rules.
- **A form above the views, as the client drew meanwhile.** Two rows of choices for one table, unlike today's.
- **The peek's controls as a prop.** The peek is drawn by the workbench; a token reaches it without an app's own frame.

## Consequences

- A view with a body the app gave none of (a body named but not given) is drawn as its layout.
- A title written in a `TitleField` is the app's only once kept; until then it is the field's.

## Where it lives

- `src/preact/views.tsx` (`bodies`, `DrawnView`), `src/core/views.ts` (`View.body`), `src/preact/fields.tsx` (`Field`,
  `TextBox`, `TitleField`), `src/styles/fields.css`, `src/preact/peek.tsx`, `src/styles/peek.css`, `src/core/tokens.ts`,
  `src/preact/head.tsx` (`end`); `test/forms.mjs` (the shot `form-view`), `test/peek.mjs`, `test/heads.mjs`;
  `demo/inspections.tsx` (the Ask view), `demo/board.tsx` (Add card).
