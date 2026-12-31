// The messaging template as data (moonglass-430, decision 0232): one panel filling the frame, and its options, which say the
// sample it plays with. Its parts are in index.tsx, the sample's source in sample.ts; the rules are the core's
// (`core/messaging.ts`). An app hands in a source of its own by code, and nothing said here is then shown.

import { dock, group } from '../../core/dock.ts';
import type { MessagingThing } from '../../core/messagingsource.ts';
import type { TemplateInfo, TemplateOptions } from '../../core/templates.ts';

/** Somebody of the sample: a person or an agent, by the name they are written with. */
export interface SamplePerson {
  name: string;
  says?: string;
  here?: 'here' | 'working' | 'away' | 'off';
}

/** A channel of the sample: who works in it, and what they said there, the newest last. */
export interface SampleChannel {
  name: string;
  about?: string;
  /** Who is in it, by name; every agent where not said. */
  members?: string[];
  /** Who, by name, and what; a `made` of the same id is its card, and `id` is what a link names (`#/in/orders#o1`). */
  said?: { from: string; text: string; id?: string }[];
  /** How many of the last ones are new. */
  unread?: number;
  /** Put away in the archive. */
  archived?: boolean;
}

/** What one of the sample's agents is at, and in which channel. */
export interface SampleWork {
  who: string;
  in?: string;
  steps: string[];
}

/** One thing the main agent makes after the first words, and what it says with it. */
export type SampleMade = MessagingThing & { said?: string };

export interface MessagingOptions extends TemplateOptions {
  /** What lies behind the app: empty space, or nothing but the page's ground, with no setting for it. */
  backdrop: (typeof MESSAGING_BACKDROPS)[number];
  /** The question over the box on the first screen, and what the box says while it is empty. */
  question: string;
  hint: string;
  /** Opens on the first screen; false opens the app with its first words said. */
  first: boolean;
  /** The first words, where it does not open on the first screen. */
  words: string;
  space: string;
  /** The other spaces listed in the space's menu. */
  spaces: string[];
  /** The agent one talks with, whose conversation is home. */
  main: SamplePerson;
  /** The other agents, which work with one another in the channels. */
  agents: SamplePerson[];
  /** People to write to directly; none, and there are no direct messages. */
  people: SamplePerson[];
  channels: SampleChannel[];
  /** What the main agent says first, and what it then makes, each a message with a card; a list of tasks is a board of the list too. */
  answer: string;
  made: SampleMade[];
  /** What the other agents are at once all of that is said. */
  work: SampleWork[];
  /** The settings' sections, in their order. */
  sections: string[];
  /** How fast the sample's agents answer: 1 as usual, 0 at once. */
  pace: number;
  /** The time it stands at (`2026-12-30 10:00`), with an app's own source too, so that its pictures stay the same; the clock's where empty. */
  now: string;
}

export const MESSAGING_SECTIONS = ['look', 'people', 'security', 'where'] as const;
export const MESSAGING_BACKDROPS = ['space', 'none'] as const;

const PLAN = `A small shop with a page for each piece, open to anybody who has the link.

## What it does first

1. Shows every piece with its picture, its size and its price.
2. Lets somebody ask for a piece, by name and email.
3. Tells you at once, here, when somebody does.

## What it leaves for later

- Paying on the page. Until then you answer each person yourself.
- Accounts. Nobody has to sign in to look.

## What I am not sure of

Whether a piece that is sold should stay on the page, marked as sold, or go. I took **stay**: it shows what you make.
`;

