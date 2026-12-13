# 0017: Editor templates: playable layouts an agent starts a prototype from, as data and parts, exported as one file

## Status

accepted

## Date

2026-12-12

## Context

The owner (2026-12-12): "from the get go, when we give the initial description, we should have a layout of the editor
that we can fool around with. This is where we lean on moonglass to have some of the templates for editors prepared,
and cut down on agent inference time and effort."

Until now an agent in ArgoFab's interview wrote each prototype from nothing as one HTML file (`argofab prototype
write`), served in a frame sandboxed to its scripts, with no origin and a policy that lets it fetch nothing. Every
prototype spent the agent's time on a dock, menus, keys and a timeline that moon glass already has.

## Decision

- **A template is data plus parts.** The data (`src/core/templates.ts`, each template's `info.ts`) is its id, name,
  one line, the words it is known by, its panels with their kinds and home groups, its dock, and its options with
  their defaults. The parts (`src/templates/<kind>/index.tsx`) register its views, commands, keys and menus into a
  `MoonGlass` app; the kit (`src/templates/kit.tsx`) draws the frame round the dock. Templates are registered by name
  in `templates` (`src/templates/index.ts`).
- **The first three** are a video editor, an image editor and a spreadsheet, each made to feel like the kind of tool
  within seconds: placeholder content that behaves (a timeline that cuts, a brush that paints, formulas that evaluate),
  and every command keyed.
- **The rules are pure and tested**: the options merged over the defaults with a sentence for each that does not fit;
  the layout read and written as JSON (`layout()`, `apply(json)`), held to the template's panels; a thumbnail drawn from
  the layout; finding a template from what someone called it; the timeline's edits, free and ripple
  (`src/core/timeline.ts`); the formula reader and the workbook (`formula.ts`, `workbook.ts`); undo history; layers and
  adjustments (`imaging.ts`).
- **An agent changes data, not code**, for the common cases: the options object (panels, title, accent, track counts,
  rows, sheets and cells, a document's size, extra commands as labels). `docs/templates.md` says how.
- **One command writes a template as one self-contained HTML file** (`node scripts/template.mjs <id> --out file.html`),
  its script and styles inside it, its options and layout in a JSON block. It runs in ArgoFab's sandboxed frame:
  nothing fetched, storage refused and done without. A framed template offers its layout to the page round it by
  `postMessage` and takes one back, so a tool can keep what the person changed as their answer.

## Reasons

- An agent starting from a playable editor of the right kind spends its effort on what is particular to the person's
  editor, not on a dock, menus and keys; the export takes well under a second.
- Data and parts keep the common changes to the options, where a mistake is said in a sentence and left out instead of
  breaking the page.
- The layout as JSON is the person's answer in a form a tool can keep, compare and hand back.

## Alternatives considered

- **Starters to copy, as `starter/` is.** A starter is code the agent rewrites; a template is something to play with
  first and change by its options, and the starter stays for a new editor of a kind with no template.
- **Templates as static mockups or screenshots.** Nothing to fool around with: the owner asked for a layout to try.
- **Templates in ArgoFab.** moon glass is the visual layer every editor is made of; ArgoFab and others take templates
  from it, and the export works with no ArgoFab at all.
- **The image adjustments on the GPU primitives.** CSS filters on the 2D canvas (with the element's filter where the
  2D canvas has none) cost a line each and run on every rung; a shader chain held to the pixel table is for an app that
  needs one (`examples/effects/`).

## Consequences

- A template is held to the kit's rules: every command keyed or palette-only (`app.unreachable()` empty), surfaces
  that zoom use `navigate`, tiers on the look, presence for what opens and closes.
- The exported file must stay within the prototype policy: no network, no storage, no `eval`, no dialogs.
- Each new template brings its own browser checks and shots; `docs/templates.md` lists the next ones worth having.

## Where it lives

`src/core/templates.ts`, `timeline.ts`, `formula.ts`, `workbook.ts`, `history.ts`, `imaging.ts` and their tests;
`src/templates/` (the kit, the registry, the three templates, the gallery and `boot.ts`); `scripts/template.mjs`;
`test/templates.mjs` and `test/sandboxed.mjs`; `docs/templates.md`; the shots `docs/shots/template-*.png`.
