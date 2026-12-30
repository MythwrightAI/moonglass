# 0232: A messaging template: one box, and from the first words on a conversation with one agent

## Status

accepted

## Date

2026-12-30

## Context

The owner, 2026-12-30: an app one talks to is to feel like opening a messaging app, clean and minimal, and this is to be a
template of moon glass. One main agent is talked with; the others work with one another, and their channels and boards are the
record of what they said and decided. The templates there were (0017) are editors: a bar of menus over docked panels.

## Decision

A sixth template, `messaging`. It opens as one box in the middle of an empty page. The first words are the first message of
the conversation with the main agent, and that conversation is home: it opens at every start. At the left is one list: home
first and apart, then one group with the channels and the boards, then the direct messages, and an archive. At the right is
nothing until something is opened, one thing at a time. On a phone each of them is a whole screen.

**The template owns** the first screen and its change into the app; which parts are in sight in the room there is; the
addresses, so that Back closes what was opened; the commands and their keys; the small cards and what they open; and the frame
of the settings, with Look.

**An app brings** a `MessagingSource` (`src/core/messagingsource.ts`): its main agent, people, channels and boards, who is at
work, what waits, the messages (a `MessageSource` for each conversation and thread), what was made, what is found. Every
change is asked of it, and it answers yes, or no with a sentence. It registers its settings' sections, and says how its own
kinds of thing are drawn. With a source handed in, nothing of the sample is used.

**What needs the person comes to home.** An agent's question is a message there with its card, and links to the message it came
from. Only that marks home in the list; the channels' counts are quiet. A message from a person is marked, since a person waits.

**What is not known is said as that.** A count not known is a `?`, whether somebody is there is said as not known, a message that may have arrived says so and is not given back to be sent twice (`Message.unsure`), and a list still read is
never shown as empty (0196).

**Nobody signed in** empties the page at once: the words not sent, what was opened, the addresses walked, the names in the
palette, an open search.

**A template may fill the frame itself** (`chrome.bare`): no bar, no menus, no room round its dock.

## Reasons

- **One conversation, and not a room of agents.** A person asks one, and reads the rest when they want to.
- **The box is one element.** It moves and is not made again, so the keyboard and what is being written stay in it.
- **Where the reader is, is an address.** Back works on a phone with nothing of its own, and a link leads to the very message.
- **One view in the dock.** The parts come and go with the address. As panels they could be dragged away and folded, which
  nobody asks of a messaging app, and a layout kept would bring back what was closed.
- **A source, and not options, for an app.** Options are JSON and still; a conversation is neither.
- **No rule of who may do what.** The kit holds no authority: roles and security are the app's sections.

## Alternatives considered

- **The side peek** (`TabPeek`, 0058) for what is opened. It keeps a trail of its own, so the browser's Back would not close it.
- **`ViewDrawer`** (0175). It lies over the view, where the conversation is to stay in sight beside what is opened, and on a
  phone it leaves a part of the view showing. What is opened is a column of its own, sliding by the same `drawer` kind.
- **`addSettingsPage`** (0060). It registers a view of its own, which would open as a second tab beside a panel that stays. Its
  page, `SettingsPage`, is used inside the template's one view.
- **A list that folds away on a wide window.** Not asked for; a narrow window makes room by itself.
- **Channels first, and the main agent one of them.** Built first, and set aside by the owner's word for one conversation.

## Consequences

- There is no menu bar: every command has a key or is in the palette, and the space's menu holds the few a person looks for.
- `panels`, `commands` with a `menu`, and `viewport` do nothing to its look: there is one panel and no bar.
- In a frame of no origin no address can be written: Esc and × still close, and Back is the host's.
- The sample answers from its options and understands nothing.
- The kit's message list takes lines that are no message (`own`) and a message marked (`marked`), a board a card to show
  (`reveal`), and `app.places.restart` begins a tab's walk again. An app that gives none of them has what it had.

## Where it lives

`src/core/messaging.ts` (the rules), `src/core/messagingsource.ts` (the source), `src/templates/messaging/`, `Chrome.bare` in
`src/core/templates.ts` and `src/templates/kit.tsx`; an app's own source in `examples/messaging/`; `test/messaging.test.ts`,
`test/messagingtemplate.test.ts`, `test/messaging.mjs` and `test/messagingapp.mjs`.
