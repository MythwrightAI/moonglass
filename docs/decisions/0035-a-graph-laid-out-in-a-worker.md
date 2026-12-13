# 0035: A graph is laid out in a worker, to the same places as on the page

## Status

accepted

## Date

2026-12-13

## Context

[0032](0032-a-graph-laid-out-in-the-frames.md) laid a graph out on the page, a slice of each frame. It set aside a
worker as a second way of running code that the sizes in use did not need. The inventory's target is 8,000 things,
and the coordinator asked for a worker so the frames stay smooth there, with the same seeded result and a way back
where workers cannot be had. Measured on the demo before the change, 8,000 things on the page drew a frame every
33 ms (95th percentile 50 ms) for nine seconds.

## Decision

This entry supersedes 0032, keeping all of it but where the layout runs.

- **One kit, with nothing outside it** (`src/core/graphkit.ts`): `graphLayoutKit` holds the forces, the first places
  and a step, working on arrays. It names nothing outside its own body, so its text alone makes a worker
  (`layoutWorkerText`), minified or not, and the page and the worker run the very same code. `graph.ts` offers it by
  ids, as before: the places are the same to the last bit as 0.19.0's.
- **In a worker where one can be had** (`src/core/graphrun.ts`, `runLayout`): made from a Blob of that text, laying
  out 12 ms at a time and sending its places back after each slice; the page writes them into its points and draws.
  A new graph stops the old work.
- **On the page where not**: no worker in the browser, one refused by the page's policy, or one that fails. Then the
  page lays out 8 ms of each frame, taking up from the last places the worker sent. The surface says where
  (`data-layout`) and why (`data-layout-why`). `GraphCanvas` takes `worker={false}` to ask for the page, and
  `onSettled` to be told the places once it has settled.

## Reasons

- Measured (`node test/graph.mjs --measure`, the demo's `?graph=8000`, headless Chromium on this machine): at 8,000
  things a worker keeps a frame every 16.9 ms (95th 16.8 ms) for the 7.8 s it takes; the page drew one every 33 ms
  (95th 50 ms) for 9.6 s. At 2,000 both keep 16.6 ms, the worker in 1.9 s against 2.4 s.
- One kit for both, made a worker from its own text, needs no second file served beside an app's bundle, which an app
  built from moon glass's sources (ArgoFab's) would not have.
- The kit on arrays with numbered grid cells is about three times as fast as the step it replaces (8,000 things: 10 ms
  a step in node, from 32), with the same places.

## Alternatives considered

- **A worker file of its own** (`new Worker(new URL('./worker.js', import.meta.url))`). Every app's build would have to
  emit and serve it; a Blob from the kit's text needs neither.
- **Sending the graph's ids and links each slice.** Only the places change: the links and jitter go once, and the places
  come back in an array handed over whole.
- **Keeping 0032's page layout.** Half the frames at 8,000.

## Consequences

- A graph of 8,000 lays out in about eight seconds while the page keeps 60 frames a second, here.
- A page whose policy refuses workers made from a Blob (`worker-src` without `blob:`) lays out on the page, as before.
- `test/graph.test.ts`: the kit's text runs alone to the same places; a worker's body tells its places as it goes, to
  the page's, and a new ask stops it. `test/graph.mjs`: laid out in a worker, and to the same places on the page,
  where a worker is refused and where one fails.
- The 3D graph still waits.

## Where it lives

- `src/core/graphkit.ts`, `src/core/graphrun.ts`, `src/core/graph.ts`; `src/preact/graph.tsx`; `bigGraph` in
  `demo/graph.tsx`.
