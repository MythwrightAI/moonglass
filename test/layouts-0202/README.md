# Reopening 0.202.0 template layouts

These five JSON files came from Chromium 149.0.7827.55 running the template gallery
at abca0ac9e8a4c813d002887883df6ba1030b2fc5. The first upgrade check used
52a61c693af3abd7ca1ada1828f6298182393060 (0.318.1) and its locked dependencies for both builds.

Run from the repository root with the local dependencies and Chromium available.

```sh
./build
node test/layout-upgrade.mjs
```

Playwright serves only the built gallery files from disk at a loopback origin.
Each template gets a fresh browser context at 1440 × 900 with persistence enabled.
The test passes the original file text to apply(), checks the dock and visible
views, tab order and selection, closed panels and split sizes (within one CSS pixel).
It exports again, resets and reapplies, tries another template's file and reloads
without applying again.

To reproduce the fixtures offline, use a fresh test/out/old261 directory.
The capture command overwrites the five JSON files. The last command checks the
old reader as a control.

```sh
mkdir -p test/out/old261
git archive abca0ac9e8a4c813d002887883df6ba1030b2fc5 | tar -x -C test/out/old261
MOONGLASS_NODE_MODULES="$PWD/node_modules" test/out/old261/build
node test/layout-upgrade.mjs --capture
node test/layout-upgrade.mjs --old
```

Capture closes a panel with toggleView(), selects a different tab with openView()
where available and changes the root split with setDock(). It checks the rendered
result and writes window.moonglassTemplate.layout() as indented JSON.

## Previous-tab history

Both readers omit the optional group field `shown` on re-export for video
(previously media) and image (previously adjustments). The fixtures retain it.
The check expects this specific difference and compares every other field.
