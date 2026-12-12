# 0006: Extensions add to an app through its registries, off until the person turns them on

## Status

proposed

## Date

2026-12-11

## Context

The owner said (2026-12-11): "at the end of the process can we ask if they want to add any extensions. have an
extension guide so if we want an agent to add something like google drive its a relatively trivial endeavor".
ArgoFab's interview asks which extensions an app should have. moon glass, which ArgoFab's apps are built on, needs
one way to add a service, so that adding one means copying a pattern. moon glass already had registries by name
for views, commands, keymaps, tools and contexts, and each could take an item away again (decision 0003: registries
first). It had no settings, no notion of where files come from, and nothing that reached a network.

## Decision

- **An extension is one module** that declares an id, a name, a sentence of what it does, and what it needs: every
  origin it reaches, the values the person gives (an OAuth client id, a key, marked secret where it is one) and its
  permissions (`files.read`, `files.write`). `turnOn(on)` adds what it contributes.
- **It adds only through the registries**, by way of `on`: commands, keys (in the `package` layer), views, settings
  (a new registry, `app.settings`, with `app.settingValues`) and **file sources** (a new registry,
  `app.fileSources`: list, open, save, and optionally pick, connect and ready). Each id is the extension's own or
  begins with it and a dot. An id that is not, or one that is taken, is refused, so turning it off can never take
  away something it did not add.
- **It is off until the person turns it on** and gives what it asks. A missing or malformed value is refused with a
  sentence. Turning it off runs every undo, the last added first: the registries and the dock lose what it added,
  and its `fetch` and script loading stop working. A `turnOn` that throws is rolled back the same way.
- **moon glass reaches no network by itself.** An extension that is on reaches only its declared origins, through
  `on.fetch` and `on.script`. What was given is kept between visits (`ExtensionStore`, memory by default), with
  secrets left out.
- **The local file source is built in** (`local`: File System Access where offered, an input and a download
  elsewhere), so the file source interface has two implementations from the start: local and the Google Drive
  example. `docs/extensions.md` is the guide for an agent, with Drive worked through.

## Reasons

- The owner's word, quoted above: adding Google Drive should be trivial for an agent, and the next service a copy.
- Registries first (decision 0003, `AGENTS.md`): an extension's commands show in the palette and the shortcuts sheet,
  are rebindable, and are held to decision 0005's keys check, like everything else. Nothing new has to learn to draw
  them.
- Ids held under the extension's own make removal exact. Origins held by `on.fetch` make "what does this reach"
  something the code checks, not only something the docs claim, and the person sees it before turning one on.
- Two file sources from the start keep the interface honest: local has no sign-in and lists only what was picked,
  while Drive signs in and lists folders.

## Alternatives considered

- **A plugin system apart from the registries** (its own lifecycle, its own UI slots). It would duplicate what the
  registries do, and its contributions would miss the palette, the keymap layers and the keys check.
- **Extensions as manifests (JSON) read by moon glass.** A service's calls, sign-in and refusals are code, so a
  manifest would end up as a list of callbacks anyway. A module is checked by the type checker and tested like the
  rest.
- **Contributions handed back as a list from `turnOn`** instead of registered through `on`. That cannot express a
  contribution made later (a view once connected), and gives no single place to hold ids and origins.
- **Unrestricted `fetch` for extensions.** Simpler, but then "nothing reaches a network unasked" would rest on each
  extension's care. A refused origin is a sentence the author sees in the first test.
- **Each app writing its own Drive integration.** Each service would be worked out again in every app, which is what
  the owner asked to avoid.

## Consequences

- An extension's commands need keys or `paletteOnly` (decision 0005). Drive's two are palette-only on purpose.
- A browser app has no client secret: an extension that signs in uses the service's token flow or PKCE, and the
  person brings their own client id. None is ever in a repository.
- The origin check covers `on.fetch` and `on.script`. A module could still call the global `fetch` directly: this
  is a rule held by review and the guide's checklist, not a sandbox. Browser checks of an app refuse every request
  that leaves the machine, which catches it in testing.
- Drive's default scope, `drive.file`, lists only files the app made or opened. Seeing every file takes the `drive`
  scope, which Google reviews before an app is public.
- `app.settings` and `app.fileSources` are now part of every app. `Registry.remove(id)` exists for an app that does
  not want the built-in local source.

## Where it lives

- `src/core/extensions.ts` (the mechanism), `src/core/settings.ts`, `src/core/files.ts`, `src/core/localfiles.ts`,
  `src/core/app.ts` (the registries), `src/preact/extensions.tsx` and `src/preact/files.tsx` (drawn),
  `src/extensions/google-drive/` (the example).
- `docs/extensions.md` (the guide).
- `test/extensions.test.ts`, `test/google-drive.test.ts`, `test/standin-drive.ts`, and the browser check
  `test/extensions.mjs`.
