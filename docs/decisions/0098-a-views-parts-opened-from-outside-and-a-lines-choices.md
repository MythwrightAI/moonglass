# 0098: A view's parts opened from outside its bar, and a settings line's own choices

## Status

accepted

## Date

2026-12-13

## Context

Mythwright's table Settings list the view shown as lines (Property visibility, Filter, Sort, Group), each opening the
editor the view's own bar opens, on the same draft; and lines such as Rows written by open their choices under them as
a menu as wide as the line, the check at the right, the line marked with a down chevron (gaps 102 and 103, from the
client's move onto the kit). `TableViews` kept its editors inside its bar, and a settings line had no choices.

## Decision

- **`TableViews` takes a `ViewEditing`** the app keeps: `open(part, anchor)` opens Property visibility, Filter, Sort or
  Group of the view shown, under the app's element, on the view and its draft as the bar would.
- **Property visibility** is a part of the views (a switch for each property, the first kept), and its count is
  `propertiesShown`: every column but the first, as Mythwright counts them.
- **A settings line takes `choices`**, drawn by the app's menus under the line: `app.menus.show` takes how wide a menu
  is at least and where its checks stand.

## Reasons

- A handle keeps the view's state where it is (in `TableViews`) and lets any part of an app open it; giving the app the
  editors as parts would split the draft between two owners.
- A menu as wide as its line, its check at the right, is how Mythwright's choices read; the kit's menus draw it with
  two options rather than a second menu.

## Alternatives considered

- **The editors as parts the app draws, given a view and told its change.** The draft, its Reset and its Save would be
  the app's to keep in step with the bar's.
- **A popover of the line's own.** It would need its own keys, focus and dismissal, which the menus already have.

## Consequences

- One `ViewEditing` answers for the last `TableViews` that took it; an app with two tables keeps two.
- A line with choices needs the list's `app`.

## Where it lives

`src/core/viewparts.ts`, `src/preact/views.tsx`, `src/core/menu.ts`, `src/preact/menu.tsx`, `src/core/lines.ts`,
`src/preact/lines.tsx`; `test/viewparts.test.ts`, `test/viewparts.mjs`; the demo's Inspections and Workshops.