export const messagingInfo: TemplateInfo<MessagingOptions> = {
  id: 'messaging',
  name: 'Messaging app',
  description: 'One box on an empty page; from the first words on, a conversation with one agent, and the channels and boards where the others work.',
  words: ['messaging app', 'chat app', 'messenger', 'team chat', 'chat', 'channels', 'direct messages', 'agent chat', 'assistant', 'conversation'],
  main: undefined,
  panels: [{ id: 'messages', title: 'Messages', kind: 'messages', home: 'main', stays: true }],
  chrome: { bar: false, bare: true },
  choices: { sections: MESSAGING_SECTIONS, backdrop: MESSAGING_BACKDROPS },
  defaults: {
    density: 'comfortable',
    label: 'Prototype',
    backdrop: 'space',
    question: 'What do you want to build?',
    hint: 'Say it in your own words',
    first: true,
    words: 'A shop for my ceramics, with a page for each piece.',
    space: 'My space',
    spaces: ['Garden club'],
    main: { name: 'Builder', says: 'Runs the work, and asks you only what it cannot guess', here: 'here' },
    agents: [
      { name: 'Designer', says: 'Draws the pages' },
      { name: 'Reviewer', says: 'Reads what is made and says what is wrong' },
      { name: 'Clerk', says: 'Keeps the pieces and who asked for them' },
    ],
    people: [],
    channels: [
      {
        name: 'pages',
        about: 'How the pages look and read',
        members: ['Designer', 'Reviewer'],
        said: [
          { from: 'Designer', text: 'A first drawing of the page for one piece: the picture large, then its size and its price.' },
          { from: 'Reviewer', text: 'It reads well. What does the page say once the piece is sold?', id: 'sold-asked' },
          { from: 'Designer', text: 'I do not know. That is for the owner of the shop: I ask Builder.' },
        ],
        unread: 2,
      },
      {
        name: 'pieces',
        about: 'What is for sale',
        members: ['Clerk', 'Designer'],
        said: [{ from: 'Clerk', text: 'Every piece has a name, a size, a price and one picture. A second picture can come later.' }],
        unread: 1,
      },
      {
        name: 'asking',
        about: 'How somebody asks for a piece',
        members: ['Clerk', 'Reviewer'],
        said: [{ from: 'Clerk', text: 'A name and an email are enough. Nobody has to sign in.' }],
      },
    ],
    answer: 'A good thing to make. I write a plan first, and ask you only what I cannot guess.',
    made: [
      { kind: 'document', id: 'plan', title: 'The plan', says: 'Document', text: PLAN, said: 'I wrote down what I understood. Change anything that is wrong.' },
      {
        kind: 'tasks',
        id: 'work',
        title: 'The work',
        said: 'This is the work, in the order I would do it.',
        columns: [
          { id: 'next', name: 'Next' },
          { id: 'doing', name: 'Doing' },
          { id: 'done', name: 'Done', done: true },
        ],
        tasks: [
          { id: 'w1', title: 'A page for one piece', column: 'doing', who: 'Designer' },
          { id: 'w2', title: 'The page that lists them all', column: 'next', who: 'Designer' },
          { id: 'w3', title: 'Asking for a piece', column: 'next', who: 'Clerk' },
          { id: 'w4', title: 'Read the plan', column: 'done', who: 'Reviewer' },
        ],
      },
      { kind: 'joined', id: 'joined-reviewer', title: 'Reviewer joined', person: 'Reviewer', said: 'I asked somebody to read along.' },
      {
        kind: 'question',
        id: 'sold',
        title: 'Should a piece that is sold stay on the page?',
        said: 'One thing I cannot guess. It came up in [#pages](#/in/pages#sold-asked):',
        acts: [
          { id: 'stay', label: 'Stay, marked as sold' },
          { id: 'go', label: 'Take it off the page' },
        ],
      },
    ],
    work: [
      { who: 'Designer', in: 'pages', steps: ['Drawing the page for one piece', 'Drawing the page that lists them all'] },
      { who: 'Reviewer', in: 'pages', steps: ['Reading the plan again'] },
      { who: 'Clerk', in: 'pieces', steps: ['Writing down the pieces'] },
    ],
    sections: [...MESSAGING_SECTIONS],
    pace: 1,
    now: '',
  },
  dock: () => dock({ ...group('main', ['messages']), strip: false }),
};
