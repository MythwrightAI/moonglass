# 0115: An inspector's own fields under no heading, and lines of words among fields

## Status

accepted

## Date

2026-12-14

## Context

Mythwright's design inspector (`views/designinspector.tsx`) says a node's Name, then its kind and id in the faint ink,
then its Text or a picture's address, as fields of the same 4.6 rem label and 26 px box, under no heading and before
Size. The kit's `Inspector` (decision 0108) took fields only in parts, each under its heading and a rule, and its
`children` as the app's words between the title and the parts, so the client stood them in a part headed Node. Its
`docs/parity.md` lists this as gap 120.

## Decision

- **A part's `title` is optional**: a part with none has no heading and no rule over it, so the node's own fields stand
  first as Mythwright's do.
- **A part's fields may hold a line of words** (`{ id, line }`), drawn in the faint ink 4 px over what follows: the
  kind and id under the Name.

## Reasons

- The fields keep every rule of the inspector's (writing, refusals, Esc), with only the heading and rule left out.
- A line among the fields keeps its place between them, which `children` above every part could not.

## Alternatives considered

- **`children` drawn between named fields.** The app would place its words by the kit's internals.
- **A note under the Name field.** A note is italic and belongs to its field; the kind and id are the node's.

## Consequences

- A part with no title is keyed by its place; parts that come and go should keep their titles.

## Where it lives

`src/preact/inspector.tsx`, `src/styles/canvasframe.css`; `test/designside.mjs`; the demo's Design.
