# 0007: A host page plays a transport by its own protocol, through an optional bridge, its word given as data

## Status

proposed

## Date

2026-12-12

## Context

A moon glass simulation may be embedded in a page of another program: Mythwright draws a project's simulation among a
page's words, in a frame that is a place of its own, and plays it by the page's keys. It talks to such a frame by
`postMessage`, in a protocol of its own (`mythwright-app/docs/working/visuals.md`): `{ <word>: 'sim', do, value? }`
to the frame, `{ <word>: 'sim', state }` back, where the word is the host's id. Until now moon glass had no contract
with anything outside its own window. The owner's direction (2026-12-12): "moonglass has the raw UI, Mythwright the
simulation primitives".

## Decision

- `src/core/simbridge.ts` offers `bridgeSim({ word, model, ... })`, which an app calls to have the page around it play a
  `TransportModel` (the same model its transport bar and commands drive), with a lesson's steps, a restart and a
  figure of its own where the app has them. It is optional: nothing in the kit calls it.
- The protocol is the host's, followed as written, not extended: every message in the word is answered with the state,
  a change by itself is said again at most a few times a second, and only messages from the parent are heard.
- The word is given by the app as data (Mythwright's is its brand id, which the app reads from its host); no host's
  name is written in moon glass.

## Reasons

- The owner's direction above: the kit keeps the parts a simulation is played with, and a host keeps what a simulation
  is to it. A bridge over the transport model the kit already has adds no second model.
- The host owns its protocol; a kit that renamed or extended it would drift from it. Taking the word as data keeps
  moon glass usable by any host that speaks the same shape, and keeps a product's name out of its code, as Mythwright
  keeps its own name to one file.

## Alternatives considered

- **Each app writes its own message handler.** Every simulation built on the kit would answer the protocol slightly
  differently, and each would have to be checked against it.
- **The bridge in the transport itself.** It would make every transport listen to its window's messages, wanted or not.
- **The word written in the kit.** It names one host, and changes if the host's id does.

## Consequences

- A change of the host's protocol is followed here, in `simbridge.ts` and its tests; the tests drive a stand-in parent.
- An app embedded in a frame calls `bridgeSim` once, with the word its host gave it, and stops it when the
  simulation goes.
- Nothing is sent where there is no parent: a page opened on its own hears and says nothing.

## Where it lives

- `src/core/simbridge.ts`, `test/simbridge.test.ts`; the transport model, `src/core/transport.ts`.
