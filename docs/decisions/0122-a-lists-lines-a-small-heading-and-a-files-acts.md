# 0122: A list's lines, a small heading, a link a button tall, and a file's own acts

## Status

accepted

## Date

2026-12-14

## Context

The client's `docs/parity.md` posted gaps 131 to 133 from its phase 22 beside readings. Mythwright's card types are a
settings list whose line is 54 px (`.type-row`: 8 px over and under, the description at 12.5 px on 18.125), where the
kit's `PanelLine` drew 58.7. A card's Times and a release's Cards are headed by Mythwright's `h3`, small capitals in the
faint ink (13 px for Times), where the client had only its own `h3` at 15.21. A release's column of cards is links each
a button tall (`button.link`), 48.8 px for one card, where the client's was 39.7. And Mythwright draws Add to project…
beside each file attached that is no project's file (`.attached-add`), and a project's file as a chip saying where it is
and opening it beside the channel; the kit's `Attachments` took no act of the app's per file.

## Decision

- **`PanelLine look="list"`**: the settings list's line: 8 px over and under, 10 at its left and 6 at its right, the
  words 1 px apart and what it says at 12.5 px; a line with the rule under it gives that pixel back from its foot.
- **`SmallHeading`**: a part's heading in capitals at 650 and 0.06em, 11 px or the size the app says, in the faint ink.
- **`mg-button link`**: a button drawn as a link, underlined in the strong line's ink with no box, as tall as a button.
- **`Attachments`' `acts`, `note` and `onOpen`**: the app's acts beside a file as quiet links at 12 px outside its chip;
  words under its name in place of its size; and an opening of the app's own that keeps the viewer shut.

## Reasons

- Each is an option or a class beside what was there, so every page drawn before keeps its measures and its baselines.
- What a file is (a project's or not) and what may be done with it are the app's to say; the kit draws the acts it is
  given and asks nothing (moon glass holds no authority).

## Alternatives considered

- **Changing `PanelLine`'s own room.** About's panels and the packages page were measured against Mythwright with it.
- **A heading token for the whole kit.** Mythwright's small heading has one size in most places and another in a few;
  a size per heading is what its pages do.
- **A menu of acts on the chip.** Mythwright shows its one act beside the file, where it is seen without opening
  anything.

## Consequences

- A type's mark goes in `PanelLine`'s `badge`, so the title keeps the line's own height.
- `mg-button link` takes the look's `button-height`; where a look says none, it is 28 px.

## Where it lives

`src/preact/panel.tsx`, `src/preact/attachments.tsx`, `src/styles/panel.css`, `src/styles/moonglass.css`,
`src/styles/viewer.css`; `test/cardparts.mjs`; the demo's Card parts (`demo/cardparts.tsx`).
