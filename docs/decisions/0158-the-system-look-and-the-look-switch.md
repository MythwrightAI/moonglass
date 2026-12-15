# 0158: The system look and the look switch

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, on the image template's prototype in moon glass's own navy and cyan: "the default color
palette should just be system and by default at least have dark / light options of the workspace. that dark / light /
theme switch is probably pretty important for moonglass" (moonglass-104). Only Mythwright's three looks had a light
variant (0061); moon, neutral and calm were dark only, and ArgoFab met that (argofab-24). The switch of 0061 was a
setting of the demo's, not kept, and the templates had none.

## Decision

- **Every look the kit ships is dark and light**, light where the root says `data-light`: moon, neutral and calm have
  light variants beside Mythwright's three. `LIGHT_THEMES` is every theme; `hasLight` is false only for an app's own.
- **A look named `system`** is the neutral greys an operating system draws its windows in, with no hue of their own,
  and one quiet blue accent; solid at every tier. It is every template's first look (`theme` defaults to it) and the
  starter's. The demo keeps moon's as the kit's showcase and starts dark (`init`), its checks drawn in the looks
  they name; an app may start elsewhere too, the person's word kept over it.
- **The look switch is `wearAppearance`**: Dark, Light and Follow the system (the first), a setting with a palette
  command each, `checked` where it is the one, and `look.appearance.next` on the keys the app gives. The choice is kept
  for every app and template of the page's origin (`moonglass.look.appearance`) where the browser lets the page keep
  anything, and following the system follows its own setting live. `AppearanceSwitch` draws it.
- **Every template has the three in its View menu** (one is made before Window where it has none) with Alt+Shift+L;
  a command's `checked` is what a menu marks.

## Reasons

- The owner's word, above: a person's own system decides light or dark first, and an app starts quiet, in greys.
- One choice for every app of an origin: a person who said dark in one template means it in the next.
- A palette that is dark only cannot follow the switch; every look having both keeps the switch meaningful whatever an
  app chooses.

## Alternatives considered

- **Neutral as the first look.** It is for work that judges colour, its accent a grey-blue barely seen; System is
  the system's own and its accent plain enough to find. Both stay.
- **The choice kept per template.** A person's light or dark is theirs, not an editor's.
- **The demo following the system too.** Its checks run in a browser that says light unless told, and moon's light
  variant would have redrawn a hundred baselines drawn dark; it starts dark, and Follow the system is one command away.
- **The demo started in System.** Its hundred and more checks and shots name the looks they are drawn in; its
  showcase stays moon's, and System is one Look away.

## Consequences

- A template's shots are drawn in System, light or dark as the check's browser says.
- An app's own look with no light variant stays dark when light is said; one the kit ships never does.
- A canvas drawn in the look's colours redraws as `data-light` changes (the image template's ground, the simulation's
  stage, the graph).

## Where it lives

`src/core/looks.ts` (`APPEARANCES`, `APPEARANCE_NAMES`, `appearanceOf`, `nextAppearance`), `src/core/tiers.ts`,
`src/preact/looks.tsx` (`wearAppearance`, `AppearanceSwitch`), `src/templates/kit.tsx`, `src/styles/looks/system.css`
and the light variants in `glow.css`, `neutral.css` and `calm.css`; `starter/main.tsx`; `test/lookwords.test.ts`,
`test/appearance.mjs` with the shot `system-light`.
